-- Recover a single, atomic XFlow read contract.
--
-- The UI previously loaded the execution Canvas and node_executions through
-- two independent RPCs and ignored errors from both. If the node RPC was
-- missing, had the obsolete UUID Clerk-user signature, or was absent from the
-- PostgREST schema cache, the Canvas still rendered and every node silently
-- defaulted to `pending`.

ALTER TABLE public.star_executions
  ADD COLUMN IF NOT EXISTS canvas_snapshot jsonb;

ALTER TABLE public.node_executions
  ADD COLUMN IF NOT EXISTS parent_node_id text;

CREATE OR REPLACE FUNCTION public.pin_star_execution_canvas_snapshot()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.canvas_snapshot IS NULL THEN
    SELECT coalesce(sd.canvas_data, '{"nodes":[],"edges":[]}'::jsonb)
    INTO NEW.canvas_snapshot
    FROM public.star_definitions sd
    WHERE sd.id = NEW.star_id;
  END IF;
  NEW.canvas_snapshot := coalesce(NEW.canvas_snapshot, '{"nodes":[],"edges":[]}'::jsonb);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS pin_star_execution_canvas_snapshot ON public.star_executions;
CREATE TRIGGER pin_star_execution_canvas_snapshot
  BEFORE INSERT ON public.star_executions
  FOR EACH ROW
  EXECUTE FUNCTION public.pin_star_execution_canvas_snapshot();

UPDATE public.star_executions se
SET canvas_snapshot = coalesce(sd.canvas_data, '{"nodes":[],"edges":[]}'::jsonb)
FROM public.star_definitions sd
WHERE se.star_id = sd.id
  AND se.canvas_snapshot IS NULL;

-- Keep the legacy read functions correct for existing consumers.
DROP FUNCTION IF EXISTS public.get_node_executions_for_user(uuid, uuid);
DROP FUNCTION IF EXISTS public.get_node_executions_for_user(text, uuid);
CREATE FUNCTION public.get_node_executions_for_user(
  p_user_id text,
  p_execution_id uuid
)
RETURNS TABLE(
  node_id text,
  node_type text,
  status text,
  input_snapshot jsonb,
  output_snapshot jsonb,
  error_message text,
  started_at timestamptz,
  completed_at timestamptz,
  parent_node_id text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    ne.node_id,
    ne.node_type,
    ne.status::text,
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
  ORDER BY ne.id;
$$;

DROP FUNCTION IF EXISTS public.get_execution_canvas_for_user(uuid, uuid);
DROP FUNCTION IF EXISTS public.get_execution_canvas_for_user(text, uuid);
CREATE FUNCTION public.get_execution_canvas_for_user(
  p_user_id text,
  p_execution_id uuid
)
RETURNS TABLE(star_id uuid, canvas_data jsonb)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    se.star_id,
    coalesce(se.canvas_snapshot, sd.canvas_data, '{"nodes":[],"edges":[]}'::jsonb)
  FROM public.star_executions se
  JOIN public.star_definitions sd ON sd.id = se.star_id
  WHERE se.id = p_execution_id
    AND sd.organization_id IN (
      SELECT t.organization_id
      FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = p_user_id
    );
$$;

-- Atomic contract used by the XFlow UI. Either the authorised execution,
-- immutable Canvas and node states are returned together, or no payload is
-- returned. This prevents a failed node-state request being represented as a
-- legitimate all-pending timeline.
DROP FUNCTION IF EXISTS public.get_xflow_execution_for_user(text, uuid);
CREATE FUNCTION public.get_xflow_execution_for_user(
  p_user_id text,
  p_execution_id uuid
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'executionId', se.id,
    'executionStatus', se.status::text,
    'canvasData', coalesce(se.canvas_snapshot, sd.canvas_data, '{"nodes":[],"edges":[]}'::jsonb),
    'nodeExecutions', coalesce(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'node_id', ne.node_id,
            'node_type', ne.node_type,
            'status', ne.status::text,
            'input_snapshot', ne.input_snapshot,
            'output_snapshot', ne.output_snapshot,
            'error_message', ne.error_message,
            'started_at', ne.started_at,
            'completed_at', ne.completed_at,
            'parent_node_id', ne.parent_node_id
          )
          ORDER BY ne.id
        )
        FROM public.node_executions ne
        WHERE ne.execution_id = se.id
      ),
      '[]'::jsonb
    )
  )
  FROM public.star_executions se
  JOIN public.star_definitions sd ON sd.id = se.star_id
  WHERE se.id = p_execution_id
    AND sd.organization_id IN (
      SELECT t.organization_id
      FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = p_user_id
    );
$$;

REVOKE ALL ON FUNCTION public.get_node_executions_for_user(text, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_execution_canvas_for_user(text, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_xflow_execution_for_user(text, uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_node_executions_for_user(text, uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_execution_canvas_for_user(text, uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_xflow_execution_for_user(text, uuid) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
