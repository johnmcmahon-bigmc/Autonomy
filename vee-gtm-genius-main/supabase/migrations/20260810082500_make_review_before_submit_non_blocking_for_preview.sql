-- Review-before-submit is a Resident Experience presentation affordance, not a
-- semantic acquisition requirement or an operational capability. It must never
-- prevent a Service from compiling to Preview.
--
-- Why this forward repair exists:
-- `reviewBeforeSubmit` evolved from a boolean into a structured object such as
-- { enabled, title, introduction, confirmLabel, editLabel, sections }. The
-- Service Authoring v2 core snapshot validator still contained a historical
-- cast of the whole JSON value to boolean. A compatibility migration exists,
-- but it was introduced later with an earlier migration version, so an
-- environment that had already advanced beyond that version can legitimately
-- still have the old function body. This migration has a new forward-only
-- version and repairs either database state.
--
-- It also removes non-recorded review/submit controls from the semantic fact
-- boundary. A UI control such as "I confirm the information is accurate and I
-- wish to submit" must not coexist as a required Procedure input when the
-- journey already has reviewBeforeSubmit. Explicit legal declarations and
-- attestations remain facts when marked as such.

CREATE OR REPLACE FUNCTION public.resident_review_before_submit_enabled(p_review jsonb)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_review IS NULL OR p_review = 'null'::jsonb THEN true
    WHEN jsonb_typeof(p_review) = 'object' THEN
      CASE lower(COALESCE(p_review ->> 'enabled', 'true'))
        WHEN 'false' THEN false
        WHEN 'f' THEN false
        WHEN '0' THEN false
        WHEN 'no' THEN false
        WHEN 'off' THEN false
        ELSE true
      END
    WHEN jsonb_typeof(p_review) = 'boolean' THEN (p_review #>> '{}')::boolean
    ELSE true
  END;
$$;

COMMENT ON FUNCTION public.resident_review_before_submit_enabled(jsonb) IS
  'Compatibility normaliser for legacy boolean and current object reviewBeforeSubmit values. Preview does not use this presentation affordance as a release gate.';

CREATE OR REPLACE FUNCTION public._resident_experience_is_review_control_fact(p_fact jsonb)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_role text := lower(COALESCE(
    p_fact ->> 'semanticRole',
    p_fact ->> 'semantic_role',
    p_fact ->> 'factRole',
    p_fact ->> 'fact_role',
    p_fact ->> 'role',
    p_fact ->> 'kind',
    ''
  ));
  v_key text := lower(COALESCE(p_fact ->> 'key', ''));
  v_label text := lower(COALESCE(
    p_fact ->> 'label',
    p_fact ->> 'question',
    p_fact ->> 'description',
    p_fact ->> 'purpose',
    p_fact ->> 'rationale',
    ''
  ));
BEGIN
  -- A deliberately recorded declaration is business data/evidence, not UI.
  IF COALESCE((p_fact ->> 'recordAsFact')::boolean, false)
     OR COALESCE((p_fact ->> 'record_as_fact')::boolean, false)
     OR v_role IN ('attestation', 'declaration', 'legal_attestation', 'legal_declaration') THEN
    RETURN false;
  END IF;

  IF v_role IN ('review', 'review_before_submit', 'review_and_submit', 'submission_action', 'submit_action') THEN
    RETURN true;
  END IF;

  IF v_key ~ '(^|\.)(review_(before_submit|confirmation|acknowledgement|acknowledgment)|submission_(confirmation|confirmed|acknowledgement|acknowledgment)|submit_(confirmation|confirmed)|confirm_submission)(\.|$)' THEN
    RETURN true;
  END IF;

  RETURN (
    v_label ~ '(confirm|confirmation).*(information|details).*(correct|accurate).*submit'
    OR v_label ~ '(review|check).*before.*submit'
    OR v_label ~ 'wish to submit'
  );
END;
$$;

COMMENT ON FUNCTION public._resident_experience_is_review_control_fact(jsonb) IS
  'Identifies non-recorded review/submit UI controls that must not become semantic Procedure inputs. Explicit declarations/attestations are preserved.';

-- Re-state current-contract normalisation with the review-control rule included.
-- This is what makes existing Housing Complaints drafts self-heal on Check again
-- without requiring the author to rebuild the Resident Experience.
CREATE OR REPLACE FUNCTION public._resident_experience_current_contract(
  p_contract jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_contract jsonb := COALESCE(p_contract, '{}'::jsonb);
  v_facts jsonb := '[]'::jsonb;
  v_normalised jsonb := '[]'::jsonb;
  v_fact jsonb;
  v_mode text;
  v_capability text;
  v_sources integer;
BEGIN
  v_facts := COALESCE(
    v_contract #> '{interactionPlan,facts}',
    v_contract -> 'requiredFacts',
    '[]'::jsonb
  );

  IF jsonb_typeof(v_facts) <> 'array' THEN
    RETURN v_contract;
  END IF;

  FOR v_fact IN SELECT value FROM jsonb_array_elements(v_facts)
  LOOP
    -- Review/submit controls are rendered from interactionPlan.reviewBeforeSubmit
    -- and are not part of the semantic submission payload.
    IF public._resident_experience_is_review_control_fact(v_fact) THEN
      CONTINUE;
    END IF;

    v_mode := lower(COALESCE(v_fact #>> '{acquisition,mode}', ''));
    v_capability := trim(COALESCE(v_fact #>> '{acquisition,capabilityId}', ''));
    v_sources := CASE
      WHEN jsonb_typeof(v_fact -> 'connectorSources') = 'array'
        THEN jsonb_array_length(v_fact -> 'connectorSources')
      ELSE 0
    END;

    -- `confirm` means retrieve-and-confirm only when a retrieval source exists.
    -- Otherwise this is resident input and must not demand a connector.
    IF v_mode = 'confirm'
       AND v_capability = ''
       AND v_sources = 0
       AND COALESCE((v_fact ->> 'residentCanKnow')::boolean, true) THEN
      v_fact := jsonb_set(v_fact, '{acquisition,mode}', '"ask"'::jsonb, true);
      v_fact := jsonb_set(v_fact, '{residentAskable}', 'true'::jsonb, true);
    END IF;

    -- Explicit exclusion must actually remove the item from the required
    -- submission boundary. Leaving blocking=true makes deletion self-blocking.
    IF v_mode IN ('not_required', 'excluded') THEN
      v_fact := jsonb_set(v_fact, '{blocking}', 'false'::jsonb, true);
      v_fact := jsonb_set(v_fact, '{residentAskable}', 'false'::jsonb, true);
    END IF;

    v_normalised := v_normalised || jsonb_build_array(v_fact);
  END LOOP;

  v_contract := jsonb_set(v_contract, '{requiredFacts}', v_normalised, true);
  v_contract := jsonb_set(
    v_contract,
    '{interactionPlan}',
    COALESCE(v_contract -> 'interactionPlan', '{}'::jsonb),
    true
  );
  v_contract := jsonb_set(v_contract, '{interactionPlan,facts}', v_normalised, true);

  RETURN v_contract;
END;
$$;

-- Repair the historical v2 core validator itself. This is required even though
-- the current outer snapshot wrapper filters Preview blockers, because the core
-- must return before the wrapper can filter anything. Replace both known forms:
-- the original unsafe cast and the later compatibility-helper expression.
DO $patch_core$
DECLARE
  v_definition text;
  v_original text;
  v_old_expression text := $old$COALESCE((v_contract #>> '{interactionPlan,reviewBeforeSubmit}')::boolean, true)$old$;
  v_helper_expression text := $helper$public.resident_review_before_submit_enabled(v_contract #> '{interactionPlan,reviewBeforeSubmit}')$helper$;
BEGIN
  SELECT pg_get_functiondef('public.build_autonomy_service_release_snapshot_v2_core(uuid,text)'::regprocedure)
  INTO v_definition;
  v_original := v_definition;

  -- The enclosing legacy condition is `IF <expression> = false THEN ...`.
  -- Substituting TRUE leaves that branch permanently unreachable without
  -- rewriting the rest of the immutable snapshot compiler.
  v_definition := replace(v_definition, v_old_expression, 'true');
  v_definition := replace(v_definition, v_helper_expression, 'true');

  IF v_definition IS DISTINCT FROM v_original THEN
    EXECUTE v_definition;
  END IF;

  SELECT pg_get_functiondef('public.build_autonomy_service_release_snapshot_v2_core(uuid,text)'::regprocedure)
  INTO v_definition;

  IF position(v_old_expression IN v_definition) > 0
     OR position(v_helper_expression IN v_definition) > 0 THEN
    RAISE EXCEPTION 'Preview core still treats reviewBeforeSubmit as a release gate';
  END IF;
END
$patch_core$;

-- Defence in depth: if a future/core compatibility path still emits the old
-- review_boundary diagnostic, the current Preview wrapper treats it as
-- non-blocking. This does not affect Live publication policy.
DO $patch_wrapper$
DECLARE
  v_definition text;
  v_old_filter text := $old$'access_policies',
    'service_design_readiness',
    'resident_readiness'
  );$old$;
  v_new_filter text := $new$'access_policies',
    'service_design_readiness',
    'resident_readiness',
    'review_boundary'
  );$new$;
BEGIN
  SELECT pg_get_functiondef('public.build_autonomy_service_release_snapshot(uuid,text)'::regprocedure)
  INTO v_definition;

  IF position(v_new_filter IN v_definition) = 0
     AND position(v_old_filter IN v_definition) > 0 THEN
    v_definition := replace(v_definition, v_old_filter, v_new_filter);
    EXECUTE v_definition;
  END IF;
END
$patch_wrapper$;

-- Migration-time regression assertions. The exact object and redundant
-- submission-control fact shown in the current Housing Complaints flow must be
-- accepted and normalised without a Preview blocker.
DO $assertions$
DECLARE
  v_definition text;
  v_unsafe_cast text := $needle$#>> '{interactionPlan,reviewBeforeSubmit}')::boolean$needle$;
  v_contract jsonb;
BEGIN
  IF public.resident_review_before_submit_enabled(
    '{"title":"Check your complaint before submitting","enabled":true,"sections":[],"editLabel":"Change answers","confirmLabel":"Submit","introduction":"Please review the information you have provided."}'::jsonb
  ) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Structured reviewBeforeSubmit contract was not accepted';
  END IF;

  IF public.resident_review_before_submit_enabled('true'::jsonb) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Legacy boolean reviewBeforeSubmit=true was not accepted';
  END IF;

  IF public.resident_review_before_submit_enabled(NULL) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Missing reviewBeforeSubmit must remain Preview-compatible';
  END IF;

  v_contract := public._resident_experience_current_contract(
    '{"requiredFacts":[{"key":"complaint.submission_confirmed","label":"I confirm that the information I have provided is accurate and I wish to submit this complaint.","blocking":true,"residentAskable":true,"acquisition":{"mode":"ask"}}],"interactionPlan":{"facts":[{"key":"complaint.submission_confirmed","label":"I confirm that the information I have provided is accurate and I wish to submit this complaint.","blocking":true,"residentAskable":true,"acquisition":{"mode":"ask"}}],"reviewBeforeSubmit":{"enabled":true,"title":"Check your complaint before submitting"}}}'::jsonb
  );
  IF jsonb_array_length(v_contract #> '{interactionPlan,facts}') <> 0 THEN
    RAISE EXCEPTION 'Review/submit control was not removed from semantic submission facts';
  END IF;

  SELECT pg_get_functiondef('public.build_autonomy_service_release_snapshot_v2_core(uuid,text)'::regprocedure)
  INTO v_definition;
  IF position(v_unsafe_cast IN v_definition) > 0 THEN
    RAISE EXCEPTION 'Unsafe whole-object reviewBeforeSubmit boolean cast remains in Preview core';
  END IF;
END
$assertions$;

GRANT EXECUTE ON FUNCTION public.resident_review_before_submit_enabled(jsonb)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public._resident_experience_is_review_control_fact(jsonb)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public._resident_experience_current_contract(jsonb)
  TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
