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
