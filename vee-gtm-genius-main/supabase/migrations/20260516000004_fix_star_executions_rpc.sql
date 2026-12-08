-- Hard-rebuild get_star_executions_for_user.
--
-- The previous migration (20260516000003) attempted to refresh this RPC by
-- DROP FUNCTION IF EXISTS on a single signature, then CREATE OR REPLACE.
-- If a stale overload with a slightly different parameter signature was
-- still on the remote (e.g. plain `text` for what should be a uuid, or
-- different default-handling), PostgREST cannot resolve which function
-- to call when the client passes only `p_user_id` and silently returns
-- no rows — which is exactly what XFlow is showing (0 Total Runs even
-- after live agent runs that ARE creating star_executions rows and
-- debiting credits).
--
-- Drop EVERY overload by introspecting pg_proc, then recreate a single
-- canonical version. LANGUAGE sql so the planner can inline it.

DO $$
DECLARE
  fn regprocedure;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'get_star_executions_for_user'
  LOOP
    EXECUTE 'DROP FUNCTION ' || fn::text || ' CASCADE';
  END LOOP;
END $$;

CREATE FUNCTION public.get_star_executions_for_user(
  p_user_id TEXT,
  p_star_id UUID DEFAULT NULL
)
RETURNS TABLE (
  id                  UUID,
  star_id             UUID,
  star_name           TEXT,
  star_direction      TEXT,
  status              TEXT,
  trigger_type        TEXT,
  trigger_payload     JSONB,
  outputs             JSONB,
  total_cost_usd      NUMERIC,
  credits_used        INTEGER,
  approval_decision   TEXT,
  approved_by         TEXT,
  rejection_reason    TEXT,
  awaiting_async_node TEXT,
  started_at          TIMESTAMPTZ,
  completed_at        TIMESTAMPTZ,
  created_at          TIMESTAMPTZ
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT
    se.id,
    se.star_id,
    sd.name::TEXT                            AS star_name,
    sd.direction::TEXT                       AS star_direction,
    se.status::TEXT                          AS status,
    se.trigger_type::TEXT                    AS trigger_type,
    se.trigger_payload::JSONB                AS trigger_payload,
    se.outputs::JSONB                        AS outputs,
    se.total_cost_usd::NUMERIC               AS total_cost_usd,
    COALESCE(se.credits_used, 0)::INTEGER    AS credits_used,
    se.approval_decision::TEXT               AS approval_decision,
    se.approved_by::TEXT                     AS approved_by,
    se.rejection_reason::TEXT                AS rejection_reason,
    se.awaiting_async_node::TEXT             AS awaiting_async_node,
    se.started_at,
    se.completed_at,
    se.created_at
  FROM public.star_executions se
  JOIN public.star_definitions sd ON sd.id = se.star_id
  WHERE sd.organization_id IN (
    SELECT t.organization_id
      FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
     WHERE tm.user_id = p_user_id
  )
    AND (p_star_id IS NULL OR se.star_id = p_star_id)
  ORDER BY se.created_at DESC;
$$;

GRANT EXECUTE ON FUNCTION public.get_star_executions_for_user(TEXT, UUID)
  TO authenticated, anon, service_role;

NOTIFY pgrst, 'reload schema';
