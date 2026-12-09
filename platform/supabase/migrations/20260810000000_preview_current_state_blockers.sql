-- Preview blockers must be deterministic, current-state and user-remediable.
--
-- Diagnosis of the sticky "2 deterministic blockers remain" pair
-- (resident_contract + resident_readiness):
--
-- 1. The service builder writes the Service Design plan's readiness.blocking
--    findings into every generated Resident Experience draft readiness_report
--    (client projection), alongside generation heuristics such as
--    journey_designer, safety_coverage, target_decisions and case_type.
-- 2. Those cached errors keep the draft in status 'review' forever: nothing
--    ever recomputes them, the strip list in
--    _resident_experience_current_readiness only removed fact-local keys, and
--    no authoring surface renders them — so there is nowhere to remedy them.
-- 3. With cached errors present, the Preview auto-publish path never publishes
--    the draft, so the v1 release snapshot emits BOTH resident_contract (no
--    published contract) and resident_readiness (no error-free published
--    draft) even though the Resident Experience tab shows nothing to fix.
--
-- Fix, consistent with the Service Authoring v2 principle that the release
-- snapshot deterministically validates the CURRENT contract:
--
-- a. _resident_experience_current_readiness now demotes every cached
--    non-fact-local blocking error to an advisory warning (tagged
--    demotedFrom) instead of preserving an unbounded set of generation-time
--    gates. Fact-local errors are still dropped because the Preview snapshot
--    revalidates the contract structure itself.
-- b. _refresh_resident_experience_draft_for_preview re-derives the two
--    deterministic publication invariants (resident label, fact identity)
--    from the current draft so they self-clear when fixed and the publisher
--    never has to raise on a draft the refresh green-lit.
-- c. prepare_autonomy_service_preview degrades an auto-publish failure into
--    deterministic snapshot blockers instead of failing the whole RPC.
-- d. build_autonomy_service_release_snapshot recomputes resident_readiness
--    from the current (filtered) reports and drops the confusing duplicate
--    when the real problem is only the missing published contract, which
--    resident_contract already describes. Demoted draft findings surface as
--    release warnings so they stay visible without blocking.

CREATE OR REPLACE FUNCTION public._resident_experience_current_readiness(
  p_readiness jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_report jsonb := COALESCE(p_readiness, '{}'::jsonb);
  v_warnings jsonb;
  v_item jsonb;
  v_key text;
BEGIN
  v_warnings := COALESCE(v_report -> 'warnings', '[]'::jsonb);
  IF jsonb_typeof(v_warnings) <> 'array' THEN
    v_warnings := '[]'::jsonb;
  END IF;

  IF jsonb_typeof(v_report -> 'errors') = 'array' THEN
    FOR v_item IN SELECT value FROM jsonb_array_elements(v_report -> 'errors')
    LOOP
      v_key := COALESCE(v_item ->> 'key', '');

      -- Fact-local generation findings: dropped, the Preview snapshot
      -- revalidates the current contract structure deterministically.
      IF v_key IN ('facts', 'blocking', 'procedure_input_mapping', 'procedure_input_source')
         OR v_key LIKE 'fact:%'
         OR v_key LIKE 'semantic_key:%'
         OR v_key LIKE 'duplicate:%'
         OR v_key LIKE 'resident_can_know:%'
         OR v_key LIKE 'wording:%'
         OR v_key LIKE 'purpose:%'
         OR v_key LIKE 'options:%'
         OR v_key LIKE 'assurance_duplicate:%' THEN
        CONTINUE;
      END IF;

      -- Everything else is a generation-time judgement (Service Design
      -- projection findings, journey heuristics). Keep it visible as an
      -- advisory, never as an unremediable gate.
      IF NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(v_warnings) w(value)
        WHERE COALESCE(w.value ->> 'key', '') = v_key
      ) THEN
        v_warnings := v_warnings || jsonb_build_array(
          v_item || jsonb_build_object('severity', 'warning', 'demotedFrom', 'blocking')
        );
      END IF;
    END LOOP;
  END IF;

  RETURN v_report || jsonb_build_object('errors', '[]'::jsonb, 'warnings', v_warnings);
END;
$$;

-- Deterministic publication invariants, mirrored from the publisher's own
-- exception checks so refresh and publish can never disagree.
CREATE OR REPLACE FUNCTION public._resident_experience_deterministic_errors(
  p_contract jsonb,
  p_presentation jsonb
)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT '[]'::jsonb
        || CASE WHEN length(trim(COALESCE(p_presentation ->> 'residentLabel', ''))) = 0
           THEN jsonb_build_array(jsonb_build_object(
             'key', 'resident_label',
             'severity', 'blocking',
             'label', 'Add a resident-facing service label.',
             'action', 'Name this Service for residents, then check Preview readiness again.'
           ))
           ELSE '[]'::jsonb END
        || CASE WHEN EXISTS (
             SELECT 1
             FROM jsonb_array_elements(
               COALESCE(p_contract #> '{interactionPlan,facts}', p_contract -> 'requiredFacts', '[]'::jsonb)
             ) fact(value)
             WHERE length(trim(COALESCE(fact.value ->> 'key', ''))) = 0
                OR (COALESCE((fact.value ->> 'residentAskable')::boolean, true)
                    AND length(trim(COALESCE(fact.value ->> 'label', ''))) = 0)
           )
           THEN jsonb_build_array(jsonb_build_object(
             'key', 'fact_identity',
             'severity', 'blocking',
             'label', 'Every resident question needs a semantic key and label.',
             'action', 'Complete or remove the affected journey step.'
           ))
           ELSE '[]'::jsonb END
    ),
    '[]'::jsonb
  );
$$;

CREATE OR REPLACE FUNCTION public._refresh_resident_experience_draft_for_preview(
  p_draft_id uuid,
  p_user_id text
)
RETURNS public.resident_experience_drafts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_draft public.resident_experience_drafts%ROWTYPE;
  v_contract jsonb;
  v_readiness jsonb;
  v_information_plan jsonb := '[]'::jsonb;
  v_fact jsonb;
  v_hash text;
BEGIN
  SELECT * INTO v_draft
  FROM public.resident_experience_drafts
  WHERE id = p_draft_id
  FOR UPDATE;

  IF v_draft.id IS NULL THEN
    RAISE EXCEPTION 'Resident Experience draft not found' USING ERRCODE = '42704';
  END IF;

  PERFORM 1
  FROM public._resident_experience_assert_member(v_draft.service_area_procedure_id, p_user_id);

  v_contract := public._resident_experience_current_contract(v_draft.contract);
  v_readiness := public._resident_experience_current_readiness(v_draft.readiness_report);
  v_readiness := jsonb_set(
    v_readiness,
    '{errors}',
    public._resident_experience_deterministic_errors(v_contract, v_draft.presentation),
    true
  );

  FOR v_fact IN
    SELECT value
    FROM jsonb_array_elements(COALESCE(v_contract #> '{interactionPlan,facts}', '[]'::jsonb))
  LOOP
    v_information_plan := v_information_plan || jsonb_build_array(jsonb_build_object(
      'key', v_fact ->> 'key',
      'label', v_fact ->> 'label',
      'valueType', COALESCE(v_fact ->> 'valueType', 'text'),
      'stage', COALESCE(v_fact ->> 'stage', 'post_assurance'),
      'acquisition', COALESCE(v_fact #>> '{acquisition,mode}', CASE WHEN COALESCE((v_fact ->> 'residentAskable')::boolean, true) THEN 'ask' ELSE 'staff' END),
      'capabilityId', NULLIF(v_fact #>> '{acquisition,capabilityId}', ''),
      'fallback', NULLIF(v_fact #>> '{acquisition,fallback}', ''),
      'residentAskable', COALESCE((v_fact ->> 'residentAskable')::boolean, true),
      'required', COALESCE((v_fact ->> 'blocking')::boolean, true),
      'sensitive', COALESCE((v_fact ->> 'sensitive')::boolean, false),
      'decisionUses', COALESCE(v_fact -> 'decisionUses', '[]'::jsonb),
      'caseMappings', COALESCE(v_fact -> 'caseMappings', '[]'::jsonb),
      'provenanceRefs', COALESCE(v_fact -> 'provenanceRefs', '[]'::jsonb),
      'confidence', COALESCE((v_fact ->> 'confidence')::numeric, 1),
      'reviewState', COALESCE(v_fact ->> 'reviewState', 'edited'),
      'rationale', v_fact ->> 'rationale'
    ));
  END LOOP;

  v_hash := encode(digest(convert_to(jsonb_build_object(
    'presentation', v_draft.presentation,
    'contract', v_contract,
    'informationPlan', v_information_plan
  )::text, 'UTF8'), 'sha256'), 'hex');

  UPDATE public.resident_experience_drafts
  SET contract = v_contract,
      information_plan = v_information_plan,
      readiness_report = v_readiness,
      draft_hash = v_hash,
      status = CASE
        WHEN COALESCE(jsonb_array_length(v_readiness -> 'errors'), 0) = 0 THEN 'ready'
        ELSE 'review'
      END,
      updated_by = p_user_id,
      updated_at = now()
  WHERE id = p_draft_id
  RETURNING * INTO v_draft;

  RETURN v_draft;
END;
$$;

CREATE OR REPLACE FUNCTION public.prepare_autonomy_service_preview(
  p_service_id uuid,
  p_user_id text,
  p_release_name text DEFAULT NULL
)
RETURNS public.autonomy_service_releases
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_service public.autonomy_services;
  v_row record;
  v_release public.autonomy_service_releases;
  v_procedure_count integer := 0;
  v_primary_count integer := 0;
  v_refreshed public.resident_experience_drafts;
BEGIN
  SELECT * INTO v_service
  FROM public.autonomy_services
  WHERE id = p_service_id;

  IF v_service.id IS NULL
     OR NOT public.is_autonomy_service_member(v_service.organization_id, p_user_id) THEN
    RAISE EXCEPTION 'Service not found or not permitted' USING ERRCODE = '42501';
  END IF;

  SELECT count(*)::integer, count(*) FILTER (WHERE is_primary)::integer
  INTO v_procedure_count, v_primary_count
  FROM public.autonomy_service_procedures
  WHERE service_id = p_service_id;

  IF v_procedure_count = 1 AND v_primary_count = 0 THEN
    UPDATE public.autonomy_service_procedures
    SET is_primary = true
    WHERE service_id = p_service_id;
  END IF;

  FOR v_row IN
    SELECT
      sp.procedure_id,
      draft.id AS draft_id,
      contract.contract #>> '{_authoring,draftHash}' AS published_draft_hash
    FROM public.autonomy_service_procedures sp
    LEFT JOIN LATERAL (
      SELECT d.*
      FROM public.resident_experience_drafts d
      WHERE d.service_area_procedure_id = sp.procedure_id
        AND d.status IN ('draft', 'review', 'ready')
      ORDER BY d.updated_at DESC, d.created_at DESC, d.id DESC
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
    IF v_row.draft_id IS NOT NULL THEN
      -- A failed refresh or publish must degrade to deterministic snapshot
      -- blockers, not abort the whole readiness computation.
      BEGIN
        SELECT * INTO v_refreshed
        FROM public._refresh_resident_experience_draft_for_preview(v_row.draft_id, p_user_id);

        IF COALESCE(jsonb_array_length(v_refreshed.readiness_report -> 'errors'), 0) = 0
           AND (v_row.published_draft_hash IS NULL OR v_row.published_draft_hash <> v_refreshed.draft_hash) THEN
          PERFORM public.publish_procedure_resident_experience_v2(v_refreshed.id, p_user_id);
        END IF;
      EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'Preview auto-publish skipped for Resident Experience draft %: %', v_row.draft_id, SQLERRM;
      END;
    END IF;
  END LOOP;

  SELECT * INTO v_release
  FROM public.prepare_autonomy_service_release(p_service_id, p_user_id, p_release_name);

  RETURN v_release;
END;
$$;

CREATE OR REPLACE FUNCTION public.build_autonomy_service_release_snapshot(
  p_service_id uuid,
  p_user_id text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_snapshot jsonb;
  v_blockers jsonb := '[]'::jsonb;
  v_warnings jsonb := '[]'::jsonb;
  v_resident_blocked integer := 0;
  v_demoted jsonb := '[]'::jsonb;
BEGIN
  v_snapshot := public.build_autonomy_service_release_snapshot_v2_core(p_service_id, p_user_id);

  -- Legacy / stale gates removed from Preview readiness:
  --
  -- access_policies        runtime publication concern, validated elsewhere.
  -- service_design_readiness  cached generation artefact of Service Designer.
  -- resident_readiness     recomputed below from the CURRENT filtered draft
  --                        reports instead of the cached generation reports.
  SELECT COALESCE(jsonb_agg(item.value), '[]'::jsonb)
  INTO v_blockers
  FROM jsonb_array_elements(
    COALESCE(v_snapshot #> '{validationReport,blockers}', '[]'::jsonb)
  ) AS item(value)
  WHERE COALESCE(item.value ->> 'key', '') NOT IN (
    'access_policies',
    'service_design_readiness',
    'resident_readiness'
  );

  -- resident_readiness is re-emitted only when a Procedure's current active
  -- draft fails the deterministic publication invariants recomputed from its
  -- CURRENT contract and presentation — i.e. something the Resident
  -- Experience tab actually shows and the author can actually fix. A missing
  -- published contract alone is already described by resident_contract, so no
  -- duplicate blocker is added for that case, and published contracts have
  -- already passed the publisher's identical checks.
  SELECT
    count(DISTINCT sp.procedure_id) FILTER (
      WHERE active.contract IS NOT NULL
        AND jsonb_array_length(
          public._resident_experience_deterministic_errors(active.contract, active.presentation)
        ) > 0
    )::integer,
    COALESCE(jsonb_agg(DISTINCT demoted.value) FILTER (WHERE demoted.value IS NOT NULL), '[]'::jsonb)
  INTO v_resident_blocked, v_demoted
  FROM public.autonomy_service_procedures sp
  LEFT JOIN LATERAL (
    SELECT d.contract, d.presentation, d.readiness_report
    FROM public.resident_experience_drafts d
    WHERE d.service_area_procedure_id = sp.procedure_id
      AND d.status IN ('draft', 'review', 'ready')
    ORDER BY d.updated_at DESC, d.created_at DESC, d.id DESC
    LIMIT 1
  ) active ON true
  LEFT JOIN LATERAL (
    SELECT d.readiness_report
    FROM public.resident_experience_drafts d
    WHERE d.service_area_procedure_id = sp.procedure_id
      AND d.status = 'published'
    ORDER BY d.published_at DESC NULLS LAST, d.updated_at DESC, d.created_at DESC, d.id DESC
    LIMIT 1
  ) published ON true
  LEFT JOIN LATERAL (
    SELECT w.value
    FROM jsonb_array_elements(
      COALESCE(public._resident_experience_current_readiness(
        COALESCE(active.readiness_report, published.readiness_report)
      ) -> 'warnings', '[]'::jsonb)
    ) w(value)
    WHERE COALESCE(w.value ->> 'demotedFrom', '') = 'blocking'
  ) demoted ON true
  WHERE sp.service_id = p_service_id;

  IF v_resident_blocked > 0 THEN
    v_blockers := v_blockers || jsonb_build_array(jsonb_build_object(
      'key', 'resident_readiness',
      'tab', 'resident',
      'count', v_resident_blocked,
      'label', 'Resolve Resident Experience blocking issues',
      'action', 'Open Resident Experience and resolve the blocking items shown there, then check Preview readiness again.'
    ));
  END IF;

  -- Demoted generation findings stay visible as release warnings.
  SELECT COALESCE(v_snapshot #> '{validationReport,warnings}', '[]'::jsonb)
    || COALESCE(jsonb_agg(DISTINCT item.value), '[]'::jsonb)
  INTO v_warnings
  FROM jsonb_array_elements(v_demoted) item(value)
  WHERE NOT EXISTS (
    SELECT 1
    FROM jsonb_array_elements(COALESCE(v_snapshot #> '{validationReport,warnings}', '[]'::jsonb)) existing(value)
    WHERE COALESCE(existing.value ->> 'key', '') = COALESCE(item.value ->> 'key', '')
  );
  v_warnings := COALESCE(v_warnings, COALESCE(v_snapshot #> '{validationReport,warnings}', '[]'::jsonb));

  v_snapshot := jsonb_set(v_snapshot, '{validationReport,blockers}', v_blockers, true);
  v_snapshot := jsonb_set(v_snapshot, '{validationReport,warnings}', v_warnings, true);
  v_snapshot := jsonb_set(
    v_snapshot,
    '{validationReport,ready}',
    CASE WHEN jsonb_array_length(v_blockers) = 0 THEN 'true'::jsonb ELSE 'false'::jsonb END,
    true
  );

  RETURN v_snapshot;
END;
$$;

GRANT EXECUTE ON FUNCTION public._resident_experience_current_readiness(jsonb)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public._resident_experience_deterministic_errors(jsonb, jsonb)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public._refresh_resident_experience_draft_for_preview(uuid, text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.prepare_autonomy_service_preview(uuid, text, text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.build_autonomy_service_release_snapshot(uuid, text)
  TO anon, authenticated, service_role;

COMMENT ON FUNCTION public._resident_experience_current_readiness(jsonb) IS
  'Rebuilds a cached Resident Experience readiness report for the current draft: fact-local generation errors are dropped (revalidated deterministically at the Preview boundary) and all other cached errors are demoted to advisory warnings.';
COMMENT ON FUNCTION public._resident_experience_deterministic_errors(jsonb, jsonb) IS
  'Deterministic Resident Experience publication invariants recomputed from the current contract and presentation, mirroring the publisher''s own exception checks.';
COMMENT ON FUNCTION public.build_autonomy_service_release_snapshot(uuid, text) IS
  'Preview release snapshot with current deterministic Service Authoring v2 readiness only; resident readiness is recomputed from current filtered draft reports and demoted generation findings surface as warnings.';

NOTIFY pgrst, 'reload schema';
