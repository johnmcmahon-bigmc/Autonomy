-- Fix: routine_library + routine_versions cannot be written from the client.
--
-- The original 20260414000001_routine_library.sql migration created RLS
-- policies targeting the `authenticated` role with `auth.uid()` checks. This
-- app uses the `anon` Supabase role with Clerk JWTs (Supabase Auth is not
-- engaged), so those policies never apply — every INSERT from the Publish
-- Routine to Library dialog fails silently with a "row-level security
-- violation" error and the user sees a "Publish failed" toast.
--
-- Mirror the pattern used by star_definitions (20260315120000): add anon-tier
-- policies that resolve the current Clerk user via get_current_clerk_user_id().

-- ── routine_library ─────────────────────────────────────────────────────────

CREATE POLICY routine_library_anon_select ON public.routine_library
  FOR SELECT TO anon
  USING (
    (visibility = 'public')
    OR
    (
      visibility IN ('team', 'private')
      AND organization_id IN (
        SELECT t.organization_id
        FROM public.team_members tm
        JOIN public.teams t ON t.id = tm.team_id
        WHERE tm.user_id = public.get_current_clerk_user_id()
      )
      AND (visibility = 'team' OR created_by = public.get_current_clerk_user_id())
    )
  );

CREATE POLICY routine_library_anon_insert ON public.routine_library
  FOR INSERT TO anon
  WITH CHECK (
    created_by = public.get_current_clerk_user_id()
    AND organization_id IN (
      SELECT t.organization_id
      FROM public.team_members tm
      JOIN public.teams t ON t.id = tm.team_id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY routine_library_anon_update ON public.routine_library
  FOR UPDATE TO anon
  USING (created_by = public.get_current_clerk_user_id())
  WITH CHECK (created_by = public.get_current_clerk_user_id());

CREATE POLICY routine_library_anon_delete ON public.routine_library
  FOR DELETE TO anon
  USING (created_by = public.get_current_clerk_user_id());

-- ── routine_versions ────────────────────────────────────────────────────────

CREATE POLICY routine_versions_anon_select ON public.routine_versions
  FOR SELECT TO anon
  USING (routine_id IN (SELECT id FROM public.routine_library));

CREATE POLICY routine_versions_anon_insert ON public.routine_versions
  FOR INSERT TO anon
  WITH CHECK (
    routine_id IN (
      SELECT id FROM public.routine_library
      WHERE created_by = public.get_current_clerk_user_id()
    )
  );
