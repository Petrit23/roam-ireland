-- Minimal stand-ins for what Supabase provides, so the migrations can be tested
-- on a plain Postgres + PostGIS. NOT for production.
create schema if not exists extensions;
create schema if not exists auth;
do $$ begin
  create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin
  create role authenticated nologin; exception when duplicate_object then null; end $$;
do $$ begin
  create role service_role nologin bypassrls; exception when duplicate_object then null; end $$;
grant usage on schema public, extensions, auth to anon, authenticated, service_role;

create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  raw_user_meta_data jsonb not null default '{}'
);
-- same lookup Supabase uses: sub claim from the request JWT
create function auth.uid() returns uuid language sql stable as $$
  select nullif(coalesce(current_setting('request.jwt.claim.sub', true),
                         (current_setting('request.jwt.claims', true)::jsonb ->> 'sub')), '')::uuid
$$;
grant execute on function auth.uid() to anon, authenticated, service_role;

-- Strictest case: NO automatic grants on new tables (Supabase's "Grant API access to
-- new tables automatically" unticked). The migrations must grant everything they need.
