DO $do$
DECLARE
  v_def text;
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO v_def
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'build_autonomy_service_release_snapshot_v1';

  IF v_def IS NULL THEN
    RAISE EXCEPTION 'build_autonomy_service_release_snapshot_v1 not found';
  END IF;

  v_def := replace(v_def, 'pic.contract_hash', 'pic.checksum');
  v_def := replace(v_def, 'pic.policy_pack_version', '(pic.contract #>> ''{_pinning,policyPackVersion}'')');
  v_def := replace(v_def, 'pic.policy_pack_id', '(pic.contract #>> ''{_pinning,policyPackId}'')');
  v_def := replace(v_def, 'pic.decision_model_version', '(pic.contract #>> ''{_pinning,decisionModelVersion}'')');
  v_def := replace(v_def, 'pic.decision_model_id', '(pic.contract #>> ''{_pinning,decisionModelId}'')');
  v_def := replace(v_def, 'pic.model_hash', '(pic.contract #>> ''{_pinning,modelHash}'')');
  v_def := replace(v_def, 'pic.published_at', 'pic.approved_at');

  EXECUTE v_def;
END
$do$;