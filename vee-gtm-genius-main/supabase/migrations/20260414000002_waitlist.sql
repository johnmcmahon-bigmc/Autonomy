-- Waitlist capture table for pre-launch marketing page.
--
-- Anyone can submit (INSERT to PUBLIC). Only authenticated staff can read
-- the list (SELECT to authenticated). Important: the client-side hook
-- (src/hooks/useJoinWaitlist.ts) deliberately does NOT call .select() after
-- .insert() — if it did, PostgREST would issue `INSERT ... RETURNING *`,
-- which forces Postgres to evaluate BOTH the INSERT WithCheck AND the
-- SELECT Using policy against the new row. Since we don't want anon to
-- read the list, that RETURNING select finds no visible row and Postgres
-- raises 42501 ("new row violates row-level security policy"). Plain
-- INSERT (no RETURNING) only evaluates the INSERT policy, so it works.
--
-- This migration is written idempotently so it can be applied to a project
-- where a prior hand-run of the earlier, broken variant already created
-- the table.

create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  company text not null,
  work_email text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists waitlist_created_at_idx on public.waitlist (created_at desc);

-- Standard Supabase table grants. RLS still governs row-level access.
grant select, insert, update, delete on public.waitlist to anon, authenticated;

alter table public.waitlist enable row level security;

-- Drop any prior variants of these policies so re-running converges state.
do $$
declare
  pol record;
begin
  for pol in
    select polname from pg_policy where polrelid = 'public.waitlist'::regclass
  loop
    execute format('drop policy if exists %I on public.waitlist', pol.polname);
  end loop;
end $$;

create policy "waitlist_insert_anyone"
  on public.waitlist
  for insert
  to public
  with check (true);

create policy "waitlist_select_authenticated"
  on public.waitlist
  for select
  to authenticated
  using (true);
