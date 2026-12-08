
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

CREATE INDEX IF NOT EXISTS idx_policy_pack_controls_pack ON public.policy_pack_controls(policy_pack_id);
CREATE INDEX IF NOT EXISTS idx_policy_pack_controls_status ON public.policy_pack_controls(status);

GRANT SELECT ON public.policy_pack_controls TO anon, authenticated;
GRANT ALL ON public.policy_pack_controls TO service_role;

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

DROP TRIGGER IF EXISTS set_policy_pack_controls_updated_at ON public.policy_pack_controls;
CREATE TRIGGER set_policy_pack_controls_updated_at
  BEFORE UPDATE ON public.policy_pack_controls
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.list_policy_pack_controls(
  p_policy_pack_id UUID,
  p_user_id TEXT
) RETURNS TABLE(
  id UUID, policy_pack_id UUID, control_key TEXT, statement_type TEXT, statement TEXT,
  target_decisions TEXT[], conditions JSONB, required_facts TEXT[], result JSONB,
  severity TEXT, on_violation TEXT, source_refs JSONB, rationale TEXT, owner_role TEXT,
  effective_from DATE, effective_to DATE, status TEXT, origin TEXT,
  approved_by TEXT, approved_at TIMESTAMPTZ, created_by TEXT,
  created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ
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
GRANT EXECUTE ON FUNCTION public.list_policy_pack_controls(UUID, TEXT) TO anon, authenticated, service_role;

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
GRANT EXECUTE ON FUNCTION public.delete_policy_pack_control(UUID, TEXT) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
