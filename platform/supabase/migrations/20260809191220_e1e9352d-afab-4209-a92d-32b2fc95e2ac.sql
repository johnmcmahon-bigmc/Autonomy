DO $repair$
DECLARE
  v_definition text;
BEGIN
  SELECT pg_get_functiondef('public.prepare_autonomy_service_preview(uuid,text,text)'::regprocedure)
  INTO v_definition;
  v_definition := replace(
    v_definition,
    'ORDER BY d.updated_at DESC, d.created_at DESC',
    'ORDER BY d.updated_at DESC, d.created_at DESC, d.id DESC'
  );
  EXECUTE v_definition;

  SELECT pg_get_functiondef('public.build_autonomy_service_release_snapshot(uuid,text)'::regprocedure)
  INTO v_definition;
  v_definition := replace(
    v_definition,
    'ORDER BY d.published_at DESC NULLS LAST, d.updated_at DESC, d.created_at DESC',
    'ORDER BY d.published_at DESC NULLS LAST, d.updated_at DESC, d.created_at DESC, d.id DESC'
  );
  EXECUTE v_definition;

  SELECT pg_get_functiondef('public.build_autonomy_service_release_snapshot_v1(uuid,text)'::regprocedure)
  INTO v_definition;
  v_definition := replace(
    v_definition,
    'ORDER BY draft.published_at DESC NULLS LAST, draft.created_at DESC',
    'ORDER BY draft.published_at DESC NULLS LAST, draft.updated_at DESC, draft.created_at DESC, draft.id DESC'
  );
  EXECUTE v_definition;
END
$repair$;

DO $verify$
DECLARE
  v_prepare text;
  v_snapshot text;
  v_snapshot_v1 text;
BEGIN
  SELECT pg_get_functiondef('public.prepare_autonomy_service_preview(uuid,text,text)'::regprocedure) INTO v_prepare;
  SELECT pg_get_functiondef('public.build_autonomy_service_release_snapshot(uuid,text)'::regprocedure) INTO v_snapshot;
  SELECT pg_get_functiondef('public.build_autonomy_service_release_snapshot_v1(uuid,text)'::regprocedure) INTO v_snapshot_v1;

  IF position('d.version' IN v_prepare) > 0
     OR position('d.version' IN v_snapshot) > 0
     OR position('draft.version' IN v_snapshot_v1) > 0 THEN
    RAISE EXCEPTION 'A stale Resident Experience version reference remains in the Preview chain';
  END IF;

  IF position('d.updated_at DESC, d.created_at DESC, d.id DESC' IN v_prepare) = 0
     OR position('d.published_at DESC NULLS LAST, d.updated_at DESC, d.created_at DESC, d.id DESC' IN v_snapshot) = 0
     OR position('draft.published_at DESC NULLS LAST, draft.updated_at DESC, draft.created_at DESC, draft.id DESC' IN v_snapshot_v1) = 0 THEN
    RAISE EXCEPTION 'The Preview chain is not using deterministic Resident Experience ordering';
  END IF;
END
$verify$;