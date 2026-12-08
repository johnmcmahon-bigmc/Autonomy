-- Waitlist SELECT: relax from `authenticated` to `public`.
--
-- Why: the frontend uses Clerk for auth and does NOT attach a Supabase JWT to
-- PostgREST requests (see src/integrations/supabase/client.ts). Every request
-- — including calls from signed-in Clerk users hitting /waitlist-admin — is
-- executed as the `anon` role. The previous policy `waitlist_select_authenticated`
-- therefore filtered all rows out silently, making the admin table appear empty.
--
-- Security tradeoff: this opens SELECT to anyone with the publishable anon key
-- (which is embedded in the client bundle). The data is opt-in marketing contact
-- info (name, company, work email) for a pre-launch waitlist that per spec will
-- be deleted after launch. The admin UI is still gated by ProtectedRoute, so
-- it isn't publicly discoverable. This is the pragmatic choice given the
-- temporary nature of the table; a fuller fix would introduce a Clerk→Supabase
-- JWT bridge or a SECURITY DEFINER RPC gated on a staff-only check.
--
-- Idempotent: drops any prior SELECT policies on the table before re-creating.

do $$
declare
  pol record;
begin
  for pol in
    select polname from pg_policy
    where polrelid = 'public.waitlist'::regclass
      and polcmd = 'r'  -- SELECT
  loop
    execute format('drop policy if exists %I on public.waitlist', pol.polname);
  end loop;
end $$;

create policy "waitlist_select_public"
  on public.waitlist
  for select
  to public
  using (true);
