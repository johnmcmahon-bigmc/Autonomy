DO $repair$
DECLARE
  v_definition text;
  v_old text := 'ORDER BY d.version DESC';
  v_new text := 'ORDER BY d.published_at DESC NULLS LAST, d.updated_at DESC, d.created_at DESC';
BEGIN
  SELECT pg_get_functiondef('public.build_autonomy_service_release_snapshot(uuid,text)'::regprocedure)
  INTO v_definition;

  IF v_definition IS NULL THEN
    RAISE EXCEPTION 'build_autonomy_service_release_snapshot(uuid,text) not found';
  END IF;

  IF position(v_old IN v_definition) = 0 THEN
    IF position(v_new IN v_definition) = 0 THEN
      RAISE EXCEPTION 'Expected Resident Experience ordering was not found; function has drifted';
    END IF;
  ELSE
    v_definition := replace(v_definition, v_old, v_new);
    EXECUTE v_definition;
  END IF;

  SELECT pg_get_functiondef('public.build_autonomy_service_release_snapshot(uuid,text)'::regprocedure)
  INTO v_definition;

  IF position(v_old IN v_definition) > 0 OR position(v_new IN v_definition) = 0 THEN
    RAISE EXCEPTION 'Resident Experience ordering repair did not apply correctly';
  END IF;
END
$repair$;