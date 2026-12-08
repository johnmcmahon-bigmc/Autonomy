-- Require a policy pack to have at least one readable linked passage before an
-- AI service-blueprint run is queued. knowledge_documents.indexing_status can
-- be 'indexed' even when chunk creation or document linkage failed; the old
-- readiness check therefore allowed a run that could only end with a generic
-- "no source-supported controls" error.

CREATE OR REPLACE FUNCTION public.start_policy_pack_analysis(
  p_policy_pack_id uuid,
  p_user_id text,
  p_force boolean DEFAULT false
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_pack public.policy_packs%ROWTYPE;
  v_hash text;
  v_source_count integer;
  v_readable_source_count integer;
  v_existing uuid;
  v_run_id uuid;
BEGIN
  SELECT * INTO v_pack
  FROM public.policy_packs
  WHERE id = p_policy_pack_id;

  IF v_pack.id IS NULL THEN
    RAISE EXCEPTION 'Policy pack not found' USING ERRCODE = '42704';
  END IF;

  PERFORM public._policy_pack_assert_member(v_pack.service_area_id, p_user_id);

  IF v_pack.status NOT IN ('draft','review') THEN
    RAISE EXCEPTION 'Create a new draft version before analysing a % pack', v_pack.status
      USING ERRCODE = '55000';
  END IF;

  SELECT count(*)::integer,
         encode(digest(convert_to(COALESCE(string_agg(
           concat_ws('|', kd.id::text, COALESCE(kd.checksum, ''), kd.updated_at::text,
                     ppd.precedence::text, ppd.purpose),
           '||' ORDER BY ppd.precedence, kd.id
         ), ''), 'UTF8'), 'sha256'), 'hex')
  INTO v_source_count, v_hash
  FROM public.policy_pack_documents ppd
  JOIN public.knowledge_documents kd ON kd.id = ppd.knowledge_document_id
  WHERE ppd.policy_pack_id = p_policy_pack_id
    AND kd.indexing_status = 'indexed';

  IF v_source_count = 0 THEN
    RAISE EXCEPTION 'Add at least one indexed governed source before analysing'
      USING ERRCODE = '55000';
  END IF;

  SELECT count(DISTINCT kd.id)::integer
  INTO v_readable_source_count
  FROM public.policy_pack_documents ppd
  JOIN public.knowledge_documents kd ON kd.id = ppd.knowledge_document_id
  JOIN public.internal_knowledge_chunks ikc ON ikc.knowledge_document_id = kd.id
  WHERE ppd.policy_pack_id = p_policy_pack_id
    AND kd.indexing_status = 'indexed'
    AND length(trim(COALESCE(ikc.content, ''))) > 0;

  IF COALESCE(v_readable_source_count, 0) = 0 THEN
    RAISE EXCEPTION 'The governed sources are marked indexed but have no readable linked passages. Re-index the sources before analysing.'
      USING ERRCODE = '55000';
  END IF;

  IF NOT p_force THEN
    SELECT id INTO v_existing
    FROM public.policy_pack_analysis_runs
    WHERE policy_pack_id = p_policy_pack_id
      AND source_manifest_hash = v_hash
      AND status IN ('queued','running','completed')
    ORDER BY created_at DESC
    LIMIT 1;
    IF v_existing IS NOT NULL THEN RETURN v_existing; END IF;
  END IF;

  UPDATE public.policy_pack_analysis_runs
  SET status = 'superseded'
  WHERE policy_pack_id = p_policy_pack_id
    AND status IN ('queued','running');

  INSERT INTO public.policy_pack_analysis_runs(
    organization_id, service_area_id, policy_pack_id,
    source_manifest_hash, source_count, created_by,
    progress
  ) VALUES (
    v_pack.organization_id, v_pack.service_area_id, v_pack.id,
    v_hash, v_source_count, p_user_id,
    jsonb_build_object(
      'stage', 'queued',
      'completedSources', 0,
      'totalSources', v_source_count,
      'readableSources', v_readable_source_count
    )
  ) RETURNING id INTO v_run_id;

  RETURN v_run_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.start_policy_pack_analysis(uuid, text, boolean)
  TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
