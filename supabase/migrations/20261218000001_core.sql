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
