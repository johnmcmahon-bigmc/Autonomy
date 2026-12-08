-- Preview publication should be blocked only by current deterministic authoring
-- failures. Remove legacy release gates that are not part of Service Authoring
-- v2, automatically publish a valid active Resident Experience draft, and make
-- the sole linked Procedure primary when there is no real choice to make.

DO $rename$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'build_autonomy_service_release_snapshot_v2_core'
  ) THEN
    EXECUTE 'ALTER FUNCTION public.build_autonomy_service_release_snapshot(uuid, text) RENAME TO build_autonomy_service_release_snapshot_v2_core';
  END IF;
END
$rename$;

CREATE OR REPLACE FUNCTION public.build_autonomy_service_release_snapshot(
  p_service_id uuid,
  p_user_id text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_snapshot jsonb;
  v_blockers jsonb := '[]'::jsonb;
BEGIN
  v_snapshot := public.build_autonomy_service_release_snapshot_v2_core(p_service_id, p_user_id);

  -- These are legacy / stale gates, not current Preview readiness failures:
  --
  -- access_policies
  --   Runtime access policy publication is a live-runtime concern. Preview
  --   already validates the actual access ordering, connector and write
  --   capability requirements it needs to compile safely.
  --
  -- service_design_readiness
  --   This is the blocking array captured when the Service Design generation
  --   completed. It can be stale after the author resolves downstream inputs.
  --   Current deterministic checks and unresolved Service decisions remain.
  SELECT COALESCE(jsonb_agg(item.value), '[]'::jsonb)
  INTO v_blockers
  FROM jsonb_array_elements(
    COALESCE(v_snapshot #> '{validationReport,blockers}', '[]'::jsonb)
  ) AS item(value)
  WHERE COALESCE(item.value ->> 'key', '') NOT IN (
    'access_policies',
    'service_design_readiness'
  );

  v_snapshot := jsonb_set(
    v_snapshot,
    '{validationReport,blockers}',
    v_blockers,
    true
  );
  v_snapshot := jsonb_set(
    v_snapshot,
    '{validationReport,ready}',
    CASE WHEN jsonb_array_length(v_blockers) = 0 THEN 'true'::jsonb ELSE 'false'::jsonb END,
    true
  );

  RETURN v_snapshot;
END;
$$;

CREATE OR REPLACE FUNCTION public.prepare_autonomy_service_preview(
  p_service_id uuid,
  p_user_id text,
  p_release_name text DEFAULT NULL
)
RETURNS public.autonomy_service_releases
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_service public.autonomy_services;
  v_row record;
  v_release public.autonomy_service_releases;
  v_procedure_count integer := 0;
  v_primary_count integer := 0;
BEGIN
  SELECT * INTO v_service
  FROM public.autonomy_services
  WHERE id = p_service_id;

  IF v_service.id IS NULL
     OR NOT public.is_autonomy_service_member(v_service.organization_id, p_user_id) THEN
    RAISE EXCEPTION 'Service not found or not permitted' USING ERRCODE = '42501';
  END IF;

  -- A Service with exactly one Procedure has no meaningful primary-selection
  -- decision. Make that Procedure the submission boundary automatically.
  SELECT count(*)::integer, count(*) FILTER (WHERE is_primary)::integer
  INTO v_procedure_count, v_primary_count
  FROM public.autonomy_service_procedures
  WHERE service_id = p_service_id;

  IF v_procedure_count = 1 AND v_primary_count = 0 THEN
    UPDATE public.autonomy_service_procedures
    SET is_primary = true
    WHERE service_id = p_service_id;
  END IF;

  -- Preview is the publication boundary for Resident Experience authoring. If
  -- the latest active draft has no deterministic readiness errors, publish it
  -- into the immutable Procedure invocation contract automatically. The
  -- publisher performs the final contract/label/fact validation itself.
  FOR v_row IN
    SELECT
      sp.procedure_id,
      draft.id AS draft_id,
      draft.draft_hash,
      contract.contract #>> '{_authoring,draftHash}' AS published_draft_hash
    FROM public.autonomy_service_procedures sp
    LEFT JOIN LATERAL (
      SELECT d.*
      FROM public.resident_experience_drafts d
      WHERE d.service_area_procedure_id = sp.procedure_id
        AND d.status IN ('draft', 'review', 'ready')
        AND COALESCE(jsonb_array_length(d.readiness_report -> 'errors'), 0) = 0
      ORDER BY d.updated_at DESC, d.created_at DESC
      LIMIT 1
    ) draft ON true
    LEFT JOIN LATERAL (
      SELECT c.*
      FROM public.procedure_invocation_contracts c
      WHERE c.service_area_procedure_id = sp.procedure_id
        AND c.status = 'published'
      ORDER BY c.version DESC
      LIMIT 1
    ) contract ON true
    WHERE sp.service_id = p_service_id
  LOOP
    IF v_row.draft_id IS NOT NULL
       AND (v_row.published_draft_hash IS NULL OR v_row.published_draft_hash <> v_row.draft_hash) THEN
      PERFORM public.publish_procedure_resident_experience_v2(v_row.draft_id, p_user_id);
    END IF;
  END LOOP;

  SELECT * INTO v_release
  FROM public.prepare_autonomy_service_release(p_service_id, p_user_id, p_release_name);

  RETURN v_release;
END;
$$;

GRANT EXECUTE ON FUNCTION public.build_autonomy_service_release_snapshot(uuid, text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.prepare_autonomy_service_preview(uuid, text, text)
  TO anon, authenticated, service_role;

COMMENT ON FUNCTION public.build_autonomy_service_release_snapshot(uuid, text) IS
  'Preview release snapshot with current deterministic Service Authoring v2 readiness only; excludes legacy runtime-access publication and stale generation-time blockers.';
COMMENT ON FUNCTION public.prepare_autonomy_service_preview(uuid, text, text) IS
  'Prepares Preview by resolving an unambiguous sole primary Procedure and publishing the latest valid active Resident Experience draft before compiling release readiness.';

NOTIFY pgrst, 'reload schema';
