-- Migration: Fix get_node_executions_for_user user_id type mismatch
--
-- Background:
--   team_members.user_id stores Clerk user IDs as TEXT (e.g. "user_2abc...").
--   The RPC was created with p_user_id UUID, so calls from useXFlow.ts (which
--   passes user.id from Clerk's useUser()) fail the implicit cast — PostgREST
--   surfaces this as zero rows. The XFlow timeline then renders every node
--   with status 'pending' (default empty grey circle) regardless of the real
--   per-node state, so users can't see which node a run is stuck on.
--
--   All other user-scoped RPCs in this codebase (get_star_definitions_for_org,
--   the workspace_rpcs_security_definer functions, etc.) already use TEXT for
--   the Clerk-id parameter. This brings get_node_executions_for_user in line.

DROP FUNCTION IF EXISTS public.get_node_executions_for_user(UUID, UUID);

CREATE OR REPLACE FUNCTION public.get_node_executions_for_user(
  p_user_id      TEXT,
  p_execution_id UUID
)
RETURNS TABLE (
  node_id         TEXT,
  node_type       TEXT,
  status          TEXT,
  input_snapshot  JSONB,
  output_snapshot JSONB,
  error_message   TEXT,
  started_at      TIMESTAMPTZ,
  completed_at    TIMESTAMPTZ,
  parent_node_id  TEXT
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    ne.node_id,
    ne.node_type,
    ne.status,
    ne.input_snapshot,
    ne.output_snapshot,
    ne.error_message,
    ne.started_at,
    ne.completed_at,
    ne.parent_node_id
  FROM public.node_executions ne
  JOIN public.star_executions   se ON se.id = ne.execution_id
  JOIN public.star_definitions  sd ON sd.id = se.star_id
  WHERE ne.execution_id = p_execution_id
    AND sd.organization_id IN (
      SELECT t.organization_id
      FROM public.teams        t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = p_user_id
    )
  ORDER BY ne.created_at ASC;
$$;

GRANT EXECUTE ON FUNCTION public.get_node_executions_for_user(TEXT, UUID)
  TO anon, authenticated, service_role;
