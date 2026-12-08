-- Publish confirmed Service authoring requirements into the deterministic
-- runtime capability access registry. Service and procedure scope are added
-- so the same connector capability may have different requirements in
-- different public services without granting blanket entitlement.

ALTER TABLE public.runtime_capability_access_policies
  ADD COLUMN IF NOT EXISTS autonomy_service_id uuid REFERENCES public.autonomy_services(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS procedure_id uuid REFERENCES public.service_area_procedures(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS source_requirement_id uuid REFERENCES public.autonomy_service_access_requirements(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS action_confirmation_required boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS runtime_access_policy_service_scope_idx
  ON public.runtime_capability_access_policies(
    organization_id,
    service_area_id,
    autonomy_service_id,
    procedure_id,
    connector_key,
    dataset_key,
    capability_key,
    status,
    version DESC
  );
CREATE INDEX IF NOT EXISTS runtime_access_policy_source_requirement_idx
  ON public.runtime_capability_access_policies(source_requirement_id, status, version DESC);

ALTER TABLE public.runtime_capability_access_audit
  ADD COLUMN IF NOT EXISTS autonomy_service_id uuid REFERENCES public.autonomy_services(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS procedure_id uuid REFERENCES public.service_area_procedures(id) ON DELETE SET NULL;

ALTER TABLE public.autonomy_service_access_requirements
  ADD COLUMN IF NOT EXISTS published_policy_id uuid REFERENCES public.runtime_capability_access_policies(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS published_at timestamptz;

CREATE OR REPLACE FUNCTION public.publish_autonomy_service_access_policies(
  p_service_id uuid,
  p_user_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_service public.autonomy_services;
  v_requirement public.autonomy_service_access_requirements;
  v_policy public.runtime_capability_access_policies;
  v_version integer;
  v_count integer := 0;
  v_policy_ids jsonb := '[]'::jsonb;
  v_warnings jsonb := '[]'::jsonb;
  v_scopes text[];
  v_effect text;
BEGIN
  SELECT * INTO v_service FROM public.autonomy_services WHERE id = p_service_id;
  IF v_service.id IS NULL OR NOT public.is_autonomy_service_member(v_service.organization_id, v_user_id) THEN
    RAISE EXCEPTION 'Service not found or not permitted' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.workspace_role_assignments wra
    WHERE wra.organization_id = v_service.organization_id
      AND wra.user_id = v_user_id
      AND wra.role IN ('owner'::public.workspace_role, 'admin'::public.workspace_role)
  ) THEN
    RAISE EXCEPTION 'Workspace owner or administrator permission is required to publish runtime access rules'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.autonomy_service_access_requirements ar
    WHERE ar.service_id = p_service_id AND ar.review_status = 'confirmed'
  ) THEN
    RAISE EXCEPTION 'Confirm at least one Service access requirement before publication';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('autonomy-service-access:' || p_service_id::text));

  FOR v_requirement IN
    SELECT *
    FROM public.autonomy_service_access_requirements ar
    WHERE ar.service_id = p_service_id
      AND ar.review_status = 'confirmed'
    ORDER BY ar.procedure_id NULLS FIRST, ar.connector_key, ar.capability_key
  LOOP
    IF (
      v_requirement.minimum_identity_assurance <> 'I0'
      OR cardinality(v_requirement.required_relationships) > 0
      OR jsonb_array_length(v_requirement.required_resource_bindings) > 0
      OR v_requirement.action_confirmation_required
    ) AND cardinality(v_requirement.accepted_proof_methods) = 0 THEN
      v_warnings := v_warnings || jsonb_build_array(jsonb_build_object(
        'requirementId', v_requirement.id,
        'capabilityKey', v_requirement.capability_key,
        'message', 'Protected capability has no accepted proof method. Runtime will return step-up but no automatic method can be offered.'
      ));
    END IF;

    v_scopes := CASE v_requirement.runtime_scope
      WHEN 'resident' THEN ARRAY['resident_experience']::text[]
      WHEN 'procedure' THEN ARRAY['procedure']::text[]
      WHEN 'staff' THEN ARRAY['staff']::text[]
      WHEN 'background' THEN ARRAY['background']::text[]
      ELSE ARRAY['resident_experience']::text[]
    END;

    v_effect := CASE v_requirement.availability
      WHEN 'available' THEN 'allow'
      WHEN 'available_filtered' THEN 'allow_filtered'
      WHEN 'human_only' THEN 'human_only'
      ELSE 'deny'
    END;

    UPDATE public.runtime_capability_access_policies
    SET status = 'superseded'
    WHERE organization_id = v_service.organization_id
      AND service_area_id IS NOT DISTINCT FROM v_service.service_area_id
      AND autonomy_service_id IS NOT DISTINCT FROM p_service_id
      AND procedure_id IS NOT DISTINCT FROM v_requirement.procedure_id
      AND connector_key IS NOT DISTINCT FROM v_requirement.connector_key
      AND dataset_key IS NOT DISTINCT FROM v_requirement.dataset_key
      AND capability_key IS NOT DISTINCT FROM v_requirement.capability_key
      AND status IN ('draft','review','published');

    SELECT COALESCE(max(version), 0) + 1 INTO v_version
    FROM public.runtime_capability_access_policies
    WHERE organization_id = v_service.organization_id
      AND service_area_id IS NOT DISTINCT FROM v_service.service_area_id
      AND connector_key IS NOT DISTINCT FROM v_requirement.connector_key
      AND dataset_key IS NOT DISTINCT FROM v_requirement.dataset_key
      AND capability_key IS NOT DISTINCT FROM v_requirement.capability_key;

    INSERT INTO public.runtime_capability_access_policies(
      organization_id,
      service_area_id,
      autonomy_service_id,
      procedure_id,
      source_requirement_id,
      connector_key,
      dataset_key,
      capability_key,
      version,
      status,
      runtime_scopes,
      effect,
      minimum_identity_assurance,
      required_relationships,
      required_resource_bindings,
      accepted_proof_methods,
      permitted_input_fields,
      permitted_output_fields,
      prohibited_output_fields,
      action_confirmation_required,
      fallback,
      purpose,
      owner_role,
      created_by,
      published_by,
      published_at
    ) VALUES (
      v_service.organization_id,
      v_service.service_area_id,
      p_service_id,
      v_requirement.procedure_id,
      v_requirement.id,
      NULLIF(v_requirement.connector_key, 'unknown'),
      v_requirement.dataset_key,
      NULLIF(v_requirement.capability_key, 'unknown'),
      v_version,
      'published',
      v_scopes,
      v_effect,
      v_requirement.minimum_identity_assurance,
      v_requirement.required_relationships,
      v_requirement.required_resource_bindings,
      v_requirement.accepted_proof_methods,
      '{}',
      v_requirement.permitted_output_fields,
      v_requirement.prohibited_output_fields,
      v_requirement.action_confirmation_required,
      v_requirement.fallback,
      COALESCE(NULLIF(v_requirement.purpose, ''), v_requirement.description),
      COALESCE(NULLIF(v_service.owner_role, ''), 'Service owner'),
      v_user_id,
      v_user_id,
      now()
    ) RETURNING * INTO v_policy;

    UPDATE public.autonomy_service_access_requirements
    SET published_policy_id = v_policy.id,
        published_at = v_policy.published_at,
        updated_by = v_user_id,
        updated_at = now()
    WHERE id = v_requirement.id;

    v_count := v_count + 1;
    v_policy_ids := v_policy_ids || to_jsonb(v_policy.id::text);
  END LOOP;

  UPDATE public.autonomy_services
  SET updated_by = v_user_id, updated_at = now()
  WHERE id = p_service_id;

  RETURN jsonb_build_object(
    'serviceId', p_service_id,
    'published', v_count,
    'policyIds', v_policy_ids,
    'warnings', v_warnings,
    'publishedAt', now()
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.publish_autonomy_service_access_policies(uuid, text)
  TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
