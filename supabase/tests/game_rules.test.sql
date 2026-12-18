-- Game rules + security tests. Run via tests/run_local.sh (fails fast on any error).
\set ON_ERROR_STOP 1
set client_min_messages = warning;

create schema test;
grant usage on schema test to anon, authenticated;
create function test.eq(label text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then
    raise exception 'FAIL %: got %, want %', label, got, want;
  end if;
  raise notice 'ok  %', label;
end $$;
create function test.raises(label text, stmt text, want text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    if position(want in sqlerrm) > 0 then raise notice 'ok  % (%)', label, sqlerrm; return; end if;
    raise exception 'FAIL %: wrong error "%", want "%"', label, sqlerrm, want;
  end;
  raise exception 'FAIL %: no error, want "%"', label, want;
end $$;
grant execute on all functions in schema test to anon, authenticated;
set client_min_messages = notice;

-- ---------- fixtures (as superuser) ----------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.ie', '{"display_name":"Aoife"}'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.ie', '{"display_name":"Brian"}'),
  ('00000000-0000-0000-0000-00000000000c', 'c@test.ie', '{}');
select test.eq('profiles auto-created', (select count(*) from public.profiles)::int, 3);
select test.eq('default display name', (select display_name like 'Explorer %' from public.profiles
  where id = '00000000-0000-0000-0000-00000000000c'), true);

-- pick real seeded places (Kerry is the active pilot county)
select c.id as ch_kerry1, p.id as place_kerry1,
       extensions.st_y(p.location::extensions.geometry) as lat1, extensions.st_x(p.location::extensions.geometry) as lng1,
       p.radius_m as r1
from public.places p join public.challenges c on c.place_id = p.id
where p.name = 'Ballybunion Beach' \gset
select c.id as ch_kerry2, extensions.st_y(p.location::extensions.geometry) as lat2,
       extensions.st_x(p.location::extensions.geometry) as lng2
from public.places p join public.challenges c on c.place_id = p.id
where p.name = 'Carrigafoyle Castle' \gset
select c.id as ch_kerry3, extensions.st_y(p.location::extensions.geometry) as lat3,
       extensions.st_x(p.location::extensions.geometry) as lng3, p.radius_m as r3
from public.places p join public.challenges c on c.place_id = p.id
where p.name = 'Ballycarbery Castle' \gset
-- a Dublin place, activated for the travel test
update public.places set status = 'active' where name = (
  select name from public.places where county_code = 'dublin' and category = 'history' order by name limit 1);
select c.id as ch_dub, extensions.st_y(p.location::extensions.geometry) as latd,
       extensions.st_x(p.location::extensions.geometry) as lngd
from public.places p join public.challenges c on c.place_id = p.id
where p.county_code = 'dublin' and p.status = 'active' limit 1 \gset
-- an inactive place
select c.id as ch_inactive, extensions.st_y(p.location::extensions.geometry) as lati,
       extensions.st_x(p.location::extensions.geometry) as lngi
from public.places p join public.challenges c on c.place_id = p.id
where p.status = 'under_review' limit 1 \gset
-- photo challenge + expired weekly challenge on Kerry place 3
insert into public.challenges (place_id, title, task, evidence, xp)
  select place_id, 'Castle photo', 'Photo of the castle from the road', 'gps_photo', 150
  from public.challenges where id = :'ch_kerry3' returning id as ch_photo \gset
insert into public.challenges (place_id, title, task, is_weekly, active_from, active_to)
  select place_id, 'Last week', 'expired', true, now() - interval '14 days', now() - interval '7 days'
  from public.challenges where id = :'ch_kerry3' returning id as ch_expired \gset
-- test points at known distances from place 1 (due north)
select extensions.st_y(extensions.st_project(location, (radius_m + 40)::float8, 0)::extensions.geometry) as lat_in,
       extensions.st_y(extensions.st_project(location, (radius_m + 60)::float8, 0)::extensions.geometry) as lat_out,
       extensions.st_y(extensions.st_project(location, 2000, 0)::extensions.geometry) as lat_far
from public.places where id = :'place_kerry1' \gset
select friend_code as code_a from public.profiles where id = '00000000-0000-0000-0000-00000000000a' \gset
select friend_code as code_c from public.profiles where id = '00000000-0000-0000-0000-00000000000c' \gset
update public.profiles set visibility = 'private' where id = '00000000-0000-0000-0000-00000000000c';

-- ---------- anonymous guest ----------
select set_config('request.jwt.claims', '{}', false);
set role anon;
select test.eq('guest can browse active places', (select count(*) > 100 from public.place_list), true);
select test.raises('guest cannot check in',
  format('select public.check_in(%L, 52.5, -9.6, 10)', :'ch_kerry1'), 'permission denied');
reset role;
select test.eq('guest place_list = active only',
  (select count(*) from public.place_list)::int, (select count(*) from public.places where status='active')::int);

-- ---------- player A: core loop ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', false);
set role authenticated;

select public.check_in(:'ch_kerry1', :'lat_far', :'lng1', 10) as r \gset
select test.eq('2 km away → too_far', (:'r'::jsonb->>'status') || '/' || (:'r'::jsonb->>'reason'), 'rejected/too_far');
select public.check_in(:'ch_kerry1', :'lat1', :'lng1', 150) as r \gset
select test.eq('accuracy 150 m → poor_accuracy', :'r'::jsonb->>'reason', 'poor_accuracy');
select public.check_in(:'ch_kerry1', :'lat1', :'lng1', 10, true) as r \gset
select test.eq('mocked GPS → mock_location', :'r'::jsonb->>'reason', 'mock_location');
select public.check_in(:'ch_kerry1', :'lat_out', :'lng1', 50) as r \gset
select test.eq('radius+60 m with 50 m accuracy → too_far', :'r'::jsonb->>'reason', 'too_far');

select public.check_in(:'ch_kerry1', :'lat_in', :'lng1', 50) as r \gset
select test.eq('radius+40 m with 50 m accuracy → accepted', :'r'::jsonb->>'status', 'accepted');
select test.eq('100 XP awarded', (:'r'::jsonb->>'xp_awarded')::int, 100);
select test.eq('first county stamp', (:'r'::jsonb->>'new_county')::boolean, true);
select test.eq('First Steps badge', :'r'::jsonb->'new_badges', '["first_steps"]'::jsonb);
reset role;
update public.checkins set created_at = created_at - interval '2 hours'
 where user_id = '00000000-0000-0000-0000-00000000000a';  -- simulate real travel time
set role authenticated;

select public.check_in(:'ch_kerry1', :'lat1', :'lng1', 5) as r \gset
select test.eq('second visit → already_completed, no XP',
  (:'r'::jsonb->>'status') || '/' || (:'r'::jsonb->>'xp_awarded'), 'already_completed/0');

select public.check_in(:'ch_kerry2', :'lat2', :'lng2', 8) as r \gset
select test.eq('second Kerry place accepted, not a new county',
  (:'r'::jsonb->>'status') || '/' || (:'r'::jsonb->>'new_county'), 'accepted/false');
reset role;
update public.checkins set created_at = created_at - interval '2 hours'
 where user_id = '00000000-0000-0000-0000-00000000000a';  -- simulate real travel time
set role authenticated;

-- photo rules
select public.check_in(:'ch_photo', :'lat3', :'lng3', 8) as r \gset
select test.eq('photo challenge without photo → photo_required', :'r'::jsonb->>'reason', 'photo_required');
select test.raises('photo in someone else''s folder is refused',
  format('select public.check_in(%L, %s, %s, 8, false, %L)', :'ch_photo', :'lat3', :'lng3',
         '00000000-0000-0000-0000-00000000000b/x.jpg'), 'invalid_photo_path');
select public.check_in(:'ch_photo', :'lat3', :'lng3', 8, false,
  '00000000-0000-0000-0000-00000000000a/castle.jpg') as r \gset
select test.eq('photo challenge with own photo → 150 XP', (:'r'::jsonb->>'xp_awarded')::int, 150);

-- availability rules
select test.raises('under_review place refused',
  format('select public.check_in(%L, %s, %s, 8)', :'ch_inactive', :'lati', :'lngi'), 'place_not_active');
select test.raises('expired weekly challenge refused',
  format('select public.check_in(%L, %s, %s, 8)', :'ch_expired', :'lat3', :'lng3'), 'challenge_not_active');

-- Kerry → Dublin seconds later = impossible travel → held for review
select public.check_in(:'ch_dub', :'latd', :'lngd', 8) as r \gset
select test.eq('impossible travel → pending, no XP',
  (:'r'::jsonb->>'status') || '/' || (:'r'::jsonb->>'reason') || '/' || (:'r'::jsonb->>'xp_awarded'),
  'pending/travel_review/0');
select test.eq('progress: 350 XP, level 1, 3 places, 1 county, 1 pending',
  (select format('%s/%s/%s/%s/%s', p->>'xp', p->>'level', p->>'places', p->'counties', p->>'pending')
   from public.my_progress() p), '350/1/3/["kerry"]/1');
select test.raises('players cannot approve their own check-ins',
  format('select public.review_checkin(%L, true)',
         (select id from public.checkins where status = 'pending' limit 1)), 'permission denied');

-- direct writes are blocked
select test.raises('no direct insert into checkins',
  format('insert into public.checkins (user_id, challenge_id, place_id, location, accuracy_m, distance_m, status, xp_awarded) '
         'select %L, id, place_id, ''SRID=4326;POINT(0 0)'', 1, 0, ''accepted'', 9999 from public.challenges limit 1',
         '00000000-0000-0000-0000-00000000000a'), 'permission denied');
select test.raises('no direct badge grants',
  'insert into public.user_badges values (''00000000-0000-0000-0000-00000000000a'', ''county_master'')',
  'permission denied');
select test.raises('friend_code is read-only',
  'update public.profiles set friend_code = ''HACKED00''', 'permission denied');
update public.profiles set display_name = 'Aoife K';
select test.eq('can rename self', (select display_name from public.profiles
  where id = '00000000-0000-0000-0000-00000000000a'), 'Aoife K');
reset role;

-- moderator approves the Dublin check-in
select public.review_checkin((select id from public.checkins where status = 'pending' limit 1), true) as r \gset
select test.eq('approved → accepted', :'r'::jsonb->>'status', 'accepted');

-- ---------- player B: privacy + friends ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', false);
set role authenticated;
select test.eq('B cannot see A''s check-ins', (select count(*) from public.checkins)::int, 0);
select test.eq('B cannot see A''s profile before friending',
  (select count(*) from public.profiles where id = '00000000-0000-0000-0000-00000000000a')::int, 0);
update public.profiles set display_name = 'pwned' where id = '00000000-0000-0000-0000-00000000000a';
select test.eq('B sends request to A', public.add_friend(:'code_a'), 'requested');
select test.eq('duplicate request ignored', public.add_friend(:'code_a'), 'already_exists');
select test.raises('cannot add self', format('select public.add_friend(%L)',
  (select friend_code from public.profiles where id = '00000000-0000-0000-0000-00000000000b')), 'cannot_add_self');
select test.raises('unknown code', 'select public.add_friend(''NOPE0000'')', 'code_not_found');
reset role;
select test.eq('B could not rename A', (select display_name from public.profiles
  where id = '00000000-0000-0000-0000-00000000000a'), 'Aoife K');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', false);
set role authenticated;
select test.eq('A sees 1 incoming request', (select count(*) from public.incoming_friend_requests())::int, 1);
select test.eq('A accepts', public.respond_friend_request('00000000-0000-0000-0000-00000000000b', true), 'accepted');
select test.eq('A friends C (private profile)', public.add_friend(:'code_c'), 'requested');
select test.eq('leaderboard: A (450 XP) then B (0)',
  (select string_agg(display_name || ':' || xp, ',' order by xp desc) from public.friends_leaderboard()),
  'Aoife K:450,Brian:0');
select test.eq('A: 2 counties after approval',
  (select jsonb_array_length(p->'counties') from public.my_progress() p), 2);
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c"}', false);
set role authenticated;
select test.eq('C accepts A', public.respond_friend_request('00000000-0000-0000-0000-00000000000a', true), 'accepted');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', false);
set role authenticated;
select test.eq('private friend C hidden from A''s leaderboard',
  (select count(*) from public.friends_leaderboard())::int, 2);
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', false);
set role authenticated;
select test.eq('B (friend) can now see A''s profile',
  (select count(*) from public.profiles where id = '00000000-0000-0000-0000-00000000000a')::int, 1);
select test.eq('A''s visits don''t show as visited for B',
  (select count(*) from public.place_list where visited)::int, 0);
reset role;

-- ---------- rate limit ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', false);
set role authenticated;
do $$ declare i int; begin
  for i in 1..10 loop
    perform public.check_in((select c.id from public.challenges c join public.places p on p.id=c.place_id
                             where p.name = 'Ballybunion Beach'), 0, 0, 10);
  end loop;
end $$;
select test.raises('11th attempt in 10 min → rate_limited',
  format('select public.check_in(%L, 0, 0, 10)', :'ch_kerry1'), 'rate_limited');
reset role;

-- ---------- account deletion ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', false);
set role authenticated;
select public.delete_my_account();
reset role;
select test.eq('A fully deleted (user, profile, checkins, badges, friendships)',
  (select format('%s/%s/%s/%s/%s',
     (select count(*) from auth.users where id = '00000000-0000-0000-0000-00000000000a'),
     (select count(*) from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
     (select count(*) from public.checkins where user_id = '00000000-0000-0000-0000-00000000000a'),
     (select count(*) from public.user_badges where user_id = '00000000-0000-0000-0000-00000000000a'),
     (select count(*) from public.friendships where '00000000-0000-0000-0000-00000000000a' in (requester, addressee)))),
  '0/0/0/0/0');

\echo ALL TESTS PASSED
