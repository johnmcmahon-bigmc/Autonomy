-- ============================================================================
-- Allow the anon (Clerk-JWT) role to SELECT star_definitions in its own org.
-- ============================================================================
-- The client connects as `anon`; star_definitions only had a SELECT policy for
-- the `authenticated` role (20260308211722) plus anon insert/update/delete
-- (20260315120000) — but no anon SELECT. That means a direct anon read (or an
-- embedded PostgREST join, e.g. service_area_procedures → star_definitions in
-- Procedure Studio) returns NULL, which crashed the Procedures screen after a
-- procedure was created. This adds the missing org-scoped anon SELECT policy,
-- mirroring the existing anon insert/update/delete policies.
-- ============================================================================

DROP POLICY IF EXISTS "Anon users can view star_definitions in their org" ON public.star_definitions;
CREATE POLICY "Anon users can view star_definitions in their org"
  ON public.star_definitions FOR SELECT TO anon
  USING (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );
