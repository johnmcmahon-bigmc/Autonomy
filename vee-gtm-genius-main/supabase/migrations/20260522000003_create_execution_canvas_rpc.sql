-- Migration: Backfill get_execution_canvas_for_user RPC
--
-- Background:
--   This function was created via direct SQL applied to the production DB
--   (commit 9a9a78d8, March 28) but was never checked in as a migration. The
--   frontend at src/hooks/useXFlow.ts calls it on every execution view, so
--   any environment hydrated from migration files (dev resets, fresh staging,
--   CI test DBs) is missing the function — the call returns null, the hook
--   falls back to its degraded path, and the XFlow timeline loses canvas
--   ordering / friendly node labels.
--
--   This migration backfills the function with the signature the frontend
--   expects: returns (star_id, canvas_data) keyed by execution_id, gated by
--   organization membership via the team_members join. Parameter type for
--   p_user_id is TEXT to match Clerk user ids (consistent with
--   get_current_clerk_user_id() RETURNS TEXT and the sibling RPC
--   get_node_executions_for_user).
--
-- Safe to re-run: DROPs any prior signature (UUID or TEXT) before recreating.

DROP FUNCTION IF EXISTS public.get_execution_canvas_for_user(UUID, UUID);
DROP FUNCTION IF EXISTS public.get_execution_canvas_for_user(TEXT, UUID);

CREATE OR REPLACE FUNCTION public.get_execution_canvas_for_user(
  p_user_id      TEXT,
  p_execution_id UUID
)
RETURNS TABLE (
  star_id     UUID,
  canvas_data JSONB
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    sd.id          AS star_id,
    sd.canvas_data
  FROM public.star_executions  se
  JOIN public.star_definitions sd ON sd.id = se.star_id
  WHERE se.id = p_execution_id
    AND sd.organization_id IN (
      SELECT t.organization_id
      FROM public.teams        t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = p_user_id
    );
$$;

GRANT EXECUTE ON FUNCTION public.get_execution_canvas_for_user(TEXT, UUID)
  TO anon, authenticated, service_role;
