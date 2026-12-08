-- Provide a stable, organisation-scoped query for the service-level XFlow UI.
--
-- The frontend previously queried star_executions directly and embedded both
-- star_definitions and service_cases through PostgREST. That is fragile across
-- schema-cache refreshes, relationship inference and the Clerk/anon RLS model.
-- This RPC performs the joins server-side and explicitly checks the requesting
-- user's organisation membership.

CREATE OR REPLACE FUNCTION public.list_service_area_executions_for_user(
  p_user_id text,
  p_service_area_id uuid,
  p_limit integer DEFAULT 100
)
RETURNS TABLE(
  id uuid,
  status text,
  procedure_version text,
  primary_case_id uuid,
  created_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  star_name text,
  case_reference text,
  case_title text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    se.id,
    se.status::text,
    se.procedure_version,
    se.primary_case_id,
    se.created_at,
    se.started_at,
    se.completed_at,
    sd.name AS star_name,
    sc.reference AS case_reference,
    sc.title AS case_title
  FROM public.star_executions se
  JOIN public.star_definitions sd ON sd.id = se.star_id
  LEFT JOIN public.service_cases sc ON sc.id = se.primary_case_id
  WHERE se.service_area_id = p_service_area_id
    AND sd.organization_id IN (
      SELECT t.organization_id
      FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = p_user_id
    )
    AND EXISTS (
      SELECT 1
      FROM public.service_areas sa
      WHERE sa.id = p_service_area_id
        AND sa.organization_id = sd.organization_id
    )
  ORDER BY se.created_at DESC
  LIMIT greatest(1, least(coalesce(p_limit, 100), 500));
$$;

REVOKE ALL ON FUNCTION public.list_service_area_executions_for_user(text,uuid,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_service_area_executions_for_user(text,uuid,integer) TO anon, authenticated, service_role;
