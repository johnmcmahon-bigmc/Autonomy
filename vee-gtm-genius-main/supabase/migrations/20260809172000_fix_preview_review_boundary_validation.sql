-- Fix Preview readiness validation for the current Resident Experience review config.
--
-- reviewBeforeSubmit is now a structured object, but the Service Authoring v2
-- release validator still casts the entire JSON value to boolean. That raises
-- `invalid input syntax for type boolean` before deterministic blockers can be
-- returned. Keep legacy boolean contracts compatible while validating the
-- current `{ enabled, ... }` shape.

CREATE OR REPLACE FUNCTION public.resident_review_before_submit_enabled(p_review jsonb)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_review IS NULL OR p_review = 'null'::jsonb THEN true
    WHEN jsonb_typeof(p_review) = 'object' THEN COALESCE(NULLIF(p_review ->> 'enabled', '')::boolean, false)
    WHEN jsonb_typeof(p_review) = 'boolean' THEN (p_review #>> '{}')::boolean
    ELSE false
  END;
$$;

COMMENT ON FUNCTION public.resident_review_before_submit_enabled(jsonb) IS
  'Normalises legacy boolean and current object reviewBeforeSubmit contracts for deterministic Preview validation.';

DO $migration$
DECLARE
  v_definition text;
  v_old text := $old$COALESCE((v_contract #>> '{interactionPlan,reviewBeforeSubmit}')::boolean, true)$old$;
  v_new text := $new$public.resident_review_before_submit_enabled(v_contract #> '{interactionPlan,reviewBeforeSubmit}')$new$;
BEGIN
  SELECT pg_get_functiondef('public.build_autonomy_service_release_snapshot(uuid,text)'::regprocedure)
  INTO v_definition;

  IF position(v_new IN v_definition) > 0 THEN
    -- Idempotent when a deployment tool retries this migration body.
    NULL;
  ELSIF position(v_old IN v_definition) = 0 THEN
    RAISE EXCEPTION 'Preview snapshot validator no longer contains the expected reviewBeforeSubmit expression; migration requires review';
  ELSE
    v_definition := replace(v_definition, v_old, v_new);
    EXECUTE v_definition;
  END IF;
END
$migration$;

-- Migration-time contract regression checks. These are schema assertions, not
-- showcase data, and fail deployment if either supported contract shape breaks.
DO $assertions$
BEGIN
  IF public.resident_review_before_submit_enabled('{"enabled":true,"title":"Review"}'::jsonb) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Object reviewBeforeSubmit enabled=true was not accepted';
  END IF;
  IF public.resident_review_before_submit_enabled('{"enabled":false}'::jsonb) IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'Object reviewBeforeSubmit enabled=false was not rejected';
  END IF;
  IF public.resident_review_before_submit_enabled('true'::jsonb) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Legacy boolean reviewBeforeSubmit=true was not accepted';
  END IF;
  IF public.resident_review_before_submit_enabled('false'::jsonb) IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'Legacy boolean reviewBeforeSubmit=false was not rejected';
  END IF;
  IF public.resident_review_before_submit_enabled(NULL) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Missing legacy reviewBeforeSubmit no longer preserves existing compatibility';
  END IF;
END
$assertions$;
