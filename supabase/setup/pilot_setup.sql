-- ONE-PASTE SETUP for the Supabase SQL Editor: schema + rules + security + photo bucket
-- + 32 counties + badges + the 130 Kerry pilot places. Generated from supabase/migrations + seed.
-- Works whether or not 'Grant API access to new tables automatically' is ticked.

-- ===== 20261218000001_core.sql =====
-- Roam Ireland MVP: core schema.
-- Target: Supabase (Postgres 15+/17, PostGIS). All game rules run on the server;
-- the app never writes XP, stamps or badges directly.

create extension if not exists postgis with schema extensions;

-- ---------- reference data ----------
create table public.counties (
  code text primary key,              -- e.g. 'KY'
  name text not null unique,          -- e.g. 'Kerry'
  province text not null check (province in ('Connacht','Leinster','Munster','Ulster')),
  jurisdiction text not null check (jurisdiction in ('IE','NI'))
);

create type public.place_category as enum
  ('nature','history','town','adventure','culture','coast','hidden_gem');
create type public.place_status as enum ('active','unavailable','under_review','retired');

create table public.places (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 120),
  county_code text not null references public.counties(code),
  category public.place_category not null,
  location extensions.geography(Point, 4326) not null,
  radius_m integer not null default 150 check (radius_m between 25 and 2000),
  description text not null default '',
  access_notes text not null default '',
  safety_notes text not null default '',
  image_url text,
  info_url text,
  source text not null default 'editorial',      -- 'editorial' | 'failte_ireland' | ...
  source_ref text,                               -- id in the source dataset
  licence text not null default 'original',      -- e.g. 'CC BY 4.0'
  attribution text,                              -- required credit line
  status public.place_status not null default 'under_review',
  last_reviewed date,
  created_at timestamptz not null default now(),
  unique (source, source_ref)
);
create index places_location_gix on public.places using gist (location);
create index places_county_idx on public.places (county_code);

create type public.evidence_kind as enum ('gps','gps_photo');

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places(id) on delete cascade,
  title text not null,
  task text not null,
  difficulty smallint not null default 1 check (difficulty between 1 and 3),
  xp integer not null default 100 check (xp between 10 and 1000),
  evidence public.evidence_kind not null default 'gps',
  is_weekly boolean not null default false,
  active_from timestamptz,
  active_to timestamptz,
  check (active_to is null or active_from is null or active_to > active_from)
);
create index challenges_place_idx on public.challenges (place_id);

-- ---------- players ----------
create type public.profile_visibility as enum ('private','friends','public');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(display_name) between 2 and 30),
  visibility public.profile_visibility not null default 'friends',
  created_at timestamptz not null default now()
);

create type public.checkin_status as enum ('accepted','pending','rejected');

create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  place_id uuid not null references public.places(id) on delete cascade,
  location extensions.geography(Point, 4326) not null,
  accuracy_m real not null,
  distance_m real not null,
  is_mocked boolean not null default false,
  photo_path text,
  status public.checkin_status not null,
  reason text,                      -- why pending/rejected
  xp_awarded integer not null default 0,
  created_at timestamptz not null default now()
);
create index checkins_user_idx on public.checkins (user_id, created_at desc);
-- at most one accepted or pending completion per user + challenge
create unique index checkins_one_live_per_challenge
  on public.checkins (user_id, challenge_id) where status in ('accepted','pending');

create table public.badges (
  code text primary key,
  name text not null,
  description text not null,
  tier text not null check (tier in ('bronze','silver','gold','platinum','diamond')),
  rule_kind text not null check (rule_kind in ('total_places','category_places','counties')),
  rule_category public.place_category,
  threshold integer not null check (threshold > 0)
);

create table public.user_badges (
  user_id uuid not null references auth.users(id) on delete cascade,
  badge_code text not null references public.badges(code),
  earned_at timestamptz not null default now(),
  primary key (user_id, badge_code)
);

create type public.friendship_status as enum ('pending','accepted');

create table public.friendships (
  requester uuid not null references auth.users(id) on delete cascade,
  addressee uuid not null references auth.users(id) on delete cascade,
  status public.friendship_status not null default 'pending',
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  place_id uuid not null references public.places(id) on delete cascade,
  reason text not null check (reason in ('closed','unsafe','no_access','wrong_info','other')),
  details text not null default '' check (length(details) <= 1000),
  status text not null default 'open' check (status in ('open','resolved','dismissed')),
  created_at timestamptz not null default now()
);

-- ===== 20261218000002_game_logic.sql =====
-- Roam Ireland MVP: game logic (server-authoritative) + profiles + friends.

-- ---------- profiles ----------
alter table public.profiles
  add column friend_code text not null unique
    default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

-- create a profile automatically when someone signs up
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
                          'Explorer ' || substr(new.id::text, 1, 4));
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(v_name, 30));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- XP / levels ----------
-- Transparent rule: a new level every 500 XP.
create function public.level_for_xp(p_xp integer) returns integer
language sql immutable as $$ select 1 + greatest(p_xp, 0) / 500 $$;

-- ---------- badge evaluation (internal) ----------
create function public.award_badges(p_user uuid) returns text[]
language plpgsql security definer set search_path = '' as $$
declare
  v_new text[];
begin
  with stats as (
    select
      count(distinct c.place_id)                                as total_places,
      count(distinct p.county_code)                             as counties
    from public.checkins c
    join public.places p on p.id = c.place_id
    where c.user_id = p_user and c.status = 'accepted'
  ),
  cat as (
    select p.category, count(distinct c.place_id) as n
    from public.checkins c
    join public.places p on p.id = c.place_id
    where c.user_id = p_user and c.status = 'accepted'
    group by p.category
  ),
  earned as (
    select b.code
    from public.badges b, stats s
    where (b.rule_kind = 'total_places' and s.total_places >= b.threshold)
       or (b.rule_kind = 'counties'     and s.counties     >= b.threshold)
       or (b.rule_kind = 'category_places' and exists (
             select 1 from cat where cat.category = b.rule_category and cat.n >= b.threshold))
  ),
  ins as (
    insert into public.user_badges (user_id, badge_code)
    select p_user, e.code from earned e
    on conflict do nothing
    returning badge_code
  )
  select coalesce(array_agg(badge_code order by badge_code), '{}') into v_new from ins;
  return v_new;
end $$;

-- ---------- check-in: the only way progress is earned ----------
-- Returns json: {status, reason, distance_m, xp_awarded, new_badges, new_county}
create function public.check_in(
  p_challenge_id uuid,
  p_lat double precision,
  p_lng double precision,
  p_accuracy_m real,
  p_is_mocked boolean default false,
  p_photo_path text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c_max_accuracy   constant real    := 100;    -- metres; worse GPS fixes are refused
  c_accuracy_slack constant real    := 50;     -- max extra metres allowed for GPS error
  c_max_speed_mps  constant real    := 41.7;   -- ~150 km/h between consecutive check-ins
  c_attempts_limit constant integer := 10;     -- per 10 minutes
  v_uid       uuid := auth.uid();
  v_ch        public.challenges%rowtype;
  v_place     public.places%rowtype;
  v_point     extensions.geography;
  v_distance  real;
  v_last      record;
  v_status    public.checkin_status;
  v_reason    text;
  v_xp        integer := 0;
  v_badges    text[] := '{}';
  v_new_county boolean := false;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'invalid_coordinates' using errcode = '22023';
  end if;
  if p_accuracy_m is null or p_accuracy_m <= 0 then
    raise exception 'invalid_accuracy' using errcode = '22023';
  end if;

  -- simple abuse brake
  if (select count(*) from public.checkins
      where user_id = v_uid and created_at > now() - interval '10 minutes') >= c_attempts_limit then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  select * into v_ch from public.challenges where id = p_challenge_id;
  if not found then
    raise exception 'challenge_not_found' using errcode = 'P0002';
  end if;
  if (v_ch.active_from is not null and now() < v_ch.active_from)
     or (v_ch.active_to is not null and now() > v_ch.active_to) then
    raise exception 'challenge_not_active' using errcode = 'P0001';
  end if;

  select * into v_place from public.places where id = v_ch.place_id;
  if v_place.status <> 'active' then
    raise exception 'place_not_active' using errcode = 'P0001';
  end if;

  -- already done? (no new row, no new XP)
  if exists (select 1 from public.checkins
             where user_id = v_uid and challenge_id = p_challenge_id
               and status in ('accepted','pending')) then
    return jsonb_build_object('status','already_completed','reason',null,
                              'distance_m',null,'xp_awarded',0,'new_badges','[]'::jsonb,'new_county',false);
  end if;

  v_point := extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography;
  v_distance := extensions.st_distance(v_place.location, v_point);

  -- photos must live in the caller's own storage folder: <uid>/...
  if p_photo_path is not null and split_part(p_photo_path, '/', 1) <> v_uid::text then
    raise exception 'invalid_photo_path' using errcode = '22023';
  end if;

  -- decide
  if p_is_mocked then
    v_status := 'rejected'; v_reason := 'mock_location';
  elsif p_accuracy_m > c_max_accuracy then
    v_status := 'rejected'; v_reason := 'poor_accuracy';
  elsif v_distance > v_place.radius_m + least(p_accuracy_m, c_accuracy_slack) then
    v_status := 'rejected'; v_reason := 'too_far';
  elsif v_ch.evidence = 'gps_photo' and p_photo_path is null then
    v_status := 'rejected'; v_reason := 'photo_required';
  else
    v_status := 'accepted';
    -- impossible travel vs the previous counted check-in → hold for review
    select c.location, c.created_at into v_last
    from public.checkins c
    where c.user_id = v_uid and c.status in ('accepted','pending')
    order by c.created_at desc limit 1;
    if found then
      declare
        v_secs double precision := greatest(extract(epoch from (now() - v_last.created_at)), 1);
        v_metres double precision := extensions.st_distance(v_last.location, v_point);
      begin
        if v_metres > 5000 and v_metres / v_secs > c_max_speed_mps then
          v_status := 'pending'; v_reason := 'travel_review';
        end if;
      end;
    end if;
  end if;

  if v_status = 'accepted' then
    v_xp := v_ch.xp;
    v_new_county := not exists (
      select 1 from public.checkins c join public.places p on p.id = c.place_id
      where c.user_id = v_uid and c.status = 'accepted' and p.county_code = v_place.county_code);
  end if;

  begin
    insert into public.checkins (user_id, challenge_id, place_id, location, accuracy_m, distance_m,
                                 is_mocked, photo_path, status, reason, xp_awarded)
    values (v_uid, p_challenge_id, v_place.id, v_point, p_accuracy_m, v_distance,
            coalesce(p_is_mocked, false), p_photo_path, v_status, v_reason, v_xp);
  exception when unique_violation then
    -- a parallel request already completed it
    return jsonb_build_object('status','already_completed','reason',null,
                              'distance_m',null,'xp_awarded',0,'new_badges','[]'::jsonb,'new_county',false);
  end;

  if v_status = 'accepted' then
    v_badges := public.award_badges(v_uid);
  end if;

  return jsonb_build_object(
    'status', v_status, 'reason', v_reason,
    'distance_m', round(v_distance::numeric, 1),
    'xp_awarded', v_xp, 'new_badges', to_jsonb(v_badges), 'new_county', v_new_county);
end $$;

-- ---------- moderation (service role only) ----------
create function public.review_checkin(p_checkin_id uuid, p_approve boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_c public.checkins%rowtype;
  v_xp integer;
  v_badges text[] := '{}';
begin
  select * into v_c from public.checkins where id = p_checkin_id for update;
  if not found or v_c.status <> 'pending' then
    raise exception 'not_pending' using errcode = 'P0001';
  end if;
  if p_approve then
    select xp into v_xp from public.challenges where id = v_c.challenge_id;
    update public.checkins set status = 'accepted', xp_awarded = v_xp, reason = null where id = v_c.id;
    v_badges := public.award_badges(v_c.user_id);
  else
    update public.checkins set status = 'rejected', reason = 'review_rejected' where id = v_c.id;
  end if;
  return jsonb_build_object('status', case when p_approve then 'accepted' else 'rejected' end,
                            'new_badges', to_jsonb(v_badges));
end $$;

-- ---------- progress + leaderboard ----------
create function public.my_progress() returns jsonb
language sql stable security definer set search_path = '' as $$
  with mine as (
    select c.xp_awarded, c.place_id, p.county_code
    from public.checkins c join public.places p on p.id = c.place_id
    where c.user_id = auth.uid() and c.status = 'accepted'
  )
  select jsonb_build_object(
    'xp',        coalesce((select sum(xp_awarded) from mine), 0),
    'level',     public.level_for_xp(coalesce((select sum(xp_awarded) from mine), 0)::int),
    'places',    (select count(distinct place_id) from mine),
    'counties',  coalesce((select jsonb_agg(distinct county_code) from mine), '[]'::jsonb),
    'badges',    coalesce((select jsonb_agg(badge_code order by earned_at)
                           from public.user_badges where user_id = auth.uid()), '[]'::jsonb),
    'pending',   (select count(*) from public.checkins
                  where user_id = auth.uid() and status = 'pending'));
$$;

create function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friendships f
                 where f.status = 'accepted'
                   and ((f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a)));
$$;

-- me + accepted friends who don't have a private profile
create function public.friends_leaderboard()
returns table (user_id uuid, display_name text, xp bigint, level integer, places bigint, counties bigint, is_me boolean)
language sql stable security definer set search_path = '' as $$
  with people as (
    select auth.uid() as id
    union
    select case when f.requester = auth.uid() then f.addressee else f.requester end
    from public.friendships f
    where f.status = 'accepted' and auth.uid() in (f.requester, f.addressee)
  )
  select pr.id, pr.display_name,
         coalesce(sum(c.xp_awarded), 0)::bigint,
         public.level_for_xp(coalesce(sum(c.xp_awarded), 0)::int),
         count(distinct c.place_id),
         count(distinct pl.county_code),
         pr.id = auth.uid()
  from people pe
  join public.profiles pr on pr.id = pe.id
  left join public.checkins c on c.user_id = pr.id and c.status = 'accepted'
  left join public.places pl on pl.id = c.place_id
  where pr.id = auth.uid() or pr.visibility <> 'private'
  group by pr.id, pr.display_name
  order by 3 desc, 2;
$$;

-- ---------- friends ----------
create function public.add_friend(p_code text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_other uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select id into v_other from public.profiles where friend_code = upper(trim(p_code));
  if v_other is null then raise exception 'code_not_found' using errcode = 'P0002'; end if;
  if v_other = auth.uid() then raise exception 'cannot_add_self' using errcode = 'P0001'; end if;
  -- they already asked me → accept
  update public.friendships set status = 'accepted'
   where requester = v_other and addressee = auth.uid() and status = 'pending';
  if found then return 'accepted'; end if;
  if exists (select 1 from public.friendships
             where (requester = auth.uid() and addressee = v_other)
                or (requester = v_other and addressee = auth.uid())) then
    return 'already_exists';
  end if;
  insert into public.friendships (requester, addressee) values (auth.uid(), v_other);
  return 'requested';
end $$;

create function public.respond_friend_request(p_requester uuid, p_accept boolean) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if p_accept then
    update public.friendships set status = 'accepted'
     where requester = p_requester and addressee = auth.uid() and status = 'pending';
  else
    delete from public.friendships
     where requester = p_requester and addressee = auth.uid() and status = 'pending';
  end if;
  if not found then raise exception 'request_not_found' using errcode = 'P0002'; end if;
  return case when p_accept then 'accepted' else 'declined' end;
end $$;

create function public.remove_friend(p_other uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.friendships
   where (requester = auth.uid() and addressee = p_other)
      or (requester = p_other and addressee = auth.uid());
$$;

-- pending requests sent to me, with the sender's name
create function public.incoming_friend_requests()
returns table (requester uuid, display_name text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select f.requester, p.display_name, f.created_at
  from public.friendships f join public.profiles p on p.id = f.requester
  where f.addressee = auth.uid() and f.status = 'pending'
  order by f.created_at;
$$;

-- ---------- account deletion (App Store requirement) ----------
-- The app deletes the user's photos through the Storage API first,
-- then calls this. Everything else cascades from auth.users.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ---------- read model for the map/list ----------
create view public.place_list with (security_invoker = true) as
select p.id, p.name, p.county_code, co.name as county_name, p.category,
       extensions.st_y(p.location::extensions.geometry) as lat,
       extensions.st_x(p.location::extensions.geometry) as lng,
       p.radius_m, p.description, p.access_notes, p.safety_notes, p.image_url, p.info_url,
       p.attribution,
       exists (select 1 from public.checkins c
               where c.place_id = p.id and c.user_id = auth.uid() and c.status = 'accepted') as visited
from public.places p
join public.counties co on co.code = p.county_code
where p.status = 'active';

-- ===== 20261218000003_security.sql =====
-- Roam Ireland MVP: row level security + function permissions.
-- Principle: players can READ public catalogue data and their OWN records.
-- Every write that affects scores goes through a security-definer function.

alter table public.counties     enable row level security;
alter table public.places       enable row level security;
alter table public.challenges   enable row level security;
alter table public.badges       enable row level security;
alter table public.profiles     enable row level security;
alter table public.checkins     enable row level security;
alter table public.user_badges  enable row level security;
alter table public.friendships  enable row level security;
alter table public.reports      enable row level security;

-- Explicit table privileges: don't rely on the project's "grant API access to new
-- tables automatically" setting. RLS policies below then decide which ROWS each role sees.
grant usage on schema public to anon, authenticated, service_role;
grant select on public.counties, public.places, public.challenges, public.badges to anon, authenticated;
grant select on public.profiles, public.checkins, public.user_badges, public.friendships, public.reports
  to authenticated;
grant insert on public.reports to authenticated;
-- guests need the table privilege for place_list's "visited" check; RLS has no anon
-- policy on checkins, so they still see zero rows
grant select on public.checkins to anon;
grant all on all tables in schema public to service_role;

-- catalogue: readable by everyone (guests can browse)
create policy counties_read   on public.counties   for select to anon, authenticated using (true);
create policy places_read     on public.places     for select to anon, authenticated using (status = 'active');
create policy challenges_read on public.challenges for select to anon, authenticated
  using (exists (select 1 from public.places p where p.id = place_id and p.status = 'active'));
create policy badges_read     on public.badges     for select to anon, authenticated using (true);

-- profiles: see yourself, friends (unless private), and public profiles
create policy profiles_read on public.profiles for select to authenticated
  using (id = (select auth.uid())
         or visibility = 'public'
         or (visibility = 'friends' and public.are_friends(id, (select auth.uid()))));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- only these columns may be changed by the player
revoke update on public.profiles from anon, authenticated;
grant update (display_name, visibility) on public.profiles to authenticated;

-- own data only; no direct inserts/updates (functions do that)
create policy checkins_read_own on public.checkins for select to authenticated
  using (user_id = (select auth.uid()));
create policy user_badges_read_own on public.user_badges for select to authenticated
  using (user_id = (select auth.uid()));
create policy friendships_read_own on public.friendships for select to authenticated
  using ((select auth.uid()) in (requester, addressee));

-- reports: players can file and see their own
create policy reports_insert_own on public.reports for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'open');
create policy reports_read_own on public.reports for select to authenticated
  using (user_id = (select auth.uid()));

-- belt and braces: no direct writes to scoring tables from the app
revoke insert, update, delete on public.checkins, public.user_badges, public.friendships,
  public.places, public.challenges, public.badges, public.counties from anon, authenticated;
revoke update, delete on public.reports from anon, authenticated;
revoke insert, delete on public.profiles from anon, authenticated;

-- functions: lock down, then open only what the app needs
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.check_in(uuid, double precision, double precision, real, boolean, text),
  public.my_progress(),
  public.friends_leaderboard(),
  public.add_friend(text),
  public.respond_friend_request(uuid, boolean),
  public.remove_friend(uuid),
  public.incoming_friend_requests(),
  public.delete_my_account(),
  public.level_for_xp(integer),
  public.are_friends(uuid, uuid)
to authenticated;
-- review_checkin, award_badges, handle_new_user: service role / internal only

grant select on public.place_list to anon, authenticated;

-- ===== 20261218000004_storage.sql =====
-- Roam Ireland MVP: private bucket for check-in photos.
-- Path convention: <user id>/<challenge id>-<timestamp>.jpg
-- Supabase only (the storage schema doesn't exist in a plain Postgres test DB).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('checkin-photos', 'checkin-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

create policy "photos: upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'checkin-photos'
              and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos: read own" on storage.objects for select to authenticated
  using (bucket_id = 'checkin-photos'
         and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'checkin-photos'
         and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ===== 01_reference.sql =====
-- 32 counties of the island of Ireland + starter badges.
insert into public.counties (code, name, province, jurisdiction) values
  ('carlow','Carlow','Leinster','IE'), ('dublin','Dublin','Leinster','IE'),
  ('kildare','Kildare','Leinster','IE'), ('kilkenny','Kilkenny','Leinster','IE'),
  ('laois','Laois','Leinster','IE'), ('longford','Longford','Leinster','IE'),
  ('louth','Louth','Leinster','IE'), ('meath','Meath','Leinster','IE'),
  ('offaly','Offaly','Leinster','IE'), ('westmeath','Westmeath','Leinster','IE'),
  ('wexford','Wexford','Leinster','IE'), ('wicklow','Wicklow','Leinster','IE'),
  ('clare','Clare','Munster','IE'), ('cork','Cork','Munster','IE'),
  ('kerry','Kerry','Munster','IE'), ('limerick','Limerick','Munster','IE'),
  ('tipperary','Tipperary','Munster','IE'), ('waterford','Waterford','Munster','IE'),
  ('galway','Galway','Connacht','IE'), ('leitrim','Leitrim','Connacht','IE'),
  ('mayo','Mayo','Connacht','IE'), ('roscommon','Roscommon','Connacht','IE'),
  ('sligo','Sligo','Connacht','IE'),
  ('cavan','Cavan','Ulster','IE'), ('donegal','Donegal','Ulster','IE'),
  ('monaghan','Monaghan','Ulster','IE'),
  ('antrim','Antrim','Ulster','NI'), ('armagh','Armagh','Ulster','NI'),
  ('down','Down','Ulster','NI'), ('fermanagh','Fermanagh','Ulster','NI'),
  ('derry','Derry/Londonderry','Ulster','NI'), ('tyrone','Tyrone','Ulster','NI')
on conflict (code) do nothing;

insert into public.badges (code, name, description, tier, rule_kind, rule_category, threshold) values
  ('first_steps',      'First Steps',      'Complete your first check-in',      'bronze',   'total_places',    null,        1),
  ('explorer_10',      'Explorer',         'Visit 10 places',                   'silver',   'total_places',    null,        10),
  ('explorer_25',      'Seasoned Explorer','Visit 25 places',                   'gold',     'total_places',    null,        25),
  ('beach_hunter',     'Beach Hunter',     'Visit 5 coastal places',            'silver',   'category_places', 'coast',     5),
  ('castle_collector', 'Castle Collector', 'Visit 10 historic places',          'gold',     'category_places', 'history',   10),
  ('nature_lover',     'Nature Lover',     'Visit 10 nature spots',             'silver',   'category_places', 'nature',    10),
  ('culture_vulture',  'Culture Vulture',  'Visit 5 museums, galleries or art', 'silver',   'category_places', 'culture',   5),
  ('five_counties',    'Five Counties',    'Check in in 5 different counties',  'silver',   'counties',        null,        5),
  ('half_the_map',     'Half the Map',     'Check in in 16 counties',           'platinum', 'counties',        null,        16),
  ('county_master',    'County Master',    'Check in in all 32 counties',       'diamond',  'counties',        null,        32)
on conflict (code) do nothing;

-- ===== kerry.sql =====
-- Generated by tools/import_failte.py from Fáilte Ireland open data (CC BY 4.0)
-- {'rows': 6273, 'kept': 130, 'no_county': 29, 'bad_coords': 0, 'not_a_place': 4893, 'duplicate': 1}

with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('An Chonair (Conor Pass)', 'kerry', 'nature', extensions.st_setsrid(extensions.st_makepoint(-10.2072805, 52.1818742), 4326)::extensions.geography, 500, null, 'failte_ireland', '6d19973d22006681', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Annagh Church', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-9.7425210, 52.2481650), 4326)::extensions.geography, 200, null, 'failte_ireland', '6b6383cbf62dc0f3', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Ardfert Cathedral', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-9.7816297, 52.3285243), 4326)::extensions.geography, 200, 'https://heritageireland.ie/visit/places-to-visit/ardfert-cathedral/', 'failte_ireland', 'f977c318936c72b8', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Árthach Dána, Amergin Memorial Sculpture & Sundial', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-10.1721650, 51.8256197), 4326)::extensions.geography, 200, null, 'failte_ireland', '5c9d8e4ebfbc88e5', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Ballinskelligs Abbey', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-10.2714527, 51.8156395), 4326)::extensions.geography, 200, null, 'failte_ireland', '8a0ea824d0c8b654', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Baile an Sceilg (Ballinskelligs) Beach', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-10.2721545, 51.8215577), 4326)::extensions.geography, 300, 'https://www.blueflag.global/show-site?siteId=6640', 'failte_ireland', '9741fd417bd000cc', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Ballybunion Beach', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-9.6760157, 52.5131367), 4326)::extensions.geography, 300, null, 'failte_ireland', 'ece196a733137890', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Ballybunion North', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-9.6760157, 52.5131367), 4326)::extensions.geography, 300, 'https://www.blueflag.global/show-site?siteId=6641', 'failte_ireland', '45b0e212aa0dcb2d', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Ballybunion South', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-9.6760157, 52.5131367), 4326)::extensions.geography, 300, 'https://www.blueflag.global/show-site?siteId=6642', 'failte_ireland', '498152ff5f32ff7b', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Ballycarbery Castle', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-10.2586267, 51.9489036), 4326)::extensions.geography, 200, 'https://www.theringofkerry.com/ballycarbery-castle', 'failte_ireland', '3df9be5d40ac54ef', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Ballyheigue', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-9.8351693, 52.3885503), 4326)::extensions.geography, 300, 'https://www.blueflag.global/show-site?siteId=6643', 'failte_ireland', '294e6d33cbf78d38', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Ballykissane Monument', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.7854727, 52.1255557), 4326)::extensions.geography, 100, null, 'failte_ireland', 'a65d8ddd52255014', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Ballymalis Castle', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-9.6924377, 52.0845424), 4326)::extensions.geography, 200, null, 'failte_ireland', '9d8fdce369b605fb', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Béal Bán Beach', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-10.4081709, 52.1803444), 4326)::extensions.geography, 300, 'https://beachawards.ie/green-coast/sites/', 'failte_ireland', 'd2da86a7dcd32b02', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Beale Strand', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-9.6313214, 52.5739206), 4326)::extensions.geography, 300, null, 'failte_ireland', '6c693816a3ec3fd6', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Blennerville Windmill', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.7368409, 52.2568655), 4326)::extensions.geography, 150, 'http://www.blennerville-windmill.ie/', 'failte_ireland', '503255a3a51d4e47', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Bonane Heritage Park', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.5203851, 51.8295633), 4326)::extensions.geography, 150, 'http://www.bonaneheritagepark.com', 'failte_ireland', 'c920c3da3327266e', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Bray Head', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-10.3966700, 51.8919580), 4326)::extensions.geography, 200, null, 'failte_ireland', '0be5c17574578f36', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Bronze Statue of John Egan', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.8988761, 51.8377533), 4326)::extensions.geography, 100, null, 'failte_ireland', '0b2c731790874ff8', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Brushwood Studios Art Gallery', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.8699141, 51.8283309), 4326)::extensions.geography, 100, 'http://www.brushwoodstudios.com', 'failte_ireland', '6a46cf2db4db9a29', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Cablemaster''s Residence', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-10.2890660, 51.9223930), 4326)::extensions.geography, 200, 'https://atlanticvilla.ie/cablemaster-house', 'failte_ireland', 'a7e1b6020f3d0bc8', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Camp Beach', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-9.9226190, 52.2256790), 4326)::extensions.geography, 300, null, 'failte_ireland', '7654ed726ef31931', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('The Carol Cronin Gallery', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-10.2699420, 52.1417350), 4326)::extensions.geography, 100, 'https://carolcronin.com/', 'failte_ireland', '2ddfcb49626bc299', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Carrigafoyle Castle', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-9.4946444, 52.5697120), 4326)::extensions.geography, 200, null, 'failte_ireland', 'ae29a949db7c2850', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Castlegregory Beach', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-10.0135915, 52.2605411), 4326)::extensions.geography, 300, 'https://beachawards.ie/green-coast/sites/', 'failte_ireland', '66851f8b6ebdf9cf', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Ceann Sléibhe (Slea Head)', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-10.4553373, 52.1050217), 4326)::extensions.geography, 300, null, 'failte_ireland', '0789772b67fbcf5f', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Charlie Chaplin Statue', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-10.1721210, 51.8263397), 4326)::extensions.geography, 100, null, 'failte_ireland', 'd6606fde5532d9f0', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Charlie Haughey Memorial', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-10.2751531, 52.1387839), 4326)::extensions.geography, 100, null, 'failte_ireland', 'd616e4b7a411ed01', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Church Island, Lough Currane', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-10.1294440, 51.8350000), 4326)::extensions.geography, 200, null, 'failte_ireland', 'bfea53ac47b7509b', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Cill Rialaig Arts Centre', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-10.2664340, 51.8325820), 4326)::extensions.geography, 100, 'https://cillrialaigartscentre.com', 'failte_ireland', 'd68006efad5d1165', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Clogher Beach', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-10.4611822, 52.1567511), 4326)::extensions.geography, 300, null, 'failte_ireland', '21df4e72e600dffc', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Com an Chiste (Coomakista)', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-10.1668928, 51.7763412), 4326)::extensions.geography, 200, null, 'failte_ireland', 'e45916e66678f23a', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Crag Cave', 'kerry', 'nature', extensions.st_setsrid(extensions.st_makepoint(-9.4443640, 52.2470820), 4326)::extensions.geography, 500, 'https://cragcave.com/', 'failte_ireland', 'cbc510a6970e6899', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Cuan an Daingin (Dingle Harbour)', 'kerry', 'nature', extensions.st_setsrid(extensions.st_makepoint(-10.2782348, 52.1387107), 4326)::extensions.geography, 500, null, 'failte_ireland', '69543a8d50e8c7ca', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Derreen Gardens', 'kerry', 'nature', extensions.st_setsrid(extensions.st_makepoint(-9.7800023, 51.7689586), 4326)::extensions.geography, 250, 'https://www.derreengarden.com/', 'failte_ireland', '7fc997cc177e88a9', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Doire Fhíonáin (Derrynane)', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-10.1373675, 51.7598406), 4326)::extensions.geography, 300, 'https://www.blueflag.global/show-site?siteId=6646', 'failte_ireland', '83b4f06f358ea494', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Derrynane House', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-10.1306684, 51.7624460), 4326)::extensions.geography, 200, 'https://heritageireland.ie/places-to-visit/derrynane-house/', 'failte_ireland', '62b97a2f92954950', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Díseart', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-10.2705190, 52.1418479), 4326)::extensions.geography, 150, 'http://www.diseart.ie', 'failte_ireland', '2b1d1dccd52a21e4', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Dooks Beach', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-9.9296670, 52.0778003), 4326)::extensions.geography, 300, null, 'failte_ireland', '0cbf1d1e95c1910b', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Dún An Óir', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-10.4149455, 52.1901965), 4326)::extensions.geography, 200, 'http://www.megalithicireland.com/Dun%20an%20Oir,%20Smerwick.html', 'failte_ireland', '17103244335dd3e7', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Dunloe Castle', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-9.6274190, 52.0596710), 4326)::extensions.geography, 200, 'https://www.thedunloe.com/dunloe-castle', 'failte_ireland', 'bf6524de3c35a858', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Dunloe Ogham Stones', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.6348020, 52.0603970), 4326)::extensions.geography, 100, null, 'failte_ireland', '99cb885e2796d3e7', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Fahan Beehive Huts', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-10.4215360, 52.1016785), 4326)::extensions.geography, 200, 'https://www.beehivehuts.com/', 'failte_ireland', '0b53886064f678ab', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Fermoyle Strand', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-10.1228942, 52.2437306), 4326)::extensions.geography, 300, null, 'failte_ireland', 'eb924bc27bee1d39', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Fitzmaurice Castle', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-9.6774631, 52.5120069), 4326)::extensions.geography, 200, 'https://www.ballybunion.ie/things-to-do/attractions/ballybunion-castle.html', 'failte_ireland', '8b5510f65f047b4d', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Gallarus Oratory Visitor Centre', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-10.3494110, 52.1727220), 4326)::extensions.geography, 150, null, 'failte_ireland', '6b4e5312f4410979', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Garden of Europe', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.4753219, 52.4443441), 4326)::extensions.geography, 100, null, 'failte_ireland', 'c9ec59f8f983ab67', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Garden of the Senses', 'kerry', 'nature', extensions.st_setsrid(extensions.st_makepoint(-9.7045430, 52.2662523), 4326)::extensions.geography, 250, 'https://www.yourdailyadventure.com/attraction/tralee-town-park/', 'failte_ireland', 'cf11365a8cfa65c5', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Gleninchaquin Park', 'kerry', 'nature', extensions.st_setsrid(extensions.st_makepoint(-9.6605685, 51.8019966), 4326)::extensions.geography, 400, 'https://gleninchaquinpark.com/', 'failte_ireland', '9f8b7b4f10461442', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Greenlane Gallery', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-10.2709080, 52.1395790), 4326)::extensions.geography, 100, 'https://www.greenlanegallery.com/', 'failte_ireland', 'fd18c4f01591e7dd', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Greta''s Herbs', 'kerry', 'nature', extensions.st_setsrid(extensions.st_makepoint(-10.0375747, 52.1524334), 4326)::extensions.geography, 250, 'https://gretasherbs.com/', 'failte_ireland', 'fda5e06deb8fe42c', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('The Blasket Centre - Ionad an Bhlascaoid', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-10.4626825, 52.1325179), 4326)::extensions.geography, 150, 'https://heritageireland.ie/places-to-visit/the-blasket-centre-ionad-an-bhlascaoid/', 'failte_ireland', '3452505372fc3a87', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('It Must Be Dingle Gallery', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-10.4290671, 52.1763326), 4326)::extensions.geography, 100, 'https://www.itmustbedingle.com/', 'failte_ireland', '993f988fe538ab05', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Jane Hilliard Gallery', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.7077630, 52.2693541), 4326)::extensions.geography, 100, 'http://www.janehilliard.com/', 'failte_ireland', '2a33f916d56ea94f', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('John Hurley Gallery', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.7054620, 52.2690129), 4326)::extensions.geography, 100, 'http://hurleyscapes.com/', 'failte_ireland', 'f1143ea1bc982749', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Johnny O''Leary Memorial Statue', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.5071997, 52.0573361), 4326)::extensions.geography, 100, null, 'failte_ireland', '53c7e7bc7aad0d30', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Kells Bay House And Gardens', 'kerry', 'nature', extensions.st_setsrid(extensions.st_makepoint(-10.0997110, 52.0228070), 4326)::extensions.geography, 250, 'https://www.kellsbay.ie/', 'failte_ireland', '4c07b02f75827ae7', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Kells', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-10.1045888, 52.0248991), 4326)::extensions.geography, 300, 'https://www.blueflag.global/show-site?siteId=6654', 'failte_ireland', '0345d3446f6134df', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Kenmare Butter Market', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.5848484, 51.8804610), 4326)::extensions.geography, 100, 'https://kenmarebuttermarket.org/', 'failte_ireland', '998dc91756279473', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Kenmare Courtyard Gallery', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.5831926, 51.8795384), 4326)::extensions.geography, 100, 'https://www.kenmarecourtyardgallery.ie/', 'failte_ireland', '3256fccdb7b627f0', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Kenmare Heritage Centre', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.5846420, 51.8808070), 4326)::extensions.geography, 150, null, 'failte_ireland', '0fef1bacdb82e01a', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Kenmare Lace and Design Centre', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.5846925, 51.8805844), 4326)::extensions.geography, 150, 'https://kenmarelace.ie/', 'failte_ireland', 'f61f35a7c8c45d58', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Kerry Cliffs', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-10.3854620, 51.8684832), 4326)::extensions.geography, 200, null, 'failte_ireland', 'cc2d32d07a9554a2', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Kerry International Dark-Sky Reserve', 'kerry', 'nature', extensions.st_setsrid(extensions.st_makepoint(-10.2945499, 51.8589695), 4326)::extensions.geography, 500, 'https://www.kerrydarkskytourism.com/', 'failte_ireland', '069e76716b8d88fd', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Kerry Writers'' Museum', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.4864602, 52.4446144), 4326)::extensions.geography, 150, 'https://www.kerrywritersmuseum.com/', 'failte_ireland', 'fd3220d690d8f629', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Kilgarvan Motor Museum', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.4341640, 51.8891340), 4326)::extensions.geography, 150, 'https://kilgarvanmotormuseum.ie/wp/', 'failte_ireland', '5e485a17eaba8e46', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Killagha Abbey', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-9.7305741, 52.1496003), 4326)::extensions.geography, 200, null, 'failte_ireland', '09e3c3ffd6d83cd1', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Killarney Art Gallery', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.5091149, 52.0588845), 4326)::extensions.geography, 100, 'https://www.killarneyartgallery.com/', 'failte_ireland', 'b20ab3e9720dd27c', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Killarney National Park', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-9.5066400, 52.0209900), 4326)::extensions.geography, 200, 'https://www.nationalparks.ie/killarney/', 'failte_ireland', '9cb2887e27ea4806', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Killarney Sports & Leisure Centre', 'kerry', 'nature', extensions.st_setsrid(extensions.st_makepoint(-9.4854243, 52.0619939), 4326)::extensions.geography, 400, 'https://killarney.coralleisure.ie/', 'failte_ireland', 'aaa8ddcdd98a67df', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Kilmakilloge', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-9.7983422, 51.7828060), 4326)::extensions.geography, 300, null, 'failte_ireland', '0aae2b39717470b6', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Kilmalkedar Church', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-10.3388780, 52.1852920), 4326)::extensions.geography, 200, 'https://dingle-peninsula.ie/component/zoo/item/kilmalkedar-church.html', 'failte_ireland', '94678662faf17357', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Kinard Beach', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-10.2063005, 52.1208723), 4326)::extensions.geography, 300, null, 'failte_ireland', '2b2c3fd2e9a87e1a', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Knockreer House and Gardens', 'kerry', 'nature', extensions.st_setsrid(extensions.st_makepoint(-9.5242233, 52.0592664), 4326)::extensions.geography, 250, 'https://www.killarneynationalpark.ie/', 'failte_ireland', 'b4311e87e6f6baf7', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Kyrie Eleison Abbey', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-9.6871592, 52.3534185), 4326)::extensions.geography, 200, 'http://homepage.tinet.ie/~abbeydorney/Kyrieeleisonpictures.html', 'failte_ireland', 'f835ee8ec9d0e670', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Lislaughtin Franciscan Friary', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-9.4786100, 52.5473340), 4326)::extensions.geography, 200, 'https://ballylongfordsnaps.com/lislaughtin-abbey/', 'failte_ireland', 'd61c59b2b70f2f42', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Listowel Castle', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-9.4869317, 52.4443513), 4326)::extensions.geography, 200, 'https://heritageireland.ie/places-to-visit/listowel-castle/', 'failte_ireland', '94b2fca678044d26', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Littor Beach', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-9.5787059, 52.5737055), 4326)::extensions.geography, 300, 'https://beachawards.ie/green-coast/sites/', 'failte_ireland', 'f0336d40b735f4e3', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Maharabeg', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-10.0256725, 52.2790224), 4326)::extensions.geography, 300, 'https://www.blueflag.global/show-site?siteId=6656', 'failte_ireland', '6a10a0b7c74acf91', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Eamon Kelly Memorial Statue', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.2719471, 52.1166851), 4326)::extensions.geography, 100, null, 'failte_ireland', '753ac36fe27bff16', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Michael J Quill Centre', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.4614300, 51.9026560), 4326)::extensions.geography, 150, 'http://www.historic-ireland.com/places/778.html', 'failte_ireland', 'afc8b8b57e41583b', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Mick O''Dwyer Statue', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-10.1721644, 51.8267389), 4326)::extensions.geography, 100, null, 'failte_ireland', '7ea7caa6c34ee34f', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Minard Castle', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-10.1104518, 52.1260249), 4326)::extensions.geography, 200, 'http://www.megalithicireland.com/Minard%20Castle.html', 'failte_ireland', 'f878af3086984ba1', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Mountain Stage', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-10.0346030, 52.0359240), 4326)::extensions.geography, 300, null, 'failte_ireland', 'f9dedcf40c0475b6', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Monsignor Hugh O''Flaherty Memorial Statue', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.5110669, 52.0572116), 4326)::extensions.geography, 100, null, 'failte_ireland', '537553b30df5cb12', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Muckross And Dinis Tour', 'kerry', 'nature', extensions.st_setsrid(extensions.st_makepoint(-9.5002027, 52.0267771), 4326)::extensions.geography, 400, null, 'failte_ireland', '79c744c631921b10', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Muckross Friary', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-9.4947933, 52.0261718), 4326)::extensions.geography, 200, null, 'failte_ireland', '34ec6f1f16428f51', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Muckross House, Gardens & Traditional Farms', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-9.5042922, 52.0180827), 4326)::extensions.geography, 200, 'https://www.muckross-house.ie/', 'failte_ireland', '09cf8ea168da2121', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Murreagh Beach', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-10.3607833, 52.1859227), 4326)::extensions.geography, 300, null, 'failte_ireland', '086d022224985cf2', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Músaem Chorca Dhuibhne - West Kerry Museum', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-10.4060396, 52.1665474), 4326)::extensions.geography, 150, 'https://westkerrymuseum.com/', 'failte_ireland', '487531885f988fe7', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Norman McCloskey Gallery', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.5830716, 51.8800424), 4326)::extensions.geography, 100, 'https://www.normanmccloskey.com/', 'failte_ireland', 'f5c432e110a61727', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('North Kerry Museum', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.6553707, 52.4708634), 4326)::extensions.geography, 150, 'http://www.northkerrymuseum.com', 'failte_ireland', 'a2a89cb8d7bc7b89', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('O''Connell Memorial Church', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-10.2254183, 51.9469561), 4326)::extensions.geography, 200, 'https://www.dioceseofkerry.ie/parish/cahersiveen/', 'failte_ireland', 'c396a645573c1d5e', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Parkavonear Castle', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-9.5550062, 52.0759354), 4326)::extensions.geography, 200, 'http://www.megalithicireland.com/Parkavonear%20Castle.html', 'failte_ireland', '77b726ec185a4d33', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Pikeman Statue', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.7051622, 52.2690980), 4326)::extensions.geography, 100, null, 'failte_ireland', '31baa9c94a58b101', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Charles De Gaulle Memorial', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.9018436, 51.8388355), 4326)::extensions.geography, 100, null, 'failte_ireland', 'a940a8db8d298495', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Rattoo Round Tower', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-9.6501940, 52.4426651), 4326)::extensions.geography, 200, null, 'failte_ireland', 'f0d99293c0b21e0c', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Rose of Tralee Statue', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.7043707, 52.2671298), 4326)::extensions.geography, 100, null, 'failte_ireland', '38a0b27bd87255f2', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Ross Castle', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-9.5314381, 52.0412494), 4326)::extensions.geography, 200, 'https://heritageireland.ie/visit/places-to-visit/ross-castle/', 'failte_ireland', '61b9e2935e4200a6', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Rossbeigh Beach', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-9.9758906, 52.0674302), 4326)::extensions.geography, 300, 'https://www.blueflag.global/show-site?siteId=6659', 'failte_ireland', 'a31d8a254cfca75d', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Siamsa Tíre Theatre and Arts Centre, Tralee', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.7083368, 52.2666168), 4326)::extensions.geography, 100, 'https://siamsatire.com/', 'failte_ireland', '815e1aecdeecd10d', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Siopa Chill Rialaig', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-10.2663060, 51.8325780), 4326)::extensions.geography, 100, 'https://www.facebook.com/CillRialaigArtsCentre/', 'failte_ireland', 'addb79e2fd7fd051', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Srón Bhroin (Brandon Point)', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-10.1605821, 52.2878270), 4326)::extensions.geography, 300, null, 'failte_ireland', 'f52df1a548f3d1df', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('St Mary''s Cathedral Killarney', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-9.5181868, 52.0596136), 4326)::extensions.geography, 200, 'http://www.killarneyparish.com/', 'failte_ireland', 'e772f31d4b7e9e35', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Statue of John B. Keane', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.4859024, 52.4459208), 4326)::extensions.geography, 100, null, 'failte_ireland', 'ce6356e12527614d', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Statue of King Puck Killorglin', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.7818577, 52.1063940), 4326)::extensions.geography, 100, null, 'failte_ireland', '8fd967d063113953', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Tarbert Bridewell Courthouse & Jail Museum', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-9.3763860, 52.5737727), 4326)::extensions.geography, 200, 'https://www.tarbertbridewell.com/', 'failte_ireland', 'e33362f69d09bad6', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Tarbert House', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-9.3689933, 52.5796639), 4326)::extensions.geography, 200, 'http://www.kerrytourism.tarbert.ie/things-to-do/visit-tarbert-house', 'failte_ireland', '8dc954f750633523', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Tech Amergin', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-10.1723310, 51.8295850), 4326)::extensions.geography, 100, 'http://www.techamergin.com', 'failte_ireland', '031667d697a195e4', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('The Back Lane Pop Up Gallery', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.5062927, 52.0589956), 4326)::extensions.geography, 100, 'http://thebacklanegallery.blogspot.com/', 'failte_ireland', '50f25ceb2a627f8b', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('An Blascaod Mór - the Blasket Islands', 'kerry', 'nature', extensions.st_setsrid(extensions.st_makepoint(-10.5410599, 52.0908243), 4326)::extensions.geography, 500, 'https://heritageireland.ie/visit/places-to-visit/the-blasket-centre-ionad-an-bhlascaoid/', 'failte_ireland', 'c8ae9ffc6e2ef2fa', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('The Diaspora Lady', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.7897011, 52.1066300), 4326)::extensions.geography, 100, null, 'failte_ireland', '10bdf6934cf34d67', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Dingle Whiskey Distillery', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-10.2892974, 52.1418288), 4326)::extensions.geography, 150, 'http://dingledistillery.ie', 'failte_ireland', '8bbd1d13ec890787', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('The Mission Sculpture', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.5135087, 52.0570463), 4326)::extensions.geography, 100, null, 'failte_ireland', '6ed2cbfa8a0baadb', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('The Old Barracks', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-10.2241422, 51.9495651), 4326)::extensions.geography, 200, 'https://www.theoldbarracks.net/', 'failte_ireland', '1a1cb3309578accd', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Skellig Micheal', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-10.5387146, 51.7728558), 4326)::extensions.geography, 200, 'https://heritageireland.ie/places-to-visit/skellig-michael/', 'failte_ireland', '5d682da3be21baf4', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('The Trinity Tree Dingle', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-10.2710030, 52.1415650), 4326)::extensions.geography, 100, null, 'failte_ireland', 'e856adbe068a13cd', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('The Way the Fairies Went', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.9002382, 51.8373175), 4326)::extensions.geography, 100, null, 'failte_ireland', 'a60a68ff927ee236', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Tig Bhric & West Kerry Brewery', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-10.3863964, 52.1704021), 4326)::extensions.geography, 150, 'https://westkerrybrewery.ie/our-experiences/', 'failte_ireland', '08f8790740d1a418', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Valentia Island Heritage Centre', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-10.2945970, 51.9255310), 4326)::extensions.geography, 150, 'http://www.vhc.cablehistory.org', 'failte_ireland', '0855a61db125105b', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Valentia Island Lighthouse', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-10.3213857, 51.9335889), 4326)::extensions.geography, 150, 'https://valentiaisland.ie/valentia-island-lighthouse/', 'failte_ireland', 'ce5e90511dca4bbd', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Fionntrá (Ventry)', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-10.3639752, 52.1325654), 4326)::extensions.geography, 300, 'https://www.blueflag.global/show-site?siteId=6663', 'failte_ireland', 'a393a3f51b2d20f2', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Vincent Hyland Art Gallery', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-10.1068730, 51.7544060), 4326)::extensions.geography, 100, 'https://www.vincenthylandartist.com/', 'failte_ireland', 'c7f074a1ff484ce4', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Waterville Beach', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-10.1726633, 51.8262565), 4326)::extensions.geography, 300, 'https://beachawards.ie/green-coast/sites/', 'failte_ireland', '7108a2d1c4ffb6e0', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Waterville Heritage Gallery', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-10.1728816, 51.8283693), 4326)::extensions.geography, 150, 'https://skelliggiftstore.com', 'failte_ireland', '569cb96a8eacd57d', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('White Strand, Caherciveen', 'kerry', 'coast', extensions.st_setsrid(extensions.st_makepoint(-10.2744456, 51.9431292), 4326)::extensions.geography, 300, 'https://www.blueflag.global/show-site?siteId=6664', 'failte_ireland', '924a4fc988a8e5c2', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Writers Wall', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-10.2786912, 52.1443777), 4326)::extensions.geography, 100, null, 'failte_ireland', '7038e78bdce1898b', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Gailearaí', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.6676911, 52.2921917), 4326)::extensions.geography, 100, 'https://gailearai.ie/', 'failte_ireland', '67a20369a1ebfc8b', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('Church of Saint John the Evangelist', 'kerry', 'history', extensions.st_setsrid(extensions.st_makepoint(-9.7038352, 52.2709505), 4326)::extensions.geography, 150, 'https://www.discoverkerry.com/listing/church-of-st-john-the-evangelist/70608101/', 'failte_ireland', 'cf497e0cfb91116f', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
with p as (insert into public.places (name, county_code, category, location, radius_m, info_url, source, source_ref, licence, attribution, status) values ('The Kilmorna Collection', 'kerry', 'culture', extensions.st_setsrid(extensions.st_makepoint(-9.4846115, 52.4462897), 4326)::extensions.geography, 100, 'https://www.thekilmornacollection.com/', 'failte_ireland', 'bca57d2f2d479410', 'CC BY 4.0', 'Contains data from Fáilte Ireland, licensed under CC BY 4.0', 'active') on conflict (source, source_ref) do nothing returning id, name) insert into public.challenges (place_id, title, task, xp) select id, 'Visit ' || name, 'Get to ' || name || ' and check in on site.', 100 from p;
