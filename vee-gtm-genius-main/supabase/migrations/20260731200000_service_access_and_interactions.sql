-- Service authoring layer for progressive access and rich Resident Experience
-- components. These requirements are reviewed in Service context and later
-- compiled into published runtime access policies and experience contracts.

CREATE TABLE IF NOT EXISTS public.autonomy_service_access_requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id uuid NOT NULL REFERENCES public.autonomy_services(id) ON DELETE CASCADE,
  procedure_id uuid REFERENCES public.service_area_procedures(id) ON DELETE CASCADE,
  connector_key text NOT NULL,
  dataset_key text,
  capability_key text NOT NULL,
  label text NOT NULL,
  description text NOT NULL DEFAULT '',
  runtime_scope text NOT NULL DEFAULT 'resident' CHECK (runtime_scope IN ('resident','procedure','staff','background')),
  availability text NOT NULL DEFAULT 'not_available' CHECK (availability IN ('available','available_filtered','human_only','not_available')),
  minimum_identity_assurance text NOT NULL DEFAULT 'I0',
  required_relationships text[] NOT NULL DEFAULT '{}',
  required_resource_bindings jsonb NOT NULL DEFAULT '[]'::jsonb,
  accepted_proof_methods text[] NOT NULL DEFAULT '{}',
  action_confirmation_required boolean NOT NULL DEFAULT false,
  permitted_output_fields text[] NOT NULL DEFAULT '{}',
  prohibited_output_fields text[] NOT NULL DEFAULT '{}',
  fallback text NOT NULL DEFAULT 'deny' CHECK (fallback IN ('continue_without','ask','step_up','human_review','deny')),
  purpose text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT 'suggested' CHECK (source IN ('suggested','administrator','policy','connector')),
  review_status text NOT NULL DEFAULT 'suggested' CHECK (review_status IN ('suggested','confirmed','needs_governance','rejected')),
  created_by text,
  updated_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(service_id, procedure_id, runtime_scope, connector_key, capability_key)
);

CREATE INDEX IF NOT EXISTS autonomy_service_access_service_idx
  ON public.autonomy_service_access_requirements(service_id, runtime_scope, review_status);

CREATE TABLE IF NOT EXISTS public.autonomy_service_interaction_requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id uuid NOT NULL REFERENCES public.autonomy_services(id) ON DELETE CASCADE,
  procedure_id uuid REFERENCES public.service_area_procedures(id) ON DELETE CASCADE,
  requirement_key text NOT NULL,
  component_key text NOT NULL,
  label text NOT NULL,
  purpose text NOT NULL DEFAULT '',
  semantic_fact_keys text[] NOT NULL DEFAULT '{}',
  supported_channels text[] NOT NULL DEFAULT '{}',
  required boolean NOT NULL DEFAULT false,
  skippable boolean NOT NULL DEFAULT true,
  configuration jsonb NOT NULL DEFAULT '{}'::jsonb,
  accessibility_fallback jsonb NOT NULL DEFAULT '{}'::jsonb,
  minimum_access_requirement_id uuid REFERENCES public.autonomy_service_access_requirements(id) ON DELETE SET NULL,
  source text NOT NULL DEFAULT 'suggested' CHECK (source IN ('suggested','administrator','policy','service_plan')),
  review_status text NOT NULL DEFAULT 'suggested' CHECK (review_status IN ('suggested','confirmed','needs_governance','rejected')),
  display_order integer NOT NULL DEFAULT 0,
  created_by text,
  updated_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(service_id, procedure_id, requirement_key)
);

CREATE INDEX IF NOT EXISTS autonomy_service_interactions_service_idx
  ON public.autonomy_service_interaction_requirements(service_id, display_order, review_status);

ALTER TABLE public.autonomy_service_access_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.autonomy_service_interaction_requirements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.autonomy_service_access_requirements FROM anon, authenticated;
REVOKE ALL ON public.autonomy_service_interaction_requirements FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_autonomy_service_experience_design(
  p_service_id uuid,
  p_user_id text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_service public.autonomy_services;
  v_result jsonb;
BEGIN
  SELECT * INTO v_service FROM public.autonomy_services WHERE id = p_service_id;
  IF v_service.id IS NULL OR NOT public.is_autonomy_service_member(v_service.organization_id, p_user_id) THEN
    RAISE EXCEPTION 'Service not found or not permitted' USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'accessRequirements', COALESCE((
      SELECT jsonb_agg(to_jsonb(ar) ORDER BY ar.created_at)
      FROM public.autonomy_service_access_requirements ar
      WHERE ar.service_id = p_service_id
    ), '[]'::jsonb),
    'interactionRequirements', COALESCE((
      SELECT jsonb_agg(to_jsonb(ir) ORDER BY ir.display_order, ir.created_at)
      FROM public.autonomy_service_interaction_requirements ir
      WHERE ir.service_id = p_service_id
    ), '[]'::jsonb),
    'authenticationMethods', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'methodKey', am.method_key,
        'label', am.label,
        'description', am.description,
        'strength', am.assurance_strength,
        'issuedClaims', am.issued_claims,
        'accessibilityRoutes', am.accessibility_routes
      ) ORDER BY am.label)
      FROM public.authentication_method_versions am
      WHERE am.organization_id = v_service.organization_id
        AND am.status = 'published'
        AND (cardinality(am.supported_service_areas) = 0 OR v_service.service_area_id = ANY(am.supported_service_areas))
    ), '[]'::jsonb)
  ) INTO v_result;

  RETURN v_result;
END;
$$;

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
  v_procedure_id uuid := NULLIF(p_requirement ->> 'procedureId', '')::uuid;
  v_connector text := COALESCE(NULLIF(p_requirement ->> 'connectorKey', ''), 'unknown');
  v_capability text := COALESCE(NULLIF(p_requirement ->> 'capabilityKey', ''), 'unknown');
  v_scope text := COALESCE(NULLIF(p_requirement ->> 'runtimeScope', ''), 'resident');
BEGIN
  SELECT * INTO v_service FROM public.autonomy_services WHERE id = p_service_id;
  IF v_service.id IS NULL OR NOT public.is_autonomy_service_member(v_service.organization_id, v_user_id) THEN
    RAISE EXCEPTION 'User is not permitted to configure access for this service' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.autonomy_service_access_requirements(
    service_id, procedure_id, connector_key, dataset_key, capability_key,
    label, description, runtime_scope, availability, minimum_identity_assurance,
    required_relationships, required_resource_bindings, accepted_proof_methods,
    action_confirmation_required, permitted_output_fields, prohibited_output_fields,
    fallback, purpose, source, review_status, created_by, updated_by
  ) VALUES (
    p_service_id,
    v_procedure_id,
    v_connector,
    NULLIF(p_requirement ->> 'datasetKey', ''),
    v_capability,
    COALESCE(NULLIF(p_requirement ->> 'label', ''), v_capability),
    COALESCE(p_requirement ->> 'description', ''),
    v_scope,
    COALESCE(NULLIF(p_requirement ->> 'availability', ''), 'not_available'),
    COALESCE(NULLIF(p_requirement ->> 'minimumIdentityAssurance', ''), 'I0'),
    ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_requirement -> 'requiredRelationships', '[]'::jsonb))),
    COALESCE(p_requirement -> 'requiredResourceBindings', '[]'::jsonb),
    ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_requirement -> 'acceptedProofMethods', '[]'::jsonb))),
    COALESCE((p_requirement ->> 'actionConfirmationRequired')::boolean, false),
    ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_requirement -> 'permittedOutputFields', '[]'::jsonb))),
    ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_requirement -> 'prohibitedOutputFields', '[]'::jsonb))),
    COALESCE(NULLIF(p_requirement ->> 'fallback', ''), 'deny'),
    COALESCE(p_requirement ->> 'purpose', ''),
    COALESCE(NULLIF(p_requirement ->> 'source', ''), 'administrator'),
    COALESCE(NULLIF(p_requirement ->> 'reviewStatus', ''), 'confirmed'),
    v_user_id,
    v_user_id
  )
  ON CONFLICT (service_id, procedure_id, runtime_scope, connector_key, capability_key)
  DO UPDATE SET
    dataset_key = EXCLUDED.dataset_key,
    label = EXCLUDED.label,
    description = EXCLUDED.description,
    availability = EXCLUDED.availability,
    minimum_identity_assurance = EXCLUDED.minimum_identity_assurance,
    required_relationships = EXCLUDED.required_relationships,
    required_resource_bindings = EXCLUDED.required_resource_bindings,
    accepted_proof_methods = EXCLUDED.accepted_proof_methods,
    action_confirmation_required = EXCLUDED.action_confirmation_required,
    permitted_output_fields = EXCLUDED.permitted_output_fields,
    prohibited_output_fields = EXCLUDED.prohibited_output_fields,
    fallback = EXCLUDED.fallback,
    purpose = EXCLUDED.purpose,
    source = EXCLUDED.source,
    review_status = EXCLUDED.review_status,
    updated_by = v_user_id,
    updated_at = now()
  RETURNING * INTO v_row;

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
  v_procedure_id uuid := NULLIF(p_requirement ->> 'procedureId', '')::uuid;
  v_key text := COALESCE(NULLIF(p_requirement ->> 'requirementKey', ''), 'interaction-' || gen_random_uuid()::text);
BEGIN
  SELECT * INTO v_service FROM public.autonomy_services WHERE id = p_service_id;
  IF v_service.id IS NULL OR NOT public.is_autonomy_service_member(v_service.organization_id, v_user_id) THEN
    RAISE EXCEPTION 'User is not permitted to configure interactions for this service' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.autonomy_service_interaction_requirements(
    service_id, procedure_id, requirement_key, component_key, label, purpose,
    semantic_fact_keys, supported_channels, required, skippable, configuration,
    accessibility_fallback, minimum_access_requirement_id, source, review_status,
    display_order, created_by, updated_by
  ) VALUES (
    p_service_id,
    v_procedure_id,
    v_key,
    COALESCE(NULLIF(p_requirement ->> 'componentKey', ''), 'free_text'),
    COALESCE(NULLIF(p_requirement ->> 'label', ''), 'Resident interaction'),
    COALESCE(p_requirement ->> 'purpose', ''),
    ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_requirement -> 'semanticFactKeys', '[]'::jsonb))),
    ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_requirement -> 'supportedChannels', '[]'::jsonb))),
    COALESCE((p_requirement ->> 'required')::boolean, false),
    COALESCE((p_requirement ->> 'skippable')::boolean, true),
    COALESCE(p_requirement -> 'configuration', '{}'::jsonb),
    COALESCE(p_requirement -> 'accessibilityFallback', '{}'::jsonb),
    NULLIF(p_requirement ->> 'minimumAccessRequirementId', '')::uuid,
    COALESCE(NULLIF(p_requirement ->> 'source', ''), 'administrator'),
    COALESCE(NULLIF(p_requirement ->> 'reviewStatus', ''), 'confirmed'),
    COALESCE(NULLIF(p_requirement ->> 'displayOrder', '')::integer, 0),
    v_user_id,
    v_user_id
  )
  ON CONFLICT (service_id, procedure_id, requirement_key)
  DO UPDATE SET
    component_key = EXCLUDED.component_key,
    label = EXCLUDED.label,
    purpose = EXCLUDED.purpose,
    semantic_fact_keys = EXCLUDED.semantic_fact_keys,
    supported_channels = EXCLUDED.supported_channels,
    required = EXCLUDED.required,
    skippable = EXCLUDED.skippable,
    configuration = EXCLUDED.configuration,
    accessibility_fallback = EXCLUDED.accessibility_fallback,
    minimum_access_requirement_id = EXCLUDED.minimum_access_requirement_id,
    source = EXCLUDED.source,
    review_status = EXCLUDED.review_status,
    display_order = EXCLUDED.display_order,
    updated_by = v_user_id,
    updated_at = now()
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_autonomy_service_experience_requirement(
  p_kind text,
  p_id uuid,
  p_user_id text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_service public.autonomy_services;
BEGIN
  IF p_kind = 'access' THEN
    SELECT s.* INTO v_service FROM public.autonomy_services s
    JOIN public.autonomy_service_access_requirements r ON r.service_id = s.id
    WHERE r.id = p_id;
  ELSIF p_kind = 'interaction' THEN
    SELECT s.* INTO v_service FROM public.autonomy_services s
    JOIN public.autonomy_service_interaction_requirements r ON r.service_id = s.id
    WHERE r.id = p_id;
  ELSE
    RAISE EXCEPTION 'Unsupported requirement kind';
  END IF;

  IF v_service.id IS NULL OR NOT public.is_autonomy_service_member(v_service.organization_id, v_user_id) THEN
    RAISE EXCEPTION 'User is not permitted to remove this requirement' USING ERRCODE = '42501';
  END IF;

  IF p_kind = 'access' THEN DELETE FROM public.autonomy_service_access_requirements WHERE id = p_id;
  ELSE DELETE FROM public.autonomy_service_interaction_requirements WHERE id = p_id;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_autonomy_service_experience_design(uuid, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.upsert_autonomy_service_access_requirement(uuid, jsonb, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.upsert_autonomy_service_interaction_requirement(uuid, jsonb, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.delete_autonomy_service_experience_requirement(text, uuid, text) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
