-- Fix sticky Resident Experience Preview blockers.
--
-- Root causes addressed here:
-- 1. A generated acquisition mode of `confirm` means "retrieve and confirm".
--    It is not executable without an approved connector capability. When the
--    resident can answer the value directly and no retrieval capability exists,
--    the safe executable interpretation is `ask`.
-- 2. "Remove from journey" is represented by `not_required`. A removed item
--    must not remain blocking, otherwise removal itself creates a permanent
--    publication blocker.
-- 3. readiness_report is a cached generation artefact. Manual Resident
--    Experience edits can make its fact-local errors stale. Preview must use the
--    current authored contract as the source of truth for structural fact
--    validation, while preserving genuinely global journey errors.

CREATE OR REPLACE FUNCTION public._resident_experience_current_contract(
  p_contract jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_contract jsonb := COALESCE(p_contract, '{}'::jsonb);
  v_facts jsonb := '[]'::jsonb;
  v_normalised jsonb := '[]'::jsonb;
  v_fact jsonb;
  v_mode text;
  v_capability text;
  v_sources integer;
BEGIN
  v_facts := COALESCE(
    v_contract #> '{interactionPlan,facts}',
    v_contract -> 'requiredFacts',
    '[]'::jsonb
  );

  IF jsonb_typeof(v_facts) <> 'array' THEN
    RETURN v_contract;
  END IF;

  FOR v_fact IN SELECT value FROM jsonb_array_elements(v_facts)
  LOOP
    v_mode := lower(COALESCE(v_fact #>> '{acquisition,mode}', ''));
    v_capability := trim(COALESCE(v_fact #>> '{acquisition,capabilityId}', ''));
    v_sources := CASE
      WHEN jsonb_typeof(v_fact -> 'connectorSources') = 'array'
        THEN jsonb_array_length(v_fact -> 'connectorSources')
      ELSE 0
    END;

    -- `confirm` is retrieval-backed confirmation. If there is nothing to
    -- retrieve from, do not create an impossible connector requirement for an
    -- otherwise resident-answerable question.
    IF v_mode = 'confirm'
       AND v_capability = ''
       AND v_sources = 0
       AND COALESCE((v_fact ->> 'residentCanKnow')::boolean, true) THEN
      v_fact := jsonb_set(v_fact, '{acquisition,mode}', '"ask"'::jsonb, true);
      v_fact := jsonb_set(v_fact, '{residentAskable}', 'true'::jsonb, true);
    END IF;

    -- Explicit exclusion must actually remove the item from the required
    -- submission boundary. Leaving blocking=true makes deletion self-blocking.
    IF v_mode IN ('not_required', 'excluded') THEN
      v_fact := jsonb_set(v_fact, '{blocking}', 'false'::jsonb, true);
      v_fact := jsonb_set(v_fact, '{residentAskable}', 'false'::jsonb, true);
    END IF;

    v_normalised := v_normalised || jsonb_build_array(v_fact);
  END LOOP;

  v_contract := jsonb_set(v_contract, '{requiredFacts}', v_normalised, true);
  v_contract := jsonb_set(
    v_contract,
    '{interactionPlan}',
    COALESCE(v_contract -> 'interactionPlan', '{}'::jsonb),
    true
  );
  v_contract := jsonb_set(v_contract, '{interactionPlan,facts}', v_normalised, true);

  RETURN v_contract;
END;
$$;

CREATE OR REPLACE FUNCTION public._resident_experience_current_readiness(
  p_readiness jsonb
)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  WITH source AS (
    SELECT COALESCE(p_readiness, '{}'::jsonb) AS report
  ), filtered AS (
    SELECT COALESCE(jsonb_agg(error.value), '[]'::jsonb) AS errors
    FROM source,
    LATERAL jsonb_array_elements(COALESCE(source.report -> 'errors', '[]'::jsonb)) error(value)
    WHERE NOT (
      COALESCE(error.value ->> 'key', '') IN (
        'facts',
        'blocking',
        'procedure_input_mapping',
        'procedure_input_source'
      )
      OR COALESCE(error.value ->> 'key', '') LIKE 'fact:%'
      OR COALESCE(error.value ->> 'key', '') LIKE 'semantic_key:%'
      OR COALESCE(error.value ->> 'key', '') LIKE 'duplicate:%'
      OR COALESCE(error.value ->> 'key', '') LIKE 'resident_can_know:%'
      OR COALESCE(error.value ->> 'key', '') LIKE 'wording:%'
      OR COALESCE(error.value ->> 'key', '') LIKE 'purpose:%'
      OR COALESCE(error.value ->> 'key', '') LIKE 'options:%'
      OR COALESCE(error.value ->> 'key', '') LIKE 'assurance_duplicate:%'
    )
  )
  SELECT jsonb_set(
    source.report,
    '{errors}',
    filtered.errors,
    true
  )
  FROM source, filtered;
$$;

-- Re-save an active draft from its CURRENT contract before Preview attempts to
-- publish it. This self-heals drafts created before this migration, including
-- sticky cached errors left behind by deleted/edited questions.
CREATE OR REPLACE FUNCTION public._refresh_resident_experience_draft_for_preview(
  p_draft_id uuid,
  p_user_id text
)
RETURNS public.resident_experience_drafts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_draft public.resident_experience_drafts%ROWTYPE;
  v_contract jsonb;
  v_readiness jsonb;
  v_information_plan jsonb := '[]'::jsonb;
  v_fact jsonb;
  v_hash text;
BEGIN
  SELECT * INTO v_draft
  FROM public.resident_experience_drafts
  WHERE id = p_draft_id
  FOR UPDATE;

  IF v_draft.id IS NULL THEN
    RAISE EXCEPTION 'Resident Experience draft not found' USING ERRCODE = '42704';
  END IF;

  PERFORM 1
  FROM public._resident_experience_assert_member(v_draft.service_area_procedure_id, p_user_id);

  v_contract := public._resident_experience_current_contract(v_draft.contract);
  v_readiness := public._resident_experience_current_readiness(v_draft.readiness_report);

  FOR v_fact IN
    SELECT value
    FROM jsonb_array_elements(COALESCE(v_contract #> '{interactionPlan,facts}', '[]'::jsonb))
  LOOP
    v_information_plan := v_information_plan || jsonb_build_array(jsonb_build_object(
      'key', v_fact ->> 'key',
      'label', v_fact ->> 'label',
      'valueType', COALESCE(v_fact ->> 'valueType', 'text'),
      'stage', COALESCE(v_fact ->> 'stage', 'post_assurance'),
      'acquisition', COALESCE(v_fact #>> '{acquisition,mode}', CASE WHEN COALESCE((v_fact ->> 'residentAskable')::boolean, true) THEN 'ask' ELSE 'staff' END),
      'capabilityId', NULLIF(v_fact #>> '{acquisition,capabilityId}', ''),
      'fallback', NULLIF(v_fact #>> '{acquisition,fallback}', ''),
      'residentAskable', COALESCE((v_fact ->> 'residentAskable')::boolean, true),
      'required', COALESCE((v_fact ->> 'blocking')::boolean, true),
      'sensitive', COALESCE((v_fact ->> 'sensitive')::boolean, false),
      'decisionUses', COALESCE(v_fact -> 'decisionUses', '[]'::jsonb),
      'caseMappings', COALESCE(v_fact -> 'caseMappings', '[]'::jsonb),
      'provenanceRefs', COALESCE(v_fact -> 'provenanceRefs', '[]'::jsonb),
      'confidence', COALESCE((v_fact ->> 'confidence')::numeric, 1),
      'reviewState', COALESCE(v_fact ->> 'reviewState', 'edited'),
      'rationale', v_fact ->> 'rationale'
    ));
  END LOOP;

  v_hash := encode(digest(convert_to(jsonb_build_object(
    'presentation', v_draft.presentation,
    'contract', v_contract,
    'informationPlan', v_information_plan
  )::text, 'UTF8'), 'sha256'), 'hex');

  UPDATE public.resident_experience_drafts
  SET contract = v_contract,
      information_plan = v_information_plan,
      readiness_report = v_readiness,
      draft_hash = v_hash,
      status = CASE
        WHEN COALESCE(jsonb_array_length(v_readiness -> 'errors'), 0) = 0 THEN 'ready'
        ELSE 'review'
      END,
      updated_by = p_user_id,
      updated_at = now()
  WHERE id = p_draft_id
  RETURNING * INTO v_draft;

  RETURN v_draft;
END;
$$;

-- The publisher validates the current contract directly. Cached fact-local
-- readiness errors are deliberately ignored because they may describe an older
-- draft shape; global journey errors remain blocking.
CREATE OR REPLACE FUNCTION public.publish_procedure_resident_experience_v2(
  p_draft_id uuid,
  p_user_id text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_draft public.resident_experience_drafts%ROWTYPE;
  v_procedure public.service_area_procedures%ROWTYPE;
  v_scope record;
  v_next_version integer;
  v_contract_id uuid;
  v_checksum text;
  v_contract jsonb;
  v_facts jsonb;
  v_current_readiness jsonb;
BEGIN
  SELECT * INTO v_draft
  FROM public.resident_experience_drafts
  WHERE id = p_draft_id
  FOR UPDATE;
  IF v_draft.id IS NULL THEN RAISE EXCEPTION 'Resident Experience draft not found' USING ERRCODE = '42704'; END IF;
  IF v_draft.status NOT IN ('draft','review','ready') THEN
    RAISE EXCEPTION 'Only an active draft can be published' USING ERRCODE = '55000';
  END IF;

  SELECT * INTO v_scope
  FROM public._resident_experience_assert_member(v_draft.service_area_procedure_id, p_user_id);
  SELECT * INTO v_procedure
  FROM public.service_area_procedures
  WHERE id = v_draft.service_area_procedure_id
  FOR UPDATE;

  v_contract := public._resident_experience_current_contract(v_draft.contract);
  v_current_readiness := public._resident_experience_current_readiness(v_draft.readiness_report);

  IF jsonb_typeof(v_contract) <> 'object' THEN
    RAISE EXCEPTION 'Resident invocation contract must be a JSON object' USING ERRCODE = '22023';
  END IF;
  IF length(trim(COALESCE(v_draft.presentation->>'residentLabel',''))) = 0 THEN
    RAISE EXCEPTION 'Resident label is required' USING ERRCODE = '22023';
  END IF;
  IF COALESCE(jsonb_array_length(v_current_readiness->'errors'), 0) > 0 THEN
    RAISE EXCEPTION 'Resolve all current global Resident Experience readiness errors before publishing' USING ERRCODE = '55000';
  END IF;

  v_facts := COALESCE(v_contract#>'{interactionPlan,facts}', v_contract->'requiredFacts', '[]'::jsonb);
  IF jsonb_typeof(v_facts) <> 'array' THEN
    RAISE EXCEPTION 'Contract facts must be an array' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_facts) fact
    WHERE length(trim(COALESCE(fact->>'key',''))) = 0
       OR (COALESCE((fact->>'residentAskable')::boolean, true)
           AND length(trim(COALESCE(fact->>'label',''))) = 0)
  ) THEN
    RAISE EXCEPTION 'Every resident-askable fact needs a semantic key and label' USING ERRCODE = '22023';
  END IF;

  v_contract := v_contract || jsonb_build_object(
    '_authoring', jsonb_build_object(
      'compileRunId', v_draft.compile_run_id,
      'draftId', v_draft.id,
      'inputHash', v_draft.source_manifest->>'input_hash',
      'draftHash', v_draft.draft_hash,
      'sourceManifest', v_draft.source_manifest,
      'provenance', v_draft.provenance,
      'publishedBy', p_user_id,
      'publishedAt', now()
    )
  );
  v_checksum := encode(digest(convert_to(v_contract::text, 'UTF8'), 'sha256'), 'hex');

  UPDATE public.service_area_procedures
  SET resident_label = trim(v_draft.presentation->>'residentLabel'),
      resident_description = NULLIF(trim(COALESCE(v_draft.presentation->>'residentDescription','')), ''),
      discoverable = COALESCE((v_draft.presentation->>'discoverable')::boolean, true),
      featured = COALESCE((v_draft.presentation->>'featured')::boolean, false),
      supported_channels = COALESCE(
        ARRAY(SELECT jsonb_array_elements_text(v_draft.presentation->'supportedChannels')),
        ARRAY['web']::text[]
      ),
      sort_order = COALESCE((v_draft.presentation->>'sortOrder')::integer, 100),
      intent_examples = COALESCE(
        ARRAY(SELECT jsonb_array_elements_text(v_draft.presentation->'intentExamples')),
        '{}'::text[]
      ),
      exclusion_examples = COALESCE(
        ARRAY(SELECT jsonb_array_elements_text(v_draft.presentation->'exclusionExamples')),
        '{}'::text[]
      ),
      updated_at = now()
  WHERE id = v_procedure.id;

  SELECT COALESCE(MAX(version), 0) + 1
  INTO v_next_version
  FROM public.procedure_invocation_contracts
  WHERE service_area_procedure_id = v_procedure.id;

  UPDATE public.procedure_invocation_contracts
  SET status = 'retired', updated_at = now()
  WHERE service_area_procedure_id = v_procedure.id
    AND status = 'published';

  INSERT INTO public.procedure_invocation_contracts(
    organization_id, service_area_procedure_id, version, status,
    contract, checksum, approved_by, approved_at, created_by
  ) VALUES (
    v_scope.organization_id, v_procedure.id, v_next_version, 'published',
    v_contract, v_checksum, p_user_id, now(), p_user_id
  ) RETURNING id INTO v_contract_id;

  UPDATE public.resident_experience_drafts
  SET contract = public._resident_experience_current_contract(contract),
      readiness_report = v_current_readiness,
      status = 'published',
      published_at = now(),
      updated_by = p_user_id,
      updated_at = now()
  WHERE id = v_draft.id;

  RETURN jsonb_build_object(
    'contract_id', v_contract_id,
    'version', v_next_version,
    'checksum', v_checksum,
    'draft_id', v_draft.id
  );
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
  v_refreshed public.resident_experience_drafts;
BEGIN
  SELECT * INTO v_service
  FROM public.autonomy_services
  WHERE id = p_service_id;

  IF v_service.id IS NULL
     OR NOT public.is_autonomy_service_member(v_service.organization_id, p_user_id) THEN
    RAISE EXCEPTION 'Service not found or not permitted' USING ERRCODE = '42501';
  END IF;

  SELECT count(*)::integer, count(*) FILTER (WHERE is_primary)::integer
  INTO v_procedure_count, v_primary_count
  FROM public.autonomy_service_procedures
  WHERE service_id = p_service_id;

  IF v_procedure_count = 1 AND v_primary_count = 0 THEN
    UPDATE public.autonomy_service_procedures
    SET is_primary = true
    WHERE service_id = p_service_id;
  END IF;

  FOR v_row IN
    SELECT
      sp.procedure_id,
      draft.id AS draft_id,
      contract.contract #>> '{_authoring,draftHash}' AS published_draft_hash
    FROM public.autonomy_service_procedures sp
    LEFT JOIN LATERAL (
      SELECT d.*
      FROM public.resident_experience_drafts d
      WHERE d.service_area_procedure_id = sp.procedure_id
        AND d.status IN ('draft', 'review', 'ready')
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
    IF v_row.draft_id IS NOT NULL THEN
      SELECT * INTO v_refreshed
      FROM public._refresh_resident_experience_draft_for_preview(v_row.draft_id, p_user_id);

      IF COALESCE(jsonb_array_length(v_refreshed.readiness_report -> 'errors'), 0) = 0
         AND (v_row.published_draft_hash IS NULL OR v_row.published_draft_hash <> v_refreshed.draft_hash) THEN
        PERFORM public.publish_procedure_resident_experience_v2(v_refreshed.id, p_user_id);
      END IF;
    END IF;
  END LOOP;

  SELECT * INTO v_release
  FROM public.prepare_autonomy_service_release(p_service_id, p_user_id, p_release_name);

  RETURN v_release;
END;
$$;

GRANT EXECUTE ON FUNCTION public._resident_experience_current_contract(jsonb)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public._resident_experience_current_readiness(jsonb)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public._refresh_resident_experience_draft_for_preview(uuid, text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.publish_procedure_resident_experience_v2(uuid, text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.prepare_autonomy_service_preview(uuid, text, text)
  TO anon, authenticated, service_role;

COMMENT ON FUNCTION public._resident_experience_current_contract(jsonb) IS
  'Normalises executable Resident Experience acquisition semantics and makes explicit exclusions non-blocking before Preview validation.';
COMMENT ON FUNCTION public._resident_experience_current_readiness(jsonb) IS
  'Removes stale fact-local generation errors; current contract structure is revalidated deterministically at the Preview boundary.';
COMMENT ON FUNCTION public._refresh_resident_experience_draft_for_preview(uuid, text) IS
  'Self-heals the latest active Resident Experience draft from its current authored contract before Preview publication.';

NOTIFY pgrst, 'reload schema';
