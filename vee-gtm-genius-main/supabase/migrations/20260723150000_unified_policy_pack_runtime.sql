-- ==========================================================================
-- Unified policy-pack runtime
--
-- Makes Train policy packs the sole user-authored policy surface. Explicit
-- must / must-not / requires-review controls are versioned inside a pack and
-- compiled with its governed source documents into one executable decision
-- model. The legacy policy_rules library remains read-only during migration.
-- ==========================================================================

-- ── Pack-scoped, governed policy controls ──────────────────────────────────
CREATE TABLE IF NOT EXISTS public.policy_pack_controls (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_pack_id      UUID NOT NULL REFERENCES public.policy_packs(id) ON DELETE CASCADE,
  control_key         TEXT NOT NULL,
  statement_type      TEXT NOT NULL CHECK (statement_type IN ('must','must_not','requires_review')),
  statement           TEXT NOT NULL,
  target_decisions    TEXT[] NOT NULL DEFAULT '{}',
  conditions          JSONB NOT NULL DEFAULT '[]'::jsonb,
  required_facts      TEXT[] NOT NULL DEFAULT '{}',
  result              JSONB NOT NULL DEFAULT '{}'::jsonb,
  severity            TEXT NOT NULL DEFAULT 'blocking' CHECK (severity IN ('advisory','blocking','critical')),
  on_violation        TEXT NOT NULL DEFAULT 'human_review' CHECK (on_violation IN ('halt','human_review','redact_and_continue')),
  source_refs         JSONB NOT NULL DEFAULT '[]'::jsonb,
  rationale           TEXT,
  owner_role          TEXT,
  effective_from      DATE,
  effective_to        DATE,
  status              TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','review','approved','retired')),
  origin              TEXT NOT NULL DEFAULT 'human_authored' CHECK (origin IN ('human_authored','compiler_amendment','legacy_migration')),
  approved_by         TEXT,
  approved_at         TIMESTAMPTZ,
  created_by          TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (policy_pack_id, control_key)
);

CREATE INDEX IF NOT EXISTS idx_policy_pack_controls_pack
  ON public.policy_pack_controls(policy_pack_id);
CREATE INDEX IF NOT EXISTS idx_policy_pack_controls_status
  ON public.policy_pack_controls(status);

ALTER TABLE public.policy_pack_controls ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS policy_pack_controls_service_bypass ON public.policy_pack_controls;
CREATE POLICY policy_pack_controls_service_bypass ON public.policy_pack_controls
  FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS policy_pack_controls_member_select ON public.policy_pack_controls;
CREATE POLICY policy_pack_controls_member_select ON public.policy_pack_controls
  FOR SELECT TO anon, authenticated USING (
    policy_pack_id IN (
      SELECT pp.id
      FROM public.policy_packs pp
      JOIN public.service_areas sa ON sa.id = pp.service_area_id
      JOIN public.teams t ON t.organization_id = sa.organization_id
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

GRANT SELECT ON public.policy_pack_controls TO anon, authenticated;
GRANT ALL ON public.policy_pack_controls TO service_role;

DROP TRIGGER IF EXISTS set_policy_pack_controls_updated_at ON public.policy_pack_controls;
CREATE TRIGGER set_policy_pack_controls_updated_at
  BEFORE UPDATE ON public.policy_pack_controls
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

COMMENT ON TABLE public.policy_pack_controls IS
  'Versioned must, must-not and requires-review controls authored inside a Train policy-pack version.';

-- ── Executable model provenance and activation ─────────────────────────────
ALTER TABLE public.service_decision_models
  ADD COLUMN IF NOT EXISTS schema_version TEXT NOT NULL DEFAULT '1.0',
  ADD COLUMN IF NOT EXISTS compiler_version TEXT,
  ADD COLUMN IF NOT EXISTS compiler_model TEXT,
  ADD COLUMN IF NOT EXISTS compiler_prompt_version TEXT,
  ADD COLUMN IF NOT EXISTS source_manifest JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS validation_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (validation_status IN ('pending','ready','blocked','failed')),
  ADD COLUMN IF NOT EXISTS validation_report JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS model_hash TEXT,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS supersedes_model_id UUID REFERENCES public.service_decision_models(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uniq_service_decision_models_active_per_area
  ON public.service_decision_models(service_area_id) WHERE is_active;
CREATE INDEX IF NOT EXISTS idx_service_decision_models_pack_status
  ON public.service_decision_models(policy_pack_id, status, validation_status);

ALTER TABLE public.star_executions
  ADD COLUMN IF NOT EXISTS policy_pack_id UUID REFERENCES public.policy_packs(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS service_decision_model_id UUID REFERENCES public.service_decision_models(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS decision_model_hash TEXT;

-- ── Pack control management RPCs ───────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.list_policy_pack_controls(
  p_policy_pack_id UUID,
  p_user_id TEXT
) RETURNS TABLE(
  id UUID,
  policy_pack_id UUID,
  control_key TEXT,
  statement_type TEXT,
  statement TEXT,
  target_decisions TEXT[],
  conditions JSONB,
  required_facts TEXT[],
  result JSONB,
  severity TEXT,
  on_violation TEXT,
  source_refs JSONB,
  rationale TEXT,
  owner_role TEXT,
  effective_from DATE,
  effective_to DATE,
  status TEXT,
  origin TEXT,
  approved_by TEXT,
  approved_at TIMESTAMPTZ,
  created_by TEXT,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE v_area UUID;
BEGIN
  SELECT service_area_id INTO v_area FROM public.policy_packs WHERE id = p_policy_pack_id;
  IF v_area IS NULL THEN RAISE EXCEPTION 'Policy pack not found' USING ERRCODE = '42704'; END IF;
  PERFORM public._policy_pack_assert_member(v_area, p_user_id);

  RETURN QUERY
  SELECT c.id, c.policy_pack_id, c.control_key, c.statement_type, c.statement,
         c.target_decisions, c.conditions, c.required_facts, c.result,
         c.severity, c.on_violation, c.source_refs, c.rationale, c.owner_role,
         c.effective_from, c.effective_to, c.status, c.origin,
         c.approved_by, c.approved_at, c.created_by, c.created_at, c.updated_at
  FROM public.policy_pack_controls c
  WHERE c.policy_pack_id = p_policy_pack_id
  ORDER BY
    CASE c.statement_type WHEN 'must' THEN 1 WHEN 'must_not' THEN 2 ELSE 3 END,
    c.created_at;
END;
$$;
GRANT EXECUTE ON FUNCTION public.list_policy_pack_controls(UUID, TEXT)
  TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.save_policy_pack_control(
  p_policy_pack_id UUID,
  p_user_id TEXT,
  p_control_id UUID DEFAULT NULL,
  p_control_key TEXT DEFAULT NULL,
  p_statement_type TEXT DEFAULT 'must',
  p_statement TEXT DEFAULT '',
  p_target_decisions TEXT[] DEFAULT '{}',
  p_conditions JSONB DEFAULT '[]'::jsonb,
  p_required_facts TEXT[] DEFAULT '{}',
  p_result JSONB DEFAULT '{}'::jsonb,
  p_severity TEXT DEFAULT 'blocking',
  p_on_violation TEXT DEFAULT 'human_review',
  p_source_refs JSONB DEFAULT '[]'::jsonb,
  p_rationale TEXT DEFAULT NULL,
  p_owner_role TEXT DEFAULT NULL,
  p_effective_from DATE DEFAULT NULL,
  p_effective_to DATE DEFAULT NULL,
  p_status TEXT DEFAULT 'draft'
) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  v_area UUID;
  v_pack_status TEXT;
  v_id UUID;
  v_key TEXT;
BEGIN
  SELECT service_area_id, status INTO v_area, v_pack_status
  FROM public.policy_packs WHERE id = p_policy_pack_id;
  IF v_area IS NULL THEN RAISE EXCEPTION 'Policy pack not found' USING ERRCODE = '42704'; END IF;
  IF v_pack_status NOT IN ('draft','review') THEN
    RAISE EXCEPTION 'Controls cannot be changed on a % policy pack', v_pack_status USING ERRCODE = '55000';
  END IF;
  PERFORM public._policy_pack_assert_member(v_area, p_user_id);

  IF p_statement_type NOT IN ('must','must_not','requires_review') THEN
    RAISE EXCEPTION 'Invalid statement type' USING ERRCODE = '22023';
  END IF;
  IF p_status NOT IN ('draft','review','approved','retired') THEN
    RAISE EXCEPTION 'Invalid control status' USING ERRCODE = '22023';
  END IF;
  IF length(trim(COALESCE(p_statement, ''))) = 0 THEN
    RAISE EXCEPTION 'Control statement is required' USING ERRCODE = '22023';
  END IF;
  IF p_status = 'approved' AND length(trim(COALESCE(p_owner_role, ''))) = 0 THEN
    RAISE EXCEPTION 'Approved controls require an accountable owner' USING ERRCODE = '22023';
  END IF;
  IF p_status = 'approved'
     AND jsonb_array_length(COALESCE(p_source_refs, '[]'::jsonb)) = 0
     AND length(trim(COALESCE(p_rationale, ''))) = 0 THEN
    RAISE EXCEPTION 'Approved controls require source provenance or a governance rationale' USING ERRCODE = '22023';
  END IF;

  v_key := COALESCE(NULLIF(trim(p_control_key), ''),
    'ctrl-' || substr(md5(random()::text || clock_timestamp()::text), 1, 12));

  IF p_control_id IS NULL THEN
    INSERT INTO public.policy_pack_controls (
      policy_pack_id, control_key, statement_type, statement,
      target_decisions, conditions, required_facts, result,
      severity, on_violation, source_refs, rationale, owner_role,
      effective_from, effective_to, status, origin,
      approved_by, approved_at, created_by
    ) VALUES (
      p_policy_pack_id, v_key, p_statement_type, trim(p_statement),
      COALESCE(p_target_decisions, '{}'), COALESCE(p_conditions, '[]'::jsonb),
      COALESCE(p_required_facts, '{}'), COALESCE(p_result, '{}'::jsonb),
      p_severity, p_on_violation, COALESCE(p_source_refs, '[]'::jsonb),
      NULLIF(trim(COALESCE(p_rationale, '')), ''), NULLIF(trim(COALESCE(p_owner_role, '')), ''),
      p_effective_from, p_effective_to, p_status, 'human_authored',
      CASE WHEN p_status = 'approved' THEN p_user_id ELSE NULL END,
      CASE WHEN p_status = 'approved' THEN now() ELSE NULL END,
      p_user_id
    ) RETURNING id INTO v_id;
  ELSE
    UPDATE public.policy_pack_controls
    SET control_key = v_key,
        statement_type = p_statement_type,
        statement = trim(p_statement),
        target_decisions = COALESCE(p_target_decisions, '{}'),
        conditions = COALESCE(p_conditions, '[]'::jsonb),
        required_facts = COALESCE(p_required_facts, '{}'),
        result = COALESCE(p_result, '{}'::jsonb),
        severity = p_severity,
        on_violation = p_on_violation,
        source_refs = COALESCE(p_source_refs, '[]'::jsonb),
        rationale = NULLIF(trim(COALESCE(p_rationale, '')), ''),
        owner_role = NULLIF(trim(COALESCE(p_owner_role, '')), ''),
        effective_from = p_effective_from,
        effective_to = p_effective_to,
        status = p_status,
        approved_by = CASE WHEN p_status = 'approved' THEN p_user_id ELSE NULL END,
        approved_at = CASE WHEN p_status = 'approved' THEN now() ELSE NULL END,
        updated_at = now()
    WHERE id = p_control_id AND policy_pack_id = p_policy_pack_id
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN RAISE EXCEPTION 'Policy control not found' USING ERRCODE = '42704'; END IF;
  END IF;

  RETURN v_id;
END;
$$;
GRANT EXECUTE ON FUNCTION public.save_policy_pack_control(
  UUID, TEXT, UUID, TEXT, TEXT, TEXT, TEXT[], JSONB, TEXT[], JSONB,
  TEXT, TEXT, JSONB, TEXT, TEXT, DATE, DATE, TEXT
) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.delete_policy_pack_control(
  p_control_id UUID,
  p_user_id TEXT
) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE v_area UUID; v_pack_status TEXT;
BEGIN
  SELECT pp.service_area_id, pp.status INTO v_area, v_pack_status
  FROM public.policy_pack_controls c
  JOIN public.policy_packs pp ON pp.id = c.policy_pack_id
  WHERE c.id = p_control_id;
  IF v_area IS NULL THEN RAISE EXCEPTION 'Policy control not found' USING ERRCODE = '42704'; END IF;
  IF v_pack_status NOT IN ('draft','review') THEN
    RAISE EXCEPTION 'Controls cannot be deleted from a % policy pack', v_pack_status USING ERRCODE = '55000';
  END IF;
  PERFORM public._policy_pack_assert_member(v_area, p_user_id);
  DELETE FROM public.policy_pack_controls WHERE id = p_control_id;
END;
$$;
GRANT EXECUTE ON FUNCTION public.delete_policy_pack_control(UUID, TEXT)
  TO anon, authenticated, service_role;

-- Returns the active pack and its published executable model for canvas authoring.
CREATE OR REPLACE FUNCTION public.get_active_policy_decision_model(
  p_service_area_id UUID,
  p_user_id TEXT
) RETURNS TABLE(
  policy_pack_id UUID,
  pack_key TEXT,
  pack_name TEXT,
  pack_version INTEGER,
  approved_at TIMESTAMPTZ,
  decision_model_id UUID,
  model_key TEXT,
  model_name TEXT,
  model_version INTEGER,
  model_hash TEXT,
  schema_version TEXT,
  model JSONB,
  validation_report JSONB
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  PERFORM public._policy_pack_assert_member(p_service_area_id, p_user_id);
  RETURN QUERY
  SELECT pp.id, pp.pack_key, pp.name, pp.version, pp.approved_at,
         sdm.id, sdm.model_key, sdm.name, sdm.version, sdm.model_hash,
         sdm.schema_version, sdm.model, sdm.validation_report
  FROM public.policy_packs pp
  JOIN public.service_decision_models sdm ON sdm.policy_pack_id = pp.id
  WHERE pp.service_area_id = p_service_area_id
    AND pp.is_active = true
    AND pp.status = 'published'
    AND sdm.is_active = true
    AND sdm.status = 'published'
    AND sdm.validation_status = 'ready'
  LIMIT 1;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_active_policy_decision_model(UUID, TEXT)
  TO anon, authenticated, service_role;

-- Atomic activation after the edge compiler has produced a ready model.
CREATE OR REPLACE FUNCTION public.activate_policy_pack_model(
  p_policy_pack_id UUID,
  p_decision_model_id UUID,
  p_user_id TEXT
) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  v_area UUID;
  v_org UUID;
  v_pack_status TEXT;
  v_model_status TEXT;
  v_validation_status TEXT;
  v_invalid_count INTEGER;
  v_doc_count INTEGER;
  v_bad_docs INTEGER;
  v_unapproved_controls INTEGER;
BEGIN
  SELECT organization_id, service_area_id, status
  INTO v_org, v_area, v_pack_status
  FROM public.policy_packs WHERE id = p_policy_pack_id FOR UPDATE;
  IF v_area IS NULL THEN RAISE EXCEPTION 'Policy pack not found' USING ERRCODE = '42704'; END IF;
  PERFORM public._policy_pack_assert_member(v_area, p_user_id);
  IF v_pack_status NOT IN ('draft','review') THEN
    RAISE EXCEPTION 'Only draft or review packs can be published' USING ERRCODE = '55000';
  END IF;

  SELECT status, validation_status,
         COALESCE((compilation_report->>'invalidRuleCount')::INTEGER, 0)
  INTO v_model_status, v_validation_status, v_invalid_count
  FROM public.service_decision_models
  WHERE id = p_decision_model_id
    AND policy_pack_id = p_policy_pack_id
    AND service_area_id = v_area
    AND organization_id = v_org
  FOR UPDATE;
  IF v_model_status IS NULL THEN RAISE EXCEPTION 'Decision model not found for this pack' USING ERRCODE = '42704'; END IF;
  IF v_validation_status <> 'ready' OR v_invalid_count > 0 THEN
    RAISE EXCEPTION 'Decision model has not passed validation' USING ERRCODE = '55000';
  END IF;

  SELECT COUNT(*) INTO v_doc_count
  FROM public.policy_pack_documents WHERE policy_pack_id = p_policy_pack_id;
  IF v_doc_count = 0 THEN RAISE EXCEPTION 'Add at least one governed source before publishing' USING ERRCODE = '55000'; END IF;

  SELECT COUNT(*) INTO v_bad_docs
  FROM public.policy_pack_documents ppd
  JOIN public.knowledge_documents kd ON kd.id = ppd.knowledge_document_id
  WHERE ppd.policy_pack_id = p_policy_pack_id
    AND kd.binding_status = 'binding'
    AND (kd.indexing_status <> 'indexed'
      OR (kd.effective_to IS NOT NULL AND kd.effective_to < current_date));
  IF v_bad_docs > 0 THEN
    RAISE EXCEPTION 'One or more binding sources are unindexed or expired' USING ERRCODE = '55000';
  END IF;

  SELECT COUNT(*) INTO v_unapproved_controls
  FROM public.policy_pack_controls
  WHERE policy_pack_id = p_policy_pack_id AND status NOT IN ('approved','retired');
  IF v_unapproved_controls > 0 THEN
    RAISE EXCEPTION 'All active policy controls must be approved before publishing' USING ERRCODE = '55000';
  END IF;

  UPDATE public.policy_packs
  SET is_active = false, status = 'retired', updated_at = now()
  WHERE service_area_id = v_area AND is_active = true AND id <> p_policy_pack_id;

  UPDATE public.service_decision_models
  SET is_active = false,
      status = CASE WHEN status = 'published' THEN 'retired' ELSE status END,
      updated_at = now()
  WHERE service_area_id = v_area AND is_active = true AND id <> p_decision_model_id;

  UPDATE public.policy_packs
  SET is_active = true, status = 'published', approved_by = p_user_id,
      approved_at = now(), updated_at = now()
  WHERE id = p_policy_pack_id;

  UPDATE public.service_decision_models
  SET is_active = true, status = 'published', approved_by = p_user_id,
      approved_at = now(), published_at = now(), updated_at = now()
  WHERE id = p_decision_model_id;

  BEGIN
    PERFORM public.log_audit_event(
      p_actor_user_id := p_user_id,
      p_action := 'policy_pack.published',
      p_resource_type := 'policy_packs',
      p_resource_id := p_policy_pack_id,
      p_metadata := jsonb_build_object(
        'service_area_id', v_area,
        'decision_model_id', p_decision_model_id
      )
    );
  EXCEPTION WHEN OTHERS THEN
    -- Audit logging must not make an otherwise-valid atomic publication fail.
    NULL;
  END;

  RETURN p_decision_model_id;
END;
$$;
GRANT EXECUTE ON FUNCTION public.activate_policy_pack_model(UUID, UUID, TEXT)
  TO anon, authenticated, service_role;

-- ── Migrate legacy rules into review-required pack controls ────────────────
DO $$
DECLARE
  r RECORD;
  v_pack_id UUID;
  v_rule TEXT;
  v_ordinal BIGINT;
  v_statement_type TEXT;
BEGIN
  IF to_regclass('public.policy_rules') IS NULL
     OR to_regclass('public.service_area_policy_bindings') IS NULL THEN
    RETURN;
  END IF;

  FOR r IN
    SELECT sap.service_area_id, sa.organization_id, pr.policy_key, pr.name,
           pr.source, pr.rules, pr.severity, pr.on_violation, pr.created_by
    FROM public.service_area_policy_bindings sap
    JOIN public.service_areas sa ON sa.id = sap.service_area_id
    JOIN public.policy_rules pr ON pr.id = sap.policy_rule_id
  LOOP
    SELECT id INTO v_pack_id
    FROM public.policy_packs
    WHERE service_area_id = r.service_area_id
      AND pack_key = 'legacy-policy-migration'
      AND status IN ('draft','review')
    ORDER BY version DESC LIMIT 1;

    IF v_pack_id IS NULL THEN
      INSERT INTO public.policy_packs (
        organization_id, service_area_id, pack_key, name, description,
        status, version, is_active, created_by
      ) VALUES (
        r.organization_id, r.service_area_id, 'legacy-policy-migration',
        'Migrated policy controls',
        'Draft controls migrated from the former Policy Library. Review, source and approve before publication.',
        'draft', 1, false, r.created_by
      ) RETURNING id INTO v_pack_id;
    END IF;

    FOR v_rule, v_ordinal IN
      SELECT u.rule, u.ordinality
      FROM unnest(COALESCE(r.rules, ARRAY[]::TEXT[])) WITH ORDINALITY AS u(rule, ordinality)
    LOOP
      v_statement_type := CASE
        WHEN lower(trim(v_rule)) LIKE 'must not%' THEN 'must_not'
        WHEN lower(v_rule) LIKE '%human review%'
          OR lower(v_rule) LIKE '%escalat%'
          OR lower(v_rule) LIKE '%review%' THEN 'requires_review'
        ELSE 'must'
      END;

      INSERT INTO public.policy_pack_controls (
        policy_pack_id, control_key, statement_type, statement,
        severity, on_violation, source_refs, rationale, owner_role,
        status, origin, created_by
      ) VALUES (
        v_pack_id,
        r.policy_key || '-' || v_ordinal,
        v_statement_type,
        v_rule,
        r.severity,
        r.on_violation,
        jsonb_build_array(jsonb_build_object(
          'sourceCitation', r.source,
          'legacyPolicyKey', r.policy_key,
          'legacyPolicyName', r.name
        )),
        'Migrated from the former Policy Library; target decisions and accountable owner require review.',
        NULL,
        'draft',
        'legacy_migration',
        r.created_by
      ) ON CONFLICT (policy_pack_id, control_key) DO NOTHING;
    END LOOP;
  END LOOP;
END;
$$;

-- The former Policy Library is now compatibility-only. Existing runtime reads
-- remain available until all legacy nodes are migrated, but users cannot create
-- or change rules there after this migration.
DO $$
BEGIN
  IF to_regclass('public.policy_rules') IS NOT NULL THEN
    REVOKE INSERT, UPDATE, DELETE ON public.policy_rules FROM anon, authenticated;
  END IF;
  IF to_regclass('public.service_area_policy_bindings') IS NOT NULL THEN
    REVOKE INSERT, UPDATE, DELETE ON public.service_area_policy_bindings FROM anon, authenticated;
  END IF;
END;
$$;
