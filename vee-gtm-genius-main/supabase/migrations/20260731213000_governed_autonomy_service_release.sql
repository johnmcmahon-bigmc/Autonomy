-- Whole-Service release bundles
--
-- A Service release pins the governing policy model, every attached Procedure
-- and Canvas, published Resident Experience contracts, systems, confirmed
-- interactions, runtime access policy versions, authentication methods and
-- readiness evidence. It never silently publishes the underlying artefacts.

CREATE TABLE IF NOT EXISTS public.autonomy_service_releases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id uuid NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES public.autonomy_services(id) ON DELETE CASCADE,
  version integer NOT NULL,
  status text NOT NULL DEFAULT 'review'
    CHECK (status IN ('review','ready','published','superseded','withdrawn')),
  release_name text NOT NULL,
  manifest jsonb NOT NULL DEFAULT '{}'::jsonb,
  manifest_hash text NOT NULL,
  validation_report jsonb NOT NULL DEFAULT '{}'::jsonb,
  scenario_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by text,
  updated_by text,
  approved_by text,
  approved_at timestamptz,
  published_by text,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(service_id, version)
);

CREATE INDEX IF NOT EXISTS autonomy_service_releases_service_idx
  ON public.autonomy_service_releases(service_id, version DESC);
CREATE UNIQUE INDEX IF NOT EXISTS autonomy_service_releases_one_published_idx
  ON public.autonomy_service_releases(service_id)
  WHERE status = 'published';

ALTER TABLE public.autonomy_service_releases ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.autonomy_service_releases FROM anon, authenticated;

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
  v_service public.autonomy_services;
  v_policy jsonb := NULL;
  v_sources jsonb := '[]'::jsonb;
  v_systems jsonb := '[]'::jsonb;
  v_decisions jsonb := '[]'::jsonb;
  v_access jsonb := '[]'::jsonb;
  v_interactions jsonb := '[]'::jsonb;
  v_auth_methods jsonb := '[]'::jsonb;
  v_case_types jsonb := '[]'::jsonb;
  v_procedures jsonb := '[]'::jsonb;
  v_scenarios jsonb := '[]'::jsonb;
  v_blockers jsonb := '[]'::jsonb;
  v_warnings jsonb := '[]'::jsonb;
  v_manifest jsonb;
  v_hash text;
  v_source_count integer := 0;
  v_system_count integer := 0;
  v_blocked_system_count integer := 0;
  v_unreviewed_system_count integer := 0;
  v_unresolved_count integer := 0;
  v_access_count integer := 0;
  v_published_access_count integer := 0;
  v_interaction_count integer := 0;
  v_procedure_count integer := 0;
  v_live_procedure_count integer := 0;
  v_canvas_ready_count integer := 0;
  v_contract_count integer := 0;
  v_resident_ready_count integer := 0;
BEGIN
  SELECT * INTO v_service
  FROM public.autonomy_services
  WHERE id = p_service_id;

  IF v_service.id IS NULL
     OR NOT public.is_autonomy_service_member(v_service.organization_id, p_user_id) THEN
    RAISE EXCEPTION 'Service not found or not permitted' USING ERRCODE = '42501';
  END IF;

  SELECT to_jsonb(active_model)
  INTO v_policy
  FROM public.get_active_policy_decision_model(v_service.service_area_id, p_user_id) active_model
  LIMIT 1;

  SELECT
    COALESCE(jsonb_agg(jsonb_build_object(
      'id', kd.id,
      'title', kd.title,
      'documentKey', kd.document_key,
      'documentType', kd.document_type,
      'publisher', kd.source_publisher,
      'authorityLevel', kd.authority_level,
      'bindingStatus', kd.binding_status,
      'checksum', kd.checksum,
      'indexingStatus', kd.indexing_status,
      'effectiveFrom', kd.effective_from,
      'effectiveTo', kd.effective_to,
      'applicability', sl.applicability
    ) ORDER BY kd.authority_level DESC, kd.title), '[]'::jsonb),
    count(*)::integer
  INTO v_sources, v_source_count
  FROM public.autonomy_service_source_links sl
  JOIN public.knowledge_documents kd ON kd.id = sl.knowledge_document_id
  WHERE sl.service_id = p_service_id;

  SELECT
    COALESCE(jsonb_agg(jsonb_build_object(
      'id', ss.id,
      'connectorId', ss.connector_id,
      'roleDescription', ss.role_description,
      'datasets', ss.datasets,
      'requiredCapabilities', ss.required_capabilities,
      'residentRuntimeEnabled', ss.resident_runtime_enabled,
      'procedureRuntimeEnabled', ss.procedure_runtime_enabled,
      'staffRuntimeEnabled', ss.staff_runtime_enabled,
      'mappingStatus', ss.mapping_status,
      'updatedAt', ss.updated_at
    ) ORDER BY ss.connector_id), '[]'::jsonb),
    count(*)::integer,
    count(*) FILTER (WHERE ss.mapping_status = 'blocked')::integer,
    count(*) FILTER (WHERE ss.mapping_status IN ('unreviewed','partial'))::integer
  INTO v_systems, v_system_count, v_blocked_system_count, v_unreviewed_system_count
  FROM public.autonomy_service_systems ss
  WHERE ss.service_id = p_service_id;

  SELECT
    COALESCE(jsonb_agg(jsonb_build_object(
      'id', d.id,
      'key', d.decision_key,
      'label', d.label,
      'question', d.question,
      'class', d.decision_class,
      'status', d.status,
      'resolution', d.resolution,
      'sourceRefs', d.source_refs,
      'updatedAt', d.updated_at
    ) ORDER BY d.created_at), '[]'::jsonb),
    count(*) FILTER (WHERE d.status IN ('unresolved','needs_governance'))::integer
  INTO v_decisions, v_unresolved_count
  FROM public.autonomy_service_decisions d
  WHERE d.service_id = p_service_id
    AND d.status <> 'superseded';

  SELECT
    COALESCE(jsonb_agg(jsonb_build_object(
      'requirementId', ar.id,
      'procedureId', ar.procedure_id,
      'connectorKey', ar.connector_key,
      'datasetKey', ar.dataset_key,
      'capabilityKey', ar.capability_key,
      'runtimeScope', ar.runtime_scope,
      'availability', ar.availability,
      'minimumIdentityAssurance', ar.minimum_identity_assurance,
      'requiredRelationships', ar.required_relationships,
      'requiredResourceBindings', ar.required_resource_bindings,
      'acceptedProofMethods', ar.accepted_proof_methods,
      'actionConfirmationRequired', ar.action_confirmation_required,
      'permittedOutputFields', ar.permitted_output_fields,
      'prohibitedOutputFields', ar.prohibited_output_fields,
      'fallback', ar.fallback,
      'publishedPolicyId', ar.published_policy_id,
      'publishedAt', ar.published_at,
      'policyVersion', rap.version
    ) ORDER BY ar.connector_key, ar.capability_key), '[]'::jsonb),
    count(*)::integer,
    count(*) FILTER (
      WHERE ar.published_policy_id IS NOT NULL
        AND rap.status = 'published'
    )::integer
  INTO v_access, v_access_count, v_published_access_count
  FROM public.autonomy_service_access_requirements ar
  LEFT JOIN public.runtime_capability_access_policies rap
    ON rap.id = ar.published_policy_id
  WHERE ar.service_id = p_service_id
    AND ar.review_status = 'confirmed';

  SELECT
    COALESCE(jsonb_agg(jsonb_build_object(
      'id', ir.id,
      'procedureId', ir.procedure_id,
      'requirementKey', ir.requirement_key,
      'componentKey', ir.component_key,
      'label', ir.label,
      'purpose', ir.purpose,
      'semanticFactKeys', ir.semantic_fact_keys,
      'supportedChannels', ir.supported_channels,
      'required', ir.required,
      'skippable', ir.skippable,
      'configuration', ir.configuration,
      'accessibilityFallback', ir.accessibility_fallback,
      'displayOrder', ir.display_order
    ) ORDER BY ir.display_order, ir.created_at), '[]'::jsonb),
    count(*)::integer
  INTO v_interactions, v_interaction_count
  FROM public.autonomy_service_interaction_requirements ir
  WHERE ir.service_id = p_service_id
    AND ir.review_status = 'confirmed';

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', am.id,
    'methodKey', am.method_key,
    'version', am.version,
    'label', am.label,
    'providerKey', am.provider_key,
    'strength', am.assurance_strength,
    'issuedClaims', am.issued_claims,
    'expirySeconds', am.expiry_seconds,
    'accessibilityRoutes', am.accessibility_routes
  ) ORDER BY am.label), '[]'::jsonb)
  INTO v_auth_methods
  FROM public.authentication_method_versions am
  WHERE am.organization_id = v_service.organization_id
    AND am.status = 'published'
    AND (
      cardinality(am.supported_service_areas) = 0
      OR v_service.service_area_id = ANY(am.supported_service_areas)
    );

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', ct.id,
    'key', ct.case_type_key,
    'name', ct.name,
    'publishedVersion', (
      SELECT jsonb_build_object(
        'id', ctv.id,
        'version', ctv.version,
        'schemaHash', ctv.schema_hash,
        'statusModel', ctv.status_model,
        'slaModel', ctv.sla_model,
        'publishedAt', ctv.published_at
      )
      FROM public.case_type_versions ctv
      WHERE ctv.case_type_id = ct.id
        AND ctv.status = 'published'
      ORDER BY ctv.version DESC
      LIMIT 1
    )
  ) ORDER BY ct.name), '[]'::jsonb)
  INTO v_case_types
  FROM public.case_types ct
  WHERE ct.service_area_id = v_service.service_area_id
    AND ct.is_enabled = true
    AND EXISTS (
      SELECT 1
      FROM public.case_type_versions ctv
      WHERE ctv.case_type_id = ct.id
        AND ctv.status = 'published'
    );

  SELECT
    COALESCE(jsonb_agg(jsonb_build_object(
      'serviceProcedureId', sp.procedure_id,
      'purpose', sp.purpose,
      'primary', sp.is_primary,
      'displayOrder', sp.display_order,
      'procedureKey', p.procedure_key,
      'procedureStatus', p.status,
      'name', sd.name,
      'description', sd.description,
      'canvasVersion', sd.latest_version,
      'canvasHash', encode(digest(convert_to(COALESCE(sd.canvas_data, '{}'::jsonb)::text, 'UTF8'), 'sha256'), 'hex'),
      'canvasNodeCount', COALESCE(jsonb_array_length(sd.canvas_data -> 'nodes'), 0),
      'publishedResidentContract', CASE WHEN pic.id IS NULL THEN NULL ELSE jsonb_build_object(
        'id', pic.id,
        'version', pic.version,
        'contractHash', pic.contract_hash,
        'policyPackId', pic.policy_pack_id,
        'policyPackVersion', pic.policy_pack_version,
        'decisionModelId', pic.decision_model_id,
        'decisionModelVersion', pic.decision_model_version,
        'modelHash', pic.model_hash,
        'publishedAt', pic.published_at
      ) END,
      'residentReadiness', CASE WHEN red.id IS NULL THEN NULL ELSE red.readiness_report END,
      'residentDraftId', red.id
    ) ORDER BY sp.display_order, sp.created_at), '[]'::jsonb),
    count(*)::integer,
    count(*) FILTER (WHERE p.status = 'live')::integer,
    count(*) FILTER (
      WHERE COALESCE(jsonb_array_length(sd.canvas_data -> 'nodes'), 0) > 1
    )::integer,
    count(*) FILTER (WHERE pic.id IS NOT NULL)::integer,
    count(*) FILTER (
      WHERE red.id IS NOT NULL
        AND COALESCE(jsonb_array_length(red.readiness_report -> 'errors'), 0) = 0
    )::integer
  INTO
    v_procedures,
    v_procedure_count,
    v_live_procedure_count,
    v_canvas_ready_count,
    v_contract_count,
    v_resident_ready_count
  FROM public.autonomy_service_procedures sp
  JOIN public.service_area_procedures p ON p.id = sp.procedure_id
  JOIN public.star_definitions sd ON sd.id = p.star_definition_id
  LEFT JOIN LATERAL (
    SELECT contract.*
    FROM public.procedure_invocation_contracts contract
    WHERE contract.service_area_procedure_id = p.id
      AND contract.status = 'published'
    ORDER BY contract.version DESC
    LIMIT 1
  ) pic ON true
  LEFT JOIN LATERAL (
    SELECT draft.*
    FROM public.resident_experience_drafts draft
    WHERE draft.service_area_procedure_id = p.id
      AND draft.status = 'published'
    ORDER BY draft.version DESC
    LIMIT 1
  ) red ON true
  WHERE sp.service_id = p_service_id;

  SELECT COALESCE(jsonb_agg(scenario_rows.scenario), '[]'::jsonb)
  INTO v_scenarios
  FROM (
    SELECT jsonb_build_object(
      'procedureId', sp.procedure_id,
      'key', scenario_item.value ->> 'key',
      'name', scenario_item.value ->> 'name',
      'description', scenario_item.value ->> 'description',
      'status', scenario_item.value ->> 'status',
      'expectedRoute', scenario_item.value ->> 'expectedRoute'
    ) AS scenario
    FROM public.autonomy_service_procedures sp
    JOIN LATERAL (
      SELECT draft.readiness_report
      FROM public.resident_experience_drafts draft
      WHERE draft.service_area_procedure_id = sp.procedure_id
        AND draft.status = 'published'
      ORDER BY draft.version DESC
      LIMIT 1
    ) red ON true
    CROSS JOIN LATERAL jsonb_array_elements(
      COALESCE(red.readiness_report -> 'tests', '[]'::jsonb)
    ) AS scenario_item(value)
    WHERE sp.service_id = p_service_id
  ) scenario_rows;

  IF v_source_count = 0 THEN
    v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
      'key','sources','label','Link governing material to the Service',
      'action','Add policy, guidance or procedure sources.'
    ));
  END IF;
  IF v_policy IS NULL OR NULLIF(v_policy ->> 'policy_pack_id', '') IS NULL THEN
    v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
      'key','policy_model','label','Publish the governing policy model',
      'action','Review controls, compile and publish the Service policy pack.'
    ));
  END IF;
  IF v_system_count = 0 THEN
    v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
      'key','systems','label','Select the systems used by the Service',
      'action','Add every system that provides data or receives an update.'
    ));
  END IF;
  IF v_blocked_system_count > 0 THEN
    v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
      'key','blocked_systems','label','Resolve blocked system mappings',
      'count',v_blocked_system_count,
      'action','Provide a supported capability or approved operational fallback.'
    ));
  END IF;
  IF v_unreviewed_system_count > 0 THEN
    v_warnings := v_warnings || jsonb_build_array(jsonb_build_object(
      'key','system_mappings','label','Review incomplete system mappings',
      'count',v_unreviewed_system_count
    ));
  END IF;
  IF v_unresolved_count > 0 THEN
    v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
      'key','decisions','label','Resolve organisational decisions',
      'count',v_unresolved_count,
      'action','Confirm or send every unresolved decision through governance.'
    ));
  END IF;
  IF v_procedure_count = 0 THEN
    v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
      'key','procedures','label','Generate or attach at least one Procedure',
      'action','Create the executable Service flow on the Canvas.'
    ));
  END IF;
  IF v_live_procedure_count <> v_procedure_count THEN
    v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
      'key','procedure_status','label','Publish every Procedure',
      'ready',v_live_procedure_count,'total',v_procedure_count
    ));
  END IF;
  IF v_canvas_ready_count <> v_procedure_count THEN
    v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
      'key','canvas','label','Complete every Procedure Canvas',
      'ready',v_canvas_ready_count,'total',v_procedure_count
    ));
  END IF;
  IF v_contract_count <> v_procedure_count THEN
    v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
      'key','resident_contract','label','Publish a Resident Experience for every Procedure',
      'ready',v_contract_count,'total',v_procedure_count
    ));
  END IF;
  IF v_resident_ready_count <> v_procedure_count THEN
    v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
      'key','resident_readiness','label','Resolve Resident Experience blocking issues',
      'ready',v_resident_ready_count,'total',v_procedure_count
    ));
  END IF;
  IF v_access_count > 0 AND v_published_access_count <> v_access_count THEN
    v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
      'key','access_policies','label','Publish every confirmed runtime access requirement',
      'ready',v_published_access_count,'total',v_access_count
    ));
  END IF;
  IF v_interaction_count = 0 THEN
    v_warnings := v_warnings || jsonb_build_array(jsonb_build_object(
      'key','interactions','label','No Service-level resident components are confirmed',
      'action','Review evidence, appointments, verification, review and support interactions.'
    ));
  END IF;
  IF jsonb_array_length(v_case_types) = 0 THEN
    v_warnings := v_warnings || jsonb_build_array(jsonb_build_object(
      'key','case_types','label','No published case type is available in this Service Area'
    ));
  END IF;
  IF jsonb_array_length(v_scenarios) = 0 THEN
    v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
      'key','tests','label','No published assurance scenarios are available',
      'action','Prepare and publish the Resident Experiences, then review generated tests.'
    ));
  ELSIF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(v_scenarios) AS scenario_item(value)
    WHERE COALESCE(scenario_item.value ->> 'status', '') NOT IN ('ready','passed')
  ) THEN
    v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
      'key','scenario_status','label','One or more assurance scenarios still need review'
    ));
  END IF;

  -- Deliberately omit a generated timestamp from the immutable manifest. A
  -- timestamp would change the hash every time readiness was recomputed.
  v_manifest := jsonb_build_object(
    'schemaVersion', 'autonomy-service-release/v1',
    'service', jsonb_build_object(
      'id', v_service.id,
      'name', v_service.name,
      'slug', v_service.slug,
      'outcome', v_service.outcome,
      'audience', v_service.audience,
      'ownerRole', v_service.owner_role,
      'channels', v_service.channels,
      'updatedAt', v_service.updated_at
    ),
    'policy', CASE
      WHEN v_policy IS NULL THEN NULL
      ELSE jsonb_build_object(
        'policyPackId', v_policy -> 'policy_pack_id',
        'packKey', v_policy -> 'pack_key',
        'packName', v_policy -> 'pack_name',
        'packVersion', v_policy -> 'pack_version',
        'decisionModelId', v_policy -> 'decision_model_id',
        'modelVersion', v_policy -> 'model_version',
        'modelHash', v_policy -> 'model_hash',
        'schemaVersion', v_policy -> 'schema_version'
      )
    END,
    'sources', v_sources,
    'systems', v_systems,
    'decisions', v_decisions,
    'procedures', v_procedures,
    'caseTypes', v_case_types,
    'accessRequirements', v_access,
    'interactionRequirements', v_interactions,
    'authenticationMethods', v_auth_methods,
    'scenarios', v_scenarios
  );
  v_hash := encode(digest(convert_to(v_manifest::text, 'UTF8'), 'sha256'), 'hex');

  RETURN jsonb_build_object(
    'manifest', v_manifest,
    'manifestHash', v_hash,
    'preparedAt', now(),
    'validationReport', jsonb_build_object(
      'ready', jsonb_array_length(v_blockers) = 0,
      'blockers', v_blockers,
      'warnings', v_warnings,
      'counts', jsonb_build_object(
        'sources', v_source_count,
        'systems', v_system_count,
        'procedures', v_procedure_count,
        'publishedProcedures', v_live_procedure_count,
        'publishedResidentExperiences', v_contract_count,
        'confirmedAccessRequirements', v_access_count,
        'publishedAccessRequirements', v_published_access_count,
        'confirmedInteractions', v_interaction_count,
        'scenarios', jsonb_array_length(v_scenarios)
      )
    ),
    'scenarioSummary', jsonb_build_object(
      'total', jsonb_array_length(v_scenarios),
      'ready', (
        SELECT count(*)
        FROM jsonb_array_elements(v_scenarios) AS scenario_item(value)
        WHERE scenario_item.value ->> 'status' IN ('ready','passed')
      ),
      'needsReview', (
        SELECT count(*)
        FROM jsonb_array_elements(v_scenarios) AS scenario_item(value)
        WHERE COALESCE(scenario_item.value ->> 'status', '') NOT IN ('ready','passed')
      )
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.prepare_autonomy_service_release(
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
  v_snapshot jsonb;
  v_release public.autonomy_service_releases;
  v_version integer;
BEGIN
  SELECT * INTO v_service
  FROM public.autonomy_services
  WHERE id = p_service_id;

  IF v_service.id IS NULL
     OR NOT public.is_autonomy_service_member(v_service.organization_id, p_user_id) THEN
    RAISE EXCEPTION 'Service not found or not permitted' USING ERRCODE = '42501';
  END IF;

  v_snapshot := public.build_autonomy_service_release_snapshot(p_service_id, p_user_id);

  SELECT * INTO v_release
  FROM public.autonomy_service_releases
  WHERE service_id = p_service_id
    AND status IN ('review','ready')
  ORDER BY version DESC
  LIMIT 1
  FOR UPDATE;

  IF v_release.id IS NULL THEN
    SELECT COALESCE(max(version), 0) + 1
    INTO v_version
    FROM public.autonomy_service_releases
    WHERE service_id = p_service_id;

    INSERT INTO public.autonomy_service_releases(
      organization_id,
      service_area_id,
      service_id,
      version,
      status,
      release_name,
      manifest,
      manifest_hash,
      validation_report,
      scenario_summary,
      created_by,
      updated_by
    ) VALUES (
      v_service.organization_id,
      v_service.service_area_id,
      p_service_id,
      v_version,
      CASE
        WHEN COALESCE((v_snapshot #>> '{validationReport,ready}')::boolean, false)
          THEN 'ready'
        ELSE 'review'
      END,
      COALESCE(NULLIF(p_release_name, ''), v_service.name || ' v' || v_version),
      v_snapshot -> 'manifest',
      v_snapshot ->> 'manifestHash',
      v_snapshot -> 'validationReport',
      v_snapshot -> 'scenarioSummary',
      p_user_id,
      p_user_id
    )
    RETURNING * INTO v_release;
  ELSE
    UPDATE public.autonomy_service_releases
    SET
      status = CASE
        WHEN COALESCE((v_snapshot #>> '{validationReport,ready}')::boolean, false)
          THEN 'ready'
        ELSE 'review'
      END,
      release_name = COALESCE(NULLIF(p_release_name, ''), release_name),
      manifest = v_snapshot -> 'manifest',
      manifest_hash = v_snapshot ->> 'manifestHash',
      validation_report = v_snapshot -> 'validationReport',
      scenario_summary = v_snapshot -> 'scenarioSummary',
      updated_by = p_user_id,
      updated_at = now()
    WHERE id = v_release.id
    RETURNING * INTO v_release;
  END IF;

  RETURN v_release;
END;
$$;

CREATE OR REPLACE FUNCTION public.list_autonomy_service_releases(
  p_service_id uuid,
  p_user_id text
)
RETURNS SETOF public.autonomy_service_releases
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT release.*
  FROM public.autonomy_service_releases release
  JOIN public.autonomy_services service ON service.id = release.service_id
  WHERE release.service_id = p_service_id
    AND public.is_autonomy_service_member(service.organization_id, p_user_id)
  ORDER BY release.version DESC;
$$;

CREATE OR REPLACE FUNCTION public.publish_autonomy_service_release(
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
    RAISE EXCEPTION 'Release not permitted' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.workspace_role_assignments assignment
    WHERE assignment.organization_id = v_service.organization_id
      AND assignment.user_id = p_user_id
      AND assignment.role IN ('owner'::public.workspace_role, 'admin'::public.workspace_role)
  ) THEN
    RAISE EXCEPTION 'Workspace owner or administrator permission is required to publish a Service release'
      USING ERRCODE = '42501';
  END IF;

  IF v_release.status <> 'ready' THEN
    RAISE EXCEPTION 'Only a ready Service release can be published';
  END IF;

  v_current := public.build_autonomy_service_release_snapshot(v_release.service_id, p_user_id);
  IF NOT COALESCE((v_current #>> '{validationReport,ready}')::boolean, false) THEN
    RAISE EXCEPTION 'The Service is no longer ready; prepare the release again to review current blockers';
  END IF;
  IF v_current ->> 'manifestHash' <> v_release.manifest_hash THEN
    RAISE EXCEPTION 'The Service changed after this release was prepared; prepare it again before publication';
  END IF;

  UPDATE public.autonomy_service_releases
  SET status = 'superseded',
      updated_at = now(),
      updated_by = p_user_id
  WHERE service_id = v_release.service_id
    AND status = 'published';

  UPDATE public.autonomy_service_releases
  SET status = 'published',
      approved_by = p_user_id,
      approved_at = now(),
      published_by = p_user_id,
      published_at = now(),
      updated_by = p_user_id,
      updated_at = now()
  WHERE id = p_release_id
  RETURNING * INTO v_release;

  UPDATE public.autonomy_services
  SET status = 'live',
      setup_state = jsonb_set(
        COALESCE(setup_state, '{}'::jsonb),
        '{publishedServiceReleaseId}',
        to_jsonb(v_release.id::text),
        true
      ),
      updated_by = p_user_id,
      updated_at = now()
  WHERE id = v_release.service_id;

  RETURN v_release;
END;
$$;

GRANT EXECUTE ON FUNCTION public.build_autonomy_service_release_snapshot(uuid, text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.prepare_autonomy_service_release(uuid, text, text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.list_autonomy_service_releases(uuid, text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.publish_autonomy_service_release(uuid, text)
  TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
