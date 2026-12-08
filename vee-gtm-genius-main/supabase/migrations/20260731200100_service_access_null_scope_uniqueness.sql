-- PostgreSQL UNIQUE constraints treat NULL values as distinct. Service-wide
-- requirements intentionally have no procedure_id, so replace conflict-based
-- upserts with explicit IS NOT DISTINCT FROM matching and add partial indexes.

CREATE UNIQUE INDEX IF NOT EXISTS autonomy_service_access_service_scope_unique
  ON public.autonomy_service_access_requirements(service_id, runtime_scope, connector_key, capability_key)
  WHERE procedure_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS autonomy_service_access_procedure_scope_unique
  ON public.autonomy_service_access_requirements(service_id, procedure_id, runtime_scope, connector_key, capability_key)
  WHERE procedure_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS autonomy_service_interaction_service_scope_unique
  ON public.autonomy_service_interaction_requirements(service_id, requirement_key)
  WHERE procedure_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS autonomy_service_interaction_procedure_scope_unique
  ON public.autonomy_service_interaction_requirements(service_id, procedure_id, requirement_key)
  WHERE procedure_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.upsert_autonomy_service_access_requirement(
  p_service_id uuid,
  p_requirement jsonb,
  p_user_id text DEFAULT NULL
)
RETURNS public.autonomy_service_access_requirements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_service public.autonomy_services;
  v_row public.autonomy_service_access_requirements;
  v_existing_id uuid;
  v_procedure_id uuid := NULLIF(p_requirement ->> 'procedureId', '')::uuid;
  v_connector text := COALESCE(NULLIF(p_requirement ->> 'connectorKey', ''), 'unknown');
  v_capability text := COALESCE(NULLIF(p_requirement ->> 'capabilityKey', ''), 'unknown');
  v_scope text := COALESCE(NULLIF(p_requirement ->> 'runtimeScope', ''), 'resident');
BEGIN
  SELECT * INTO v_service FROM public.autonomy_services WHERE id = p_service_id;
  IF v_service.id IS NULL OR NOT public.is_autonomy_service_member(v_service.organization_id, v_user_id) THEN
    RAISE EXCEPTION 'User is not permitted to configure access for this service' USING ERRCODE = '42501';
  END IF;

  SELECT id INTO v_existing_id
  FROM public.autonomy_service_access_requirements
  WHERE service_id = p_service_id
    AND procedure_id IS NOT DISTINCT FROM v_procedure_id
    AND runtime_scope = v_scope
    AND connector_key = v_connector
    AND capability_key = v_capability
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    UPDATE public.autonomy_service_access_requirements SET
      dataset_key = NULLIF(p_requirement ->> 'datasetKey', ''),
      label = COALESCE(NULLIF(p_requirement ->> 'label', ''), v_capability),
      description = COALESCE(p_requirement ->> 'description', ''),
      availability = COALESCE(NULLIF(p_requirement ->> 'availability', ''), 'not_available'),
      minimum_identity_assurance = COALESCE(NULLIF(p_requirement ->> 'minimumIdentityAssurance', ''), 'I0'),
      required_relationships = ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_requirement -> 'requiredRelationships', '[]'::jsonb))),
      required_resource_bindings = COALESCE(p_requirement -> 'requiredResourceBindings', '[]'::jsonb),
      accepted_proof_methods = ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_requirement -> 'acceptedProofMethods', '[]'::jsonb))),
      action_confirmation_required = COALESCE((p_requirement ->> 'actionConfirmationRequired')::boolean, false),
      permitted_output_fields = ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_requirement -> 'permittedOutputFields', '[]'::jsonb))),
      prohibited_output_fields = ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_requirement -> 'prohibitedOutputFields', '[]'::jsonb))),
      fallback = COALESCE(NULLIF(p_requirement ->> 'fallback', ''), 'deny'),
      purpose = COALESCE(p_requirement ->> 'purpose', ''),
      source = COALESCE(NULLIF(p_requirement ->> 'source', ''), 'administrator'),
      review_status = COALESCE(NULLIF(p_requirement ->> 'reviewStatus', ''), 'confirmed'),
      updated_by = v_user_id,
      updated_at = now()
    WHERE id = v_existing_id
    RETURNING * INTO v_row;
  ELSE
    INSERT INTO public.autonomy_service_access_requirements(
      service_id, procedure_id, connector_key, dataset_key, capability_key,
      label, description, runtime_scope, availability, minimum_identity_assurance,
      required_relationships, required_resource_bindings, accepted_proof_methods,
      action_confirmation_required, permitted_output_fields, prohibited_output_fields,
      fallback, purpose, source, review_status, created_by, updated_by
    ) VALUES (
      p_service_id, v_procedure_id, v_connector, NULLIF(p_requirement ->> 'datasetKey', ''), v_capability,
      COALESCE(NULLIF(p_requirement ->> 'label', ''), v_capability), COALESCE(p_requirement ->> 'description', ''), v_scope,
      COALESCE(NULLIF(p_requirement ->> 'availability', ''), 'not_available'),
      COALESCE(NULLIF(p_requirement ->> 'minimumIdentityAssurance', ''), 'I0'),
      ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_requirement -> 'requiredRelationships', '[]'::jsonb))),
      COALESCE(p_requirement -> 'requiredResourceBindings', '[]'::jsonb),
      ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_requirement -> 'acceptedProofMethods', '[]'::jsonb))),
      COALESCE((p_requirement ->> 'actionConfirmationRequired')::boolean, false),
      ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_requirement -> 'permittedOutputFields', '[]'::jsonb))),
      ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_requirement -> 'prohibitedOutputFields', '[]'::jsonb))),
      COALESCE(NULLIF(p_requirement ->> 'fallback', ''), 'deny'), COALESCE(p_requirement ->> 'purpose', ''),
      COALESCE(NULLIF(p_requirement ->> 'source', ''), 'administrator'),
      COALESCE(NULLIF(p_requirement ->> 'reviewStatus', ''), 'confirmed'), v_user_id, v_user_id
    ) RETURNING * INTO v_row;
  END IF;

  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.upsert_autonomy_service_interaction_requirement(
  p_service_id uuid,
  p_requirement jsonb,
  p_user_id text DEFAULT NULL
)
RETURNS public.autonomy_service_interaction_requirements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_service public.autonomy_services;
  v_row public.autonomy_service_interaction_requirements;
  v_existing_id uuid;
  v_procedure_id uuid := NULLIF(p_requirement ->> 'procedureId', '')::uuid;
  v_key text := COALESCE(NULLIF(p_requirement ->> 'requirementKey', ''), 'interaction-' || gen_random_uuid()::text);
BEGIN
  SELECT * INTO v_service FROM public.autonomy_services WHERE id = p_service_id;
  IF v_service.id IS NULL OR NOT public.is_autonomy_service_member(v_service.organization_id, v_user_id) THEN
    RAISE EXCEPTION 'User is not permitted to configure interactions for this service' USING ERRCODE = '42501';
  END IF;

  SELECT id INTO v_existing_id
  FROM public.autonomy_service_interaction_requirements
  WHERE service_id = p_service_id
    AND procedure_id IS NOT DISTINCT FROM v_procedure_id
    AND requirement_key = v_key
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    UPDATE public.autonomy_service_interaction_requirements SET
      component_key = COALESCE(NULLIF(p_requirement ->> 'componentKey', ''), 'structured_description'),
      label = COALESCE(NULLIF(p_requirement ->> 'label', ''), 'Resident interaction'),
      purpose = COALESCE(p_requirement ->> 'purpose', ''),
      semantic_fact_keys = ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_requirement -> 'semanticFactKeys', '[]'::jsonb))),
      supported_channels = ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_requirement -> 'supportedChannels', '[]'::jsonb))),
      required = COALESCE((p_requirement ->> 'required')::boolean, false),
      skippable = COALESCE((p_requirement ->> 'skippable')::boolean, true),
      configuration = COALESCE(p_requirement -> 'configuration', '{}'::jsonb),
      accessibility_fallback = COALESCE(p_requirement -> 'accessibilityFallback', '{}'::jsonb),
      minimum_access_requirement_id = NULLIF(p_requirement ->> 'minimumAccessRequirementId', '')::uuid,
      source = COALESCE(NULLIF(p_requirement ->> 'source', ''), 'administrator'),
      review_status = COALESCE(NULLIF(p_requirement ->> 'reviewStatus', ''), 'confirmed'),
      display_order = COALESCE(NULLIF(p_requirement ->> 'displayOrder', '')::integer, 0),
      updated_by = v_user_id,
      updated_at = now()
    WHERE id = v_existing_id
    RETURNING * INTO v_row;
  ELSE
    INSERT INTO public.autonomy_service_interaction_requirements(
      service_id, procedure_id, requirement_key, component_key, label, purpose,
      semantic_fact_keys, supported_channels, required, skippable, configuration,
      accessibility_fallback, minimum_access_requirement_id, source, review_status,
      display_order, created_by, updated_by
    ) VALUES (
      p_service_id, v_procedure_id, v_key,
      COALESCE(NULLIF(p_requirement ->> 'componentKey', ''), 'structured_description'),
      COALESCE(NULLIF(p_requirement ->> 'label', ''), 'Resident interaction'), COALESCE(p_requirement ->> 'purpose', ''),
      ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_requirement -> 'semanticFactKeys', '[]'::jsonb))),
      ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_requirement -> 'supportedChannels', '[]'::jsonb))),
      COALESCE((p_requirement ->> 'required')::boolean, false), COALESCE((p_requirement ->> 'skippable')::boolean, true),
      COALESCE(p_requirement -> 'configuration', '{}'::jsonb), COALESCE(p_requirement -> 'accessibilityFallback', '{}'::jsonb),
      NULLIF(p_requirement ->> 'minimumAccessRequirementId', '')::uuid,
      COALESCE(NULLIF(p_requirement ->> 'source', ''), 'administrator'),
      COALESCE(NULLIF(p_requirement ->> 'reviewStatus', ''), 'confirmed'),
      COALESCE(NULLIF(p_requirement ->> 'displayOrder', '')::integer, 0), v_user_id, v_user_id
    ) RETURNING * INTO v_row;
  END IF;

  RETURN v_row;
END;
$$;

NOTIFY pgrst, 'reload schema';
