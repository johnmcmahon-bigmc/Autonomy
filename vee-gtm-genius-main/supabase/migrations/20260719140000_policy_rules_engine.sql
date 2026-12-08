-- ============================================================================
-- Autonomy platform — Phase 8: real policy rule store, replacing the
-- localStorage-only src/data/publicSectorPolicies.ts mock (central repo +
-- per-service-area bindings). RLS follows the same anon + Clerk-bridge
-- pattern as every other Autonomy table (see the Phase 1 migration) —
-- never authenticated/auth.uid().
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.policy_rules (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id     UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  -- Stable string key so a canvas's policyGateNode.data.policyId (e.g.
  -- "pol-awaab", set when the node was authored) can look this row up
  -- directly, the same convention service_area_procedures.procedure_key
  -- already uses.
  policy_key          TEXT NOT NULL,
  name                TEXT NOT NULL,
  source              TEXT NOT NULL,
  category            TEXT NOT NULL CHECK (category IN ('statutory', 'data_protection', 'safeguarding', 'financial', 'accessibility')),
  -- Ontology domains this policy applies to. 'civic' = cross-cutting (every domain).
  applies_to_domains  TEXT[] NOT NULL DEFAULT '{}',
  rules               TEXT[] NOT NULL DEFAULT '{}',
  severity            TEXT NOT NULL CHECK (severity IN ('advisory', 'blocking', 'critical')),
  on_violation        TEXT NOT NULL CHECK (on_violation IN ('halt', 'human_review', 'redact_and_continue')),
  created_by          TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, policy_key)
);

CREATE INDEX IF NOT EXISTS idx_policy_rules_org ON public.policy_rules(organization_id);

CREATE TRIGGER set_policy_rules_updated_at
  BEFORE UPDATE ON public.policy_rules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.policy_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY policy_rules_service_bypass ON public.policy_rules
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);

CREATE POLICY policy_rules_anon_select ON public.policy_rules
  FOR SELECT TO anon
  USING (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY policy_rules_anon_insert ON public.policy_rules
  FOR INSERT TO anon
  WITH CHECK (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY policy_rules_anon_update ON public.policy_rules
  FOR UPDATE TO anon
  USING (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY policy_rules_anon_delete ON public.policy_rules
  FOR DELETE TO anon
  USING (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- ── service_area_policy_bindings ─────────────────────────────────────────────
-- A service area's own subset of the central repo — mirrors
-- getBoundPolicyIds/setBoundPolicyIds from the mock, add/remove only, no
-- duplicated policy content.

CREATE TABLE IF NOT EXISTS public.service_area_policy_bindings (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_area_id  UUID NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  policy_rule_id   UUID NOT NULL REFERENCES public.policy_rules(id) ON DELETE CASCADE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (service_area_id, policy_rule_id)
);

CREATE INDEX IF NOT EXISTS idx_service_area_policy_bindings_area
  ON public.service_area_policy_bindings(service_area_id);

ALTER TABLE public.service_area_policy_bindings ENABLE ROW LEVEL SECURITY;

CREATE POLICY sapb_service_bypass ON public.service_area_policy_bindings
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);

CREATE POLICY sapb_anon_select ON public.service_area_policy_bindings
  FOR SELECT TO anon
  USING (
    service_area_id IN (
      SELECT sa.id FROM public.service_areas sa
      JOIN public.teams t ON t.organization_id = sa.organization_id
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY sapb_anon_insert ON public.service_area_policy_bindings
  FOR INSERT TO anon
  WITH CHECK (
    service_area_id IN (
      SELECT sa.id FROM public.service_areas sa
      JOIN public.teams t ON t.organization_id = sa.organization_id
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY sapb_anon_delete ON public.service_area_policy_bindings
  FOR DELETE TO anon
  USING (
    service_area_id IN (
      SELECT sa.id FROM public.service_areas sa
      JOIN public.teams t ON t.organization_id = sa.organization_id
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );
