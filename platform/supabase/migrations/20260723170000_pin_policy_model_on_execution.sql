-- ============================================================================
-- Pin published policy-pack decision models to STAR executions
--
-- A governed execution must continue to use the policy version that was active
-- when it began, even after a newer policy pack is published. This migration:
--   * pins the active pack/model on fresh governed execution inserts;
--   * provides an idempotent resolver for pre-migration/resumed executions;
--   * permits pinned retired models to be evaluated after supersession;
--   * validates organisation, service-area and model-hash ownership.
-- ============================================================================

ALTER TABLE public.star_executions
  ADD COLUMN IF NOT EXISTS policy_pack_id UUID REFERENCES public.policy_packs(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS service_decision_model_id UUID REFERENCES public.service_decision_models(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS decision_model_hash TEXT;

CREATE INDEX IF NOT EXISTS idx_star_executions_policy_model
  ON public.star_executions(service_decision_model_id)
  WHERE service_decision_model_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_service_area_procedures_star_definition
  ON public.service_area_procedures(star_definition_id)
  WHERE star_definition_id IS NOT NULL;

-- Resolve the service area that owns a STAR definition and whether its current
-- canvas contains a Train-backed Policy Gate. service_area_procedures currently
-- enforces UNIQUE(star_definition_id); the explicit ambiguity check protects the
-- invariant if that constraint is relaxed later.
CREATE OR REPLACE FUNCTION public._resolve_star_policy_service_area(
  p_star_id UUID
) RETURNS TABLE(
  service_area_id UUID,
  organization_id UUID,
  governed BOOLEAN
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count BIGINT;
BEGIN
  SELECT COUNT(DISTINCT sap.service_area_id)
    INTO v_count
  FROM public.service_area_procedures sap
  WHERE sap.star_definition_id = p_star_id;

  IF v_count > 1 THEN
    RAISE EXCEPTION 'POLICY_SERVICE_AREA_AMBIGUOUS: STAR % is bound to more than one service area', p_star_id
      USING ERRCODE = '55000';
  END IF;

  RETURN QUERY
  SELECT
    sap.service_area_id,
    sa.organization_id,
    EXISTS (
      SELECT 1
      FROM public.star_definitions sd
      CROSS JOIN LATERAL jsonb_array_elements(COALESCE(sd.canvas_data->'nodes', '[]'::jsonb)) AS n(node)
      WHERE sd.id = p_star_id
        AND n.node->>'type' = 'policyGateNode'
        AND COALESCE(n.node->'data'->>'policyId', '') LIKE 'pack::%'
    ) AS governed
  FROM public.service_area_procedures sap
  JOIN public.service_areas sa ON sa.id = sap.service_area_id
  WHERE sap.star_definition_id = p_star_id
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public._resolve_star_policy_service_area(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public._resolve_star_policy_service_area(UUID) TO service_role;

-- Return the currently publishable pack/model pair for a service area. A hash is
-- mandatory for new pins because it is the immutable content identity retained
-- by the execution audit record.
CREATE OR REPLACE FUNCTION public._active_policy_model_for_area(
  p_organization_id UUID,
  p_service_area_id UUID
) RETURNS TABLE(
  policy_pack_id UUID,
  policy_pack_name TEXT,
  policy_pack_version INTEGER,
  decision_model_id UUID,
  decision_model_name TEXT,
  decision_model_version INTEGER,
  decision_model_hash TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    pp.id,
    pp.name,
    pp.version,
    sdm.id,
    sdm.name,
    sdm.version,
    sdm.model_hash
  FROM public.service_decision_models sdm
  JOIN public.policy_packs pp ON pp.id = sdm.policy_pack_id
  WHERE sdm.organization_id = p_organization_id
    AND sdm.service_area_id = p_service_area_id
    AND sdm.is_active = true
    AND sdm.status = 'published'
    AND sdm.validation_status = 'ready'
    AND sdm.model_hash IS NOT NULL
    AND pp.organization_id = p_organization_id
    AND pp.service_area_id = p_service_area_id
    AND pp.is_active = true
    AND pp.status = 'published'
  ORDER BY sdm.published_at DESC NULLS LAST, sdm.version DESC
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public._active_policy_model_for_area(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public._active_policy_model_for_area(UUID, UUID) TO service_role;

-- BEFORE INSERT pin. Non-public-service STARs and procedures without a published
-- Train policy binding remain unpinned. A STAR containing a pack-backed Policy
-- Gate cannot start without a validated published model.
CREATE OR REPLACE FUNCTION public.pin_star_execution_policy()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_area UUID;
  v_org UUID;
  v_governed BOOLEAN;
  v_pin RECORD;
BEGIN
  SELECT r.service_area_id, r.organization_id, r.governed
    INTO v_area, v_org, v_governed
  FROM public._resolve_star_policy_service_area(NEW.star_id) r;

  IF v_area IS NULL OR COALESCE(v_governed, false) = false THEN
    RETURN NEW;
  END IF;

  SELECT * INTO v_pin
  FROM public._active_policy_model_for_area(v_org, v_area);

  IF v_pin.decision_model_id IS NULL THEN
    RAISE EXCEPTION 'GOVERNED_POLICY_MODEL_MISSING: no validated published Train policy model exists for service area %', v_area
      USING ERRCODE = '55000';
  END IF;

  NEW.policy_pack_id := v_pin.policy_pack_id;
  NEW.service_decision_model_id := v_pin.decision_model_id;
  NEW.decision_model_hash := v_pin.decision_model_hash;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS pin_star_execution_policy_before_insert ON public.star_executions;
CREATE TRIGGER pin_star_execution_policy_before_insert
  BEFORE INSERT ON public.star_executions
  FOR EACH ROW
  EXECUTE FUNCTION public.pin_star_execution_policy();

-- Idempotently return an execution's pin. This also backfills executions that
-- started before this migration. Once set, the pin is never advanced to a newer
-- model. Retired pack/model rows remain valid for historical execution.
CREATE OR REPLACE FUNCTION public.get_or_pin_execution_policy_model(
  p_execution_id UUID,
  p_organization_id UUID,
  p_service_area_id UUID
) RETURNS TABLE(
  execution_id UUID,
  policy_pack_id UUID,
  policy_pack_name TEXT,
  policy_pack_version INTEGER,
  decision_model_id UUID,
  decision_model_name TEXT,
  decision_model_version INTEGER,
  decision_model_hash TEXT,
  decision_model_status TEXT,
  pinned BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_exec RECORD;
  v_area UUID;
  v_star_org UUID;
  v_governed BOOLEAN;
  v_has_complete_pin BOOLEAN;
  v_pin RECORD;
  v_model RECORD;
BEGIN
  SELECT se.id, se.star_id, se.policy_pack_id, se.service_decision_model_id,
         se.decision_model_hash, sd.organization_id
    INTO v_exec
  FROM public.star_executions se
  JOIN public.star_definitions sd ON sd.id = se.star_id
  WHERE se.id = p_execution_id
  FOR UPDATE OF se;

  IF v_exec.id IS NULL THEN
    RAISE EXCEPTION 'POLICY_EXECUTION_NOT_FOUND: execution % does not exist', p_execution_id
      USING ERRCODE = '42704';
  END IF;

  v_star_org := v_exec.organization_id;
  IF v_star_org IS DISTINCT FROM p_organization_id THEN
    RAISE EXCEPTION 'POLICY_EXECUTION_ORG_MISMATCH' USING ERRCODE = '42501';
  END IF;

  SELECT r.service_area_id, r.governed
    INTO v_area, v_governed
  FROM public._resolve_star_policy_service_area(v_exec.star_id) r;

  IF v_area IS NULL OR v_area IS DISTINCT FROM p_service_area_id THEN
    RAISE EXCEPTION 'POLICY_EXECUTION_SERVICE_AREA_MISMATCH' USING ERRCODE = '42501';
  END IF;

  v_has_complete_pin := v_exec.service_decision_model_id IS NOT NULL
    AND v_exec.policy_pack_id IS NOT NULL;

  -- Only an unpinned legacy execution needs the current canvas to prove that it
  -- is governed. Once an execution is pinned, a later procedure/canvas release
  -- must not invalidate the historical decision context.
  IF NOT v_has_complete_pin THEN
    IF COALESCE(v_governed, false) = false THEN
      RAISE EXCEPTION 'POLICY_EXECUTION_NOT_GOVERNED' USING ERRCODE = '55000';
    END IF;

    SELECT * INTO v_pin
    FROM public._active_policy_model_for_area(p_organization_id, p_service_area_id);

    IF v_pin.decision_model_id IS NULL THEN
      RAISE EXCEPTION 'GOVERNED_POLICY_MODEL_MISSING: no validated published Train policy model exists for service area %', p_service_area_id
        USING ERRCODE = '55000';
    END IF;

    UPDATE public.star_executions
    SET policy_pack_id = v_pin.policy_pack_id,
        service_decision_model_id = v_pin.decision_model_id,
        decision_model_hash = v_pin.decision_model_hash
    WHERE id = p_execution_id;

    v_exec.policy_pack_id := v_pin.policy_pack_id;
    v_exec.service_decision_model_id := v_pin.decision_model_id;
    v_exec.decision_model_hash := v_pin.decision_model_hash;
  END IF;

  SELECT
    sdm.id AS decision_model_id,
    sdm.name AS decision_model_name,
    sdm.version AS decision_model_version,
    sdm.model_hash,
    sdm.status AS decision_model_status,
    sdm.validation_status,
    sdm.organization_id,
    sdm.service_area_id,
    pp.id AS policy_pack_id,
    pp.name AS policy_pack_name,
    pp.version AS policy_pack_version,
    pp.status AS policy_pack_status,
    pp.organization_id AS pack_organization_id,
    pp.service_area_id AS pack_service_area_id
  INTO v_model
  FROM public.service_decision_models sdm
  JOIN public.policy_packs pp ON pp.id = sdm.policy_pack_id
  WHERE sdm.id = v_exec.service_decision_model_id
    AND pp.id = v_exec.policy_pack_id;

  IF v_model.decision_model_id IS NULL THEN
    RAISE EXCEPTION 'PINNED_POLICY_MODEL_NOT_FOUND' USING ERRCODE = '42704';
  END IF;
  IF v_model.organization_id IS DISTINCT FROM p_organization_id
     OR v_model.pack_organization_id IS DISTINCT FROM p_organization_id
     OR v_model.service_area_id IS DISTINCT FROM p_service_area_id
     OR v_model.pack_service_area_id IS DISTINCT FROM p_service_area_id THEN
    RAISE EXCEPTION 'PINNED_POLICY_MODEL_SCOPE_MISMATCH' USING ERRCODE = '42501';
  END IF;
  IF v_model.validation_status <> 'ready' THEN
    RAISE EXCEPTION 'PINNED_POLICY_MODEL_NOT_VALIDATED' USING ERRCODE = '55000';
  END IF;
  IF v_model.decision_model_status NOT IN ('published', 'retired')
     OR v_model.policy_pack_status NOT IN ('published', 'retired') THEN
    RAISE EXCEPTION 'PINNED_POLICY_MODEL_NOT_PUBLISHED' USING ERRCODE = '55000';
  END IF;
  IF v_model.model_hash IS NULL THEN
    RAISE EXCEPTION 'PINNED_POLICY_MODEL_HASH_MISSING' USING ERRCODE = '55000';
  END IF;
  IF v_exec.decision_model_hash IS NOT NULL
     AND v_model.model_hash IS DISTINCT FROM v_exec.decision_model_hash THEN
    RAISE EXCEPTION 'PINNED_POLICY_MODEL_HASH_MISMATCH' USING ERRCODE = '55000';
  END IF;

  -- A pre-existing partial pin may have IDs but no hash. Complete it from the
  -- immutable referenced model without changing which model the execution uses.
  IF v_exec.decision_model_hash IS NULL THEN
    UPDATE public.star_executions
    SET decision_model_hash = v_model.model_hash
    WHERE id = p_execution_id;
    v_exec.decision_model_hash := v_model.model_hash;
  END IF;

  RETURN QUERY SELECT
    p_execution_id,
    v_model.policy_pack_id,
    v_model.policy_pack_name,
    v_model.policy_pack_version,
    v_model.decision_model_id,
    v_model.decision_model_name,
    v_model.decision_model_version,
    v_model.model_hash,
    v_model.decision_model_status,
    true;
END;
$$;

REVOKE ALL ON FUNCTION public.get_or_pin_execution_policy_model(UUID, UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_or_pin_execution_policy_model(UUID, UUID, UUID) TO service_role;

COMMENT ON FUNCTION public.get_or_pin_execution_policy_model(UUID, UUID, UUID) IS
  'Returns the immutable policy pack/model pin for a STAR execution. Backfills only when no pin exists; never advances an existing execution to a newer model.';
