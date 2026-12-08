-- Service Authoring v2 / Slice D
-- Replace legacy hard-coded release blockers with deterministic Service
-- Authoring readiness and introduce a non-live immutable Preview release.

-- Preview is an immutable release state distinct from a live/published Service.
ALTER TABLE public.autonomy_service_releases
  DROP CONSTRAINT IF EXISTS autonomy_service_releases_status_check;
ALTER TABLE public.autonomy_service_releases
  ADD CONSTRAINT autonomy_service_releases_status_check
  CHECK (status IN ('review','ready','preview','published','superseded','withdrawn'));

-- Preserve the existing full release snapshot builder as the v1 base. The v2
-- wrapper deliberately reuses its immutable manifest and removes only legacy
-- authoring gates that the Service Authoring v2 PRD explicitly retires.
ALTER FUNCTION public.build_autonomy_service_release_snapshot(uuid, text)
  RENAME TO build_autonomy_service_release_snapshot_v1;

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
  v_base jsonb;
  v_manifest jsonb;
  v_blockers jsonb := '[]'::jsonb;
  v_warnings jsonb := '[]'::jsonb;
  v_service public.autonomy_services;
  v_generation public.autonomy_service_generation_runs%ROWTYPE;
  v_readable_source_count integer := 0;
  v_procedure_count integer := 0;
  v_primary_count integer := 0;
  v_proc record;
  v_contract jsonb;
  v_facts jsonb;
  v_fact jsonb;
  v_tool jsonb;
  v_key text;
  v_mode text;
  v_condition_ref text;
  v_connector text;
  v_tool_key text;
  v_duplicate_count integer;
  v_hash text;
BEGIN
  SELECT * INTO v_service
  FROM public.autonomy_services
  WHERE id = p_service_id;

  IF v_service.id IS NULL
     OR NOT public.is_autonomy_service_member(v_service.organization_id, p_user_id) THEN
    RAISE EXCEPTION 'Service not found or not permitted' USING ERRCODE = '42501';
  END IF;

  v_base := public.build_autonomy_service_release_snapshot_v1(p_service_id, p_user_id);
  v_manifest := COALESCE(v_base -> 'manifest', '{}'::jsonb);
  v_warnings := COALESCE(v_base #> '{validationReport,warnings}', '[]'::jsonb);

  -- Remove legacy authoring gates. A Service does not need a separately
  -- published policy pack, an arbitrary external-system count, a pre-live
  -- Procedure status, or hard-coded assurance scenarios in order to Preview.
  SELECT COALESCE(jsonb_agg(item.value), '[]'::jsonb)
  INTO v_blockers
  FROM jsonb_array_elements(COALESCE(v_base #> '{validationReport,blockers}', '[]'::jsonb)) item(value)
  WHERE COALESCE(item.value ->> 'key', '') NOT IN (
    'policy_model',
    'systems',
    'procedure_status',
    'tests',
    'scenario_status'
  );

  -- Outcome must be meaningful before the Service can be compiled.
  IF length(trim(COALESCE(v_service.outcome, v_service.description, ''))) = 0 THEN
    v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
      'key', 'outcome',
      'tab', 'outcome',
      'label', 'Complete the Service outcome',
      'action', 'Describe the outcome this Service must complete for the resident or organisation.'
    ));
  END IF;

  -- Linked governing material must be readable by the platform. This replaces
  -- the old hard dependency on a Service Area policy-pack publication.
  SELECT count(*)::integer
  INTO v_readable_source_count
  FROM public.autonomy_service_source_links sl
  JOIN public.knowledge_documents kd ON kd.id = sl.knowledge_document_id
  WHERE sl.service_id = p_service_id
    AND sl.applicability = 'governing'
    AND kd.indexing_status = 'indexed';

  IF v_readable_source_count = 0 THEN
    v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
      'key', 'source_readability',
      'tab', 'training',
      'label', 'Add readable Training & Guidance',
      'action', 'Link at least one indexed governing source to this Service.'
    ));
  END IF;

  -- Pin the actual authored Service design into the immutable release and use
  -- its deterministic blocking findings rather than a heuristic quality score.
  SELECT * INTO v_generation
  FROM public.autonomy_service_generation_runs gr
  WHERE gr.service_id = p_service_id
    AND gr.status = 'completed'
  ORDER BY gr.created_at DESC
  LIMIT 1;

  IF v_generation.id IS NULL THEN
    v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
      'key', 'service_design',
      'tab', 'designer',
      'label', 'Generate the Service design',
      'action', 'Generate and review Service Designer after the governed inputs are complete.'
    ));
  ELSE
    v_manifest := jsonb_set(
      v_manifest,
      '{serviceDesign}',
      jsonb_build_object(
        'generationRunId', v_generation.id,
        'model', v_generation.model_name,
        'promptVersion', v_generation.prompt_version,
        'revisionCount', v_generation.revision_count,
        'plan', v_generation.service_plan,
        'generationExplanation', v_generation.generation_explanation
      ),
      true
    );
    IF COALESCE(jsonb_array_length(v_generation.service_plan #> '{readiness,blocking}'), 0) > 0 THEN
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
        'key', 'service_design_readiness',
        'tab', 'designer',
        'label', 'Resolve Service Designer blockers',
        'count', jsonb_array_length(v_generation.service_plan #> '{readiness,blocking}'),
        'action', 'Resolve each deterministic blocker shown in Service Designer.'
      ));
    END IF;
  END IF;

  SELECT count(*)::integer, count(*) FILTER (WHERE sp.is_primary)::integer
  INTO v_procedure_count, v_primary_count
  FROM public.autonomy_service_procedures sp
  WHERE sp.service_id = p_service_id;

  IF v_procedure_count > 0 AND v_primary_count <> 1 THEN
    v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
      'key', 'service_trigger',
      'tab', 'procedure',
      'label', 'Choose one primary Service Procedure',
      'action', 'The Service submission boundary must point to exactly one primary Procedure.'
    ));
  END IF;

  -- Validate every published invocation contract against the semantic
  -- submission boundary. The contract itself is the source of truth.
  FOR v_proc IN
    SELECT
      sp.procedure_id,
      p.procedure_key,
      COALESCE(jsonb_array_length(sd.canvas_data -> 'nodes'), 0) AS canvas_node_count,
      pic.contract,
      pic.id AS contract_id,
      red.readiness_report
    FROM public.autonomy_service_procedures sp
    JOIN public.service_area_procedures p ON p.id = sp.procedure_id
    JOIN public.star_definitions sd ON sd.id = p.star_definition_id
    LEFT JOIN LATERAL (
      SELECT c.*
      FROM public.procedure_invocation_contracts c
      WHERE c.service_area_procedure_id = p.id
        AND c.status = 'published'
      ORDER BY c.version DESC
      LIMIT 1
    ) pic ON true
    LEFT JOIN LATERAL (
      SELECT d.*
      FROM public.resident_experience_drafts d
      WHERE d.service_area_procedure_id = p.id
        AND d.status = 'published'
      ORDER BY d.version DESC
      LIMIT 1
    ) red ON true
    WHERE sp.service_id = p_service_id
  LOOP
    IF v_proc.canvas_node_count <= 1 THEN
      -- v1 already emits the Canvas blocker; avoid a duplicate.
      CONTINUE;
    END IF;

    IF v_proc.contract_id IS NULL THEN
      -- v1 already emits resident_contract. The Preview preparation RPC will
      -- publish a ready Resident Experience draft before this check runs.
      CONTINUE;
    END IF;

    v_contract := COALESCE(v_proc.contract, '{}'::jsonb);
    v_facts := COALESCE(v_contract #> '{interactionPlan,facts}', v_contract -> 'requiredFacts', '[]'::jsonb);

    IF jsonb_typeof(v_facts) <> 'array'
       OR length(trim(COALESCE(v_contract ->> 'procedureKey', ''))) = 0
       OR COALESCE(v_contract ->> 'procedureKey', '') <> v_proc.procedure_key
       OR jsonb_typeof(COALESCE(v_contract -> 'permittedTools', '[]'::jsonb)) <> 'array' THEN
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
        'key', 'invocation_contract',
        'tab', 'procedure',
        'procedureId', v_proc.procedure_id,
        'label', 'Recompile the Procedure invocation contract',
        'action', 'The published contract is incomplete or does not match the linked Procedure.'
      ));
      CONTINUE;
    END IF;

    IF jsonb_array_length(v_facts) = 0 THEN
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
        'key', 'submission_boundary',
        'tab', 'resident',
        'procedureId', v_proc.procedure_id,
        'label', 'Complete the Resident Experience submission data',
        'action', 'The published contract has no semantic submission outputs.'
      ));
    END IF;

    IF COALESCE((v_contract #>> '{interactionPlan,reviewBeforeSubmit}')::boolean, true) = false THEN
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
        'key', 'review_boundary',
        'tab', 'resident',
        'procedureId', v_proc.procedure_id,
        'label', 'Add a review-before-submission boundary',
        'action', 'Consequential resident submissions must be reviewable before they enter the Procedure.'
      ));
    END IF;

    SELECT count(*)::integer
    INTO v_duplicate_count
    FROM (
      SELECT fact.value ->> 'key' AS fact_key
      FROM jsonb_array_elements(v_facts) fact(value)
      GROUP BY fact.value ->> 'key'
      HAVING count(*) > 1
    ) duplicates;

    IF v_duplicate_count > 0 THEN
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
        'key', 'duplicate_semantic_keys',
        'tab', 'resident',
        'procedureId', v_proc.procedure_id,
        'count', v_duplicate_count,
        'label', 'Resolve duplicate Submission data keys',
        'action', 'Every semantic output must have one stable key.'
      ));
    END IF;

    FOR v_fact IN SELECT value FROM jsonb_array_elements(v_facts)
    LOOP
      v_key := trim(COALESCE(v_fact ->> 'key', ''));
      v_mode := lower(COALESCE(
        v_fact #>> '{acquisition,mode}',
        CASE WHEN COALESCE((v_fact ->> 'residentAskable')::boolean, true) THEN 'ask' ELSE 'staff' END
      ));

      IF length(v_key) = 0 THEN
        v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
          'key', 'semantic_key', 'tab', 'resident', 'procedureId', v_proc.procedure_id,
          'label', 'Add a semantic key to every Submission data item',
          'action', 'Each Procedure input needs a stable semantic key.'
        ));
        CONTINUE;
      END IF;

      IF COALESCE((v_fact ->> 'blocking')::boolean, true)
         AND v_mode IN ('', 'not_required', 'excluded') THEN
        v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
          'key', 'procedure_input_mapping', 'tab', 'resident', 'procedureId', v_proc.procedure_id,
          'factKey', v_key,
          'label', 'Map every required Procedure input',
          'action', 'Choose retrieve, confirm, derive, ask, evidence, staff supplied or human review.'
        ));
      END IF;

      IF v_mode IN ('retrieve','confirm')
         AND length(trim(COALESCE(v_fact #>> '{acquisition,capabilityId}', ''))) = 0
         AND COALESCE(jsonb_array_length(v_fact -> 'connectorSources'), 0) = 0 THEN
        v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
          'key', 'procedure_input_source', 'tab', 'resident', 'procedureId', v_proc.procedure_id,
          'factKey', v_key,
          'label', 'Choose a source for retrieved information',
          'action', 'Retrieved or confirmed information needs an approved connector capability.'
        ));
      END IF;

      -- A protected resident value must not be collected in the pre-assurance
      -- stage. This is an ordering invariant, not a heuristic assurance score.
      IF COALESCE((v_fact ->> 'sensitive')::boolean, false)
         AND COALESCE((v_fact ->> 'residentAskable')::boolean, true)
         AND COALESCE(v_fact ->> 'stage', 'post_assurance') = 'pre_assurance' THEN
        v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
          'key', 'protected_before_verification', 'tab', 'resident', 'procedureId', v_proc.procedure_id,
          'factKey', v_key,
          'label', 'Move protected information after verification',
          'action', 'A sensitive value is exposed or collected before the required verification boundary.'
        ));
      END IF;

      -- Validate the most common deterministic condition reference forms.
      v_condition_ref := COALESCE(
        NULLIF(v_fact #>> '{requiredWhen,factKey}', ''),
        NULLIF(v_fact #>> '{requiredWhen,key}', ''),
        NULLIF(v_fact #>> '{offeredWhen,factKey}', ''),
        NULLIF(v_fact #>> '{offeredWhen,key}', '')
      );
      IF v_condition_ref IS NOT NULL
         AND NOT EXISTS (
           SELECT 1 FROM jsonb_array_elements(v_facts) available(value)
           WHERE available.value ->> 'key' = v_condition_ref
         ) THEN
        v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
          'key', 'condition_fact_missing', 'tab', 'resident', 'procedureId', v_proc.procedure_id,
          'factKey', v_key,
          'label', 'Fix a Resident Experience condition',
          'action', format('Condition references unavailable fact %s.', v_condition_ref)
        ));
      END IF;

      FOR v_connector IN
        SELECT value
        FROM jsonb_array_elements_text(COALESCE(v_fact -> 'connectorSources', '[]'::jsonb)) source(value)
      LOOP
        IF v_connector NOT IN ('autonomy', 'autonomy_cases')
           AND NOT EXISTS (
             SELECT 1 FROM public.autonomy_service_systems ss
             WHERE ss.service_id = p_service_id
               AND ss.connector_id = v_connector
               AND ss.mapping_status <> 'blocked'
           ) THEN
          v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
            'key', 'required_connector', 'tab', 'connectors', 'procedureId', v_proc.procedure_id,
            'connectorRef', v_connector,
            'label', 'Add and configure a required connector',
            'action', format('%s is required by the published Procedure contract.', v_connector)
          ));
        END IF;
      END LOOP;
    END LOOP;

    FOR v_tool IN
      SELECT value FROM jsonb_array_elements(COALESCE(v_contract -> 'permittedTools', '[]'::jsonb)) tool(value)
    LOOP
      IF lower(COALESCE(v_tool ->> 'effect', 'read')) IN ('write','external_transaction') THEN
        v_tool_key := COALESCE(v_tool ->> 'toolKey', '');
        IF length(trim(v_tool_key)) = 0 THEN
          v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
            'key', 'write_capability', 'tab', 'connectors', 'procedureId', v_proc.procedure_id,
            'label', 'Name every required write capability',
            'action', 'A Procedure write action has no stable tool key.'
          ));
        ELSIF v_tool_key NOT ILIKE 'autonomy%'
          AND NOT EXISTS (
            SELECT 1
            FROM public.autonomy_service_systems ss
            WHERE ss.service_id = p_service_id
              AND ss.mapping_status <> 'blocked'
              AND (
                v_tool_key ILIKE ss.connector_id || '.%'
                OR v_tool_key ILIKE ss.connector_id || ':%'
                OR ss.required_capabilities::text ILIKE '%' || v_tool_key || '%'
              )
          ) THEN
          v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
            'key', 'write_capability', 'tab', 'connectors', 'procedureId', v_proc.procedure_id,
            'toolKey', v_tool_key,
            'label', 'Configure a required write capability',
            'action', format('%s is required by the Procedure but is not available from a configured connector.', v_tool_key)
          ));
        END IF;
      END IF;
    END LOOP;
  END LOOP;

  v_manifest := jsonb_set(v_manifest, '{releaseSchemaVersion}', '"service-authoring-v2"'::jsonb, true);
  v_hash := encode(digest(convert_to(v_manifest::text, 'UTF8'), 'sha256'), 'hex');

  RETURN jsonb_build_object(
    'manifest', v_manifest,
    'manifestHash', v_hash,
    'preparedAt', now(),
    'validationReport', jsonb_build_object(
      'ready', jsonb_array_length(v_blockers) = 0,
      'blockers', v_blockers,
      'warnings', v_warnings,
      'counts', COALESCE(v_base #> '{validationReport,counts}', '{}'::jsonb)
        || jsonb_build_object('readableGoverningSources', v_readable_source_count)
    ),
    'scenarioSummary', COALESCE(v_base -> 'scenarioSummary', '{}'::jsonb)
  );
END;
$$;

-- Preparing a Preview also publishes any ready Resident Experience draft into
-- its immutable Procedure invocation contract. This is a compile step, not a
-- bypass: drafts with readiness errors are left untouched and remain blockers.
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
BEGIN
  SELECT * INTO v_service
  FROM public.autonomy_services
  WHERE id = p_service_id;

  IF v_service.id IS NULL
     OR NOT public.is_autonomy_service_member(v_service.organization_id, p_user_id) THEN
    RAISE EXCEPTION 'Service not found or not permitted' USING ERRCODE = '42501';
  END IF;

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
        AND d.status = 'ready'
      ORDER BY d.version DESC, d.updated_at DESC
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

-- Publish an immutable Preview without changing the live Service pointer or
-- exposing the draft as the live resident experience.
CREATE OR REPLACE FUNCTION public.publish_autonomy_service_preview(
  p_release_id uuid,
  p_user_id text
)
RETURNS public.autonomy_service_releases
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_release public.autonomy_service_releases;
  v_service public.autonomy_services;
  v_current jsonb;
BEGIN
  SELECT * INTO v_release
  FROM public.autonomy_service_releases
  WHERE id = p_release_id
  FOR UPDATE;

  IF v_release.id IS NULL THEN
    RAISE EXCEPTION 'Release not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_service
  FROM public.autonomy_services
  WHERE id = v_release.service_id;

  IF v_service.id IS NULL
     OR NOT public.is_autonomy_service_member(v_service.organization_id, p_user_id) THEN
    RAISE EXCEPTION 'Preview not permitted' USING ERRCODE = '42501';
  END IF;

  IF v_release.status <> 'ready' THEN
    RAISE EXCEPTION 'Only a ready Service release can be published to Preview';
  END IF;

  v_current := public.build_autonomy_service_release_snapshot(v_release.service_id, p_user_id);
  IF NOT COALESCE((v_current #>> '{validationReport,ready}')::boolean, false) THEN
    RAISE EXCEPTION 'The Service is no longer ready; prepare Preview again to review current blockers';
  END IF;
  IF v_current ->> 'manifestHash' <> v_release.manifest_hash THEN
    RAISE EXCEPTION 'The Service changed after Preview was prepared; prepare it again before publication';
  END IF;

  UPDATE public.autonomy_service_releases
  SET status = 'superseded',
      updated_at = now(),
      updated_by = p_user_id
  WHERE service_id = v_release.service_id
    AND status = 'preview';

  UPDATE public.autonomy_service_releases
  SET status = 'preview',
      approved_by = p_user_id,
      approved_at = now(),
      updated_by = p_user_id,
      updated_at = now()
  WHERE id = p_release_id
  RETURNING * INTO v_release;

  RETURN v_release;
END;
$$;

GRANT EXECUTE ON FUNCTION public.build_autonomy_service_release_snapshot(uuid, text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.prepare_autonomy_service_preview(uuid, text, text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.publish_autonomy_service_preview(uuid, text)
  TO anon, authenticated, service_role;

COMMENT ON FUNCTION public.build_autonomy_service_release_snapshot(uuid, text) IS
  'Service Authoring v2 deterministic release compiler. Removes hard-coded Assurance gates and validates the authored Service contract.';
COMMENT ON FUNCTION public.prepare_autonomy_service_preview(uuid, text, text) IS
  'Compiles ready Resident Experience drafts into immutable Procedure contracts and prepares a deterministic Service Preview release.';
COMMENT ON FUNCTION public.publish_autonomy_service_preview(uuid, text) IS
  'Publishes an immutable Preview release without changing the live Service.';

NOTIFY pgrst, 'reload schema';
