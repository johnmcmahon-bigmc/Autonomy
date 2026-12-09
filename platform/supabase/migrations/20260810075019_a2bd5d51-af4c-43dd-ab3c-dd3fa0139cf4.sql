DO $migration$
DECLARE
  v_definition text;
  v_old text := $old$    IF COALESCE((v_contract #>> '{interactionPlan,reviewBeforeSubmit}')::boolean, true) = false THEN
      v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
        'key', 'review_boundary',
        'tab', 'resident',
        'procedureId', v_proc.procedure_id,
        'label', 'Add a review-before-submission boundary',
        'action', 'Consequential resident submissions must be reviewable before they enter the Procedure.'
      ));
    END IF;$old$;
  v_new text := $new$    IF public.resident_review_before_submit_enabled(v_contract #> '{interactionPlan,reviewBeforeSubmit}') = false THEN
      v_warnings := v_warnings || jsonb_build_array(jsonb_build_object(
        'key', 'review_boundary',
        'tab', 'resident',
        'procedureId', v_proc.procedure_id,
        'label', 'Add a review-before-submission boundary',
        'action', 'Recommended: consequential resident submissions should be reviewable before they enter the Procedure.'
      ));
    END IF;$new$;
BEGIN
  SELECT pg_get_functiondef('public.build_autonomy_service_release_snapshot_v2_core(uuid,text)'::regprocedure)
  INTO v_definition;

  IF position($probe$'key', 'review_boundary'$probe$ IN v_definition) = 0 THEN
    RAISE EXCEPTION 'Preview snapshot validator no longer contains a review_boundary check; migration requires review';
  END IF;

  IF position(v_new IN v_definition) > 0 THEN
    NULL;
  ELSIF position(v_old IN v_definition) = 0 THEN
    RAISE EXCEPTION 'review_boundary block does not match the expected source; migration requires review';
  ELSE
    v_definition := replace(v_definition, v_old, v_new);
    EXECUTE v_definition;
  END IF;
END
$migration$;

DO $assertions$
DECLARE
  v_definition text;
BEGIN
  SELECT pg_get_functiondef('public.build_autonomy_service_release_snapshot_v2_core(uuid,text)'::regprocedure)
  INTO v_definition;

  IF position($probe$v_blockers || jsonb_build_array(jsonb_build_object(
        'key', 'review_boundary'$probe$ IN v_definition) > 0 THEN
    RAISE EXCEPTION 'review_boundary is still emitted as a Preview blocker';
  END IF;

  IF position($probe$'key', 'review_boundary'$probe$ IN v_definition) = 0 THEN
    RAISE EXCEPTION 'review_boundary advisory warning was lost';
  END IF;
END
$assertions$;