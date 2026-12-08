CREATE OR REPLACE FUNCTION public.prepare_autonomy_service_preview(p_service_id uuid, p_user_id text, p_release_name text DEFAULT NULL::text)
 RETURNS autonomy_service_releases
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;