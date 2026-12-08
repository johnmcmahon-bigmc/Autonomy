-- Service Authoring v2 / Slice A
-- Give Service Architect the linked Procedure invocation contract rather than
-- only Procedure display metadata. This keeps the Procedure input/output
-- contract upstream of Service Designer and Resident Experience generation.

CREATE OR REPLACE FUNCTION public.get_autonomy_service_builder_context(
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
    'service', to_jsonb(v_service),
    'service_area', to_jsonb(sa),
    'sources', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', kd.id,
        'title', kd.title,
        'document_type', kd.document_type,
        'source_publisher', kd.source_publisher,
        'binding_status', kd.binding_status,
        'indexing_status', kd.indexing_status,
        'applicability', sl.applicability,
        'effective_from', kd.effective_from,
        'effective_to', kd.effective_to
      ) ORDER BY kd.authority_level DESC, kd.created_at)
      FROM public.autonomy_service_source_links sl
      JOIN public.knowledge_documents kd ON kd.id = sl.knowledge_document_id
      WHERE sl.service_id = v_service.id
    ), '[]'::jsonb),
    'systems', COALESCE((
      SELECT jsonb_agg(to_jsonb(ss) ORDER BY ss.created_at)
      FROM public.autonomy_service_systems ss
      WHERE ss.service_id = v_service.id
    ), '[]'::jsonb),
    'decisions', COALESCE((
      SELECT jsonb_agg(to_jsonb(d) ORDER BY d.created_at)
      FROM public.autonomy_service_decisions d
      WHERE d.service_id = v_service.id AND d.status <> 'superseded'
    ), '[]'::jsonb),
    'procedures', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', p.id,
        'procedure_key', p.procedure_key,
        'star_definition_id', p.star_definition_id,
        'name', sd.name,
        'description', sd.description,
        'status', p.status,
        'purpose', sp.purpose,
        'is_primary', sp.is_primary,
        'invocation_contract', CASE
          WHEN pic.id IS NULL THEN NULL
          ELSE jsonb_build_object(
            'id', pic.id,
            'version', pic.version,
            'status', pic.status,
            'checksum', pic.checksum,
            'contract', pic.contract
          )
        END
      ) ORDER BY sp.display_order)
      FROM public.autonomy_service_procedures sp
      JOIN public.service_area_procedures p ON p.id = sp.procedure_id
      LEFT JOIN public.star_definitions sd ON sd.id = p.star_definition_id
      LEFT JOIN LATERAL (
        SELECT c.id, c.version, c.status, c.checksum, c.contract
        FROM public.procedure_invocation_contracts c
        WHERE c.service_area_procedure_id = p.id
        ORDER BY
          CASE c.status
            WHEN 'published' THEN 0
            WHEN 'review' THEN 1
            WHEN 'draft' THEN 2
            ELSE 3
          END,
          c.version DESC
        LIMIT 1
      ) pic ON true
      WHERE sp.service_id = v_service.id
    ), '[]'::jsonb),
    'latest_generation', (
      SELECT to_jsonb(gr)
      FROM public.autonomy_service_generation_runs gr
      WHERE gr.service_id = v_service.id
      ORDER BY gr.created_at DESC
      LIMIT 1
    )
  ) INTO v_result
  FROM public.service_areas sa
  WHERE sa.id = v_service.service_area_id;

  RETURN v_result;
END;
$$;

COMMENT ON FUNCTION public.get_autonomy_service_builder_context(uuid, text) IS
  'Returns Service Authoring context including linked Procedure invocation contracts for deterministic Service Architect input reasoning.';

GRANT EXECUTE ON FUNCTION public.get_autonomy_service_builder_context(uuid, text)
  TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
