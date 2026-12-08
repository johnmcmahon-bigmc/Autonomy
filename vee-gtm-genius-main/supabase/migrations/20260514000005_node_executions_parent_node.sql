-- Add parent_node_id to node_executions so routine internal nodes can be
-- grouped under their parent routine node in the XFlow timeline.
-- Null for top-level nodes; set to the routine node id for internal steps.

ALTER TABLE public.node_executions
  ADD COLUMN IF NOT EXISTS parent_node_id TEXT NULL;

CREATE INDEX IF NOT EXISTS idx_node_executions_parent
  ON public.node_executions(execution_id, parent_node_id);

-- Replace the SECURITY DEFINER RPC the frontend uses to read node executions
-- so it surfaces parent_node_id in its return shape.
DROP FUNCTION IF EXISTS public.get_node_executions_for_user(UUID, UUID);

CREATE OR REPLACE FUNCTION public.get_node_executions_for_user(
  p_user_id UUID,
  p_execution_id UUID
)
RETURNS TABLE (
  node_id TEXT,
  node_type TEXT,
  status TEXT,
  input_snapshot JSONB,
  output_snapshot JSONB,
  error_message TEXT,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  parent_node_id TEXT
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
  JOIN public.star_executions se ON se.id = ne.execution_id
  JOIN public.star_definitions sd ON sd.id = se.star_id
  WHERE ne.execution_id = p_execution_id
    AND sd.organization_id IN (
      SELECT t.organization_id
      FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = p_user_id
    )
  ORDER BY ne.created_at ASC;
$$;

GRANT EXECUTE ON FUNCTION public.get_node_executions_for_user(UUID, UUID) TO anon, authenticated, service_role;
