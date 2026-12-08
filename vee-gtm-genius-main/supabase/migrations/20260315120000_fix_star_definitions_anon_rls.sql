-- Fix: star_definitions direct UPDATE/DELETE/INSERT silently fails for anon role
--
-- The Supabase client uses the anon key (role = anon) because auth is handled
-- by Clerk, not Supabase Auth. The existing policies are all TO authenticated,
-- so they don't apply to anon connections. withRLSContext sets
-- app.current_user_id via set_config, but the role remains anon.
--
-- This migration adds matching anon-role policies so that direct table
-- operations (update, delete, insert) work correctly after withRLSContext
-- has been called, just like the authenticated policies do.

-- ── star_definitions ─────────────────────────────────────────────────────────

CREATE POLICY "Anon users can insert star_definitions in their org"
  ON public.star_definitions FOR INSERT TO anon
  WITH CHECK (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY "Anon users can update star_definitions in their org"
  ON public.star_definitions FOR UPDATE TO anon
  USING (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY "Anon users can delete star_definitions in their org"
  ON public.star_definitions FOR DELETE TO anon
  USING (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- ── star_executions ───────────────────────────────────────────────────────────

CREATE POLICY "Anon users can insert star_executions for their org"
  ON public.star_executions FOR INSERT TO anon
  WITH CHECK (
    star_id IN (
      SELECT sd.id FROM public.star_definitions sd
      WHERE sd.organization_id IN (
        SELECT t.organization_id FROM public.teams t
        JOIN public.team_members tm ON tm.team_id = t.id
        WHERE tm.user_id = public.get_current_clerk_user_id()
      )
    )
  );

CREATE POLICY "Anon users can update star_executions for their org"
  ON public.star_executions FOR UPDATE TO anon
  USING (
    star_id IN (
      SELECT sd.id FROM public.star_definitions sd
      WHERE sd.organization_id IN (
        SELECT t.organization_id FROM public.teams t
        JOIN public.team_members tm ON tm.team_id = t.id
        WHERE tm.user_id = public.get_current_clerk_user_id()
      )
    )
  );
