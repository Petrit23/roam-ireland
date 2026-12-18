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
