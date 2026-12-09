-- ============================================================================
-- Autonomy platform — Phase 8: seed the real policy_rules library, replacing
-- src/data/publicSectorPolicies.ts's SEED_POLICIES + DEFAULT_BINDINGS.
-- Idempotent — safe to call once per organisation. Bindings are only
-- created for service areas that already exist (housing, victim-support —
-- see the Phase 1 seed RPC); the other domains' policies still seed as
-- reusable library rows for when those service areas get built out.
--
-- Note: this canvas seed (20260718120001) used "pol-awaab" as the
-- policyGateNode.data.policyId for the Damp & Mould procedure, not
-- "pol-awaab-law" as the original mock file's id — policy_key here follows
-- the canvas, since that's the value star-executor's policyGateNode handler
-- will actually look up at evaluation time.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.seed_autonomy_policy_library(
  p_organization_id UUID,
  p_user_id TEXT
)
RETURNS TABLE(policy_key TEXT, policy_rule_id UUID)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_id UUID;
  v_housing_id UUID;
  v_victim_id UUID;
BEGIN
  SELECT id INTO v_housing_id FROM public.service_areas WHERE organization_id = p_organization_id AND slug = 'housing';
  SELECT id INTO v_victim_id FROM public.service_areas WHERE organization_id = p_organization_id AND slug = 'victim-support';

  -- ── pol-awaab ────────────────────────────────────────────────────────────
  SELECT id INTO v_id FROM public.policy_rules WHERE organization_id = p_organization_id AND policy_key = 'pol-awaab';
  IF v_id IS NULL THEN
    INSERT INTO public.policy_rules (organization_id, policy_key, name, source, category, applies_to_domains, rules, severity, on_violation, created_by)
    VALUES (
      p_organization_id, 'pol-awaab',
      $d$Damp & mould hazards must be actioned within Awaab's Law timescales$d$,
      $d$Social Housing (Regulation) Act 2023 — Awaab's Law$d$,
      'statutory', ARRAY['housing'],
      ARRAY[
        $t$Must investigate a reported damp or mould hazard within the statutory timescale.$t$,
        $t$Must begin repairs within the required window once a hazard is confirmed.$t$,
        $t$Must escalate to the specialist team where a vulnerable resident is affected.$t$
      ],
      'critical', 'human_review', p_user_id
    ) RETURNING id INTO v_id;
  END IF;
  policy_key := 'pol-awaab'; policy_rule_id := v_id; RETURN NEXT;
  IF v_housing_id IS NOT NULL THEN
    INSERT INTO public.service_area_policy_bindings (service_area_id, policy_rule_id) VALUES (v_housing_id, v_id) ON CONFLICT DO NOTHING;
  END IF;

  -- ── pol-homelessness-decision ────────────────────────────────────────────
  SELECT id INTO v_id FROM public.policy_rules WHERE organization_id = p_organization_id AND policy_key = 'pol-homelessness-decision';
  IF v_id IS NULL THEN
    INSERT INTO public.policy_rules (organization_id, policy_key, name, source, category, applies_to_domains, rules, severity, on_violation, created_by)
    VALUES (
      p_organization_id, 'pol-homelessness-decision',
      'Homelessness decision must be made within 56 days',
      'Housing Act 1996 s.184 (as amended by HRA 2017)',
      'statutory', ARRAY['housing'],
      ARRAY[
        $t$Must issue a s.184 decision within 56 days of the relief duty starting.$t$,
        $t$Must not close a case as "not homeless" without an assessment recorded.$t$,
        $t$Must flag safeguarding concerns to the duty officer before closure.$t$
      ],
      'blocking', 'human_review', p_user_id
    ) RETURNING id INTO v_id;
  END IF;
  policy_key := 'pol-homelessness-decision'; policy_rule_id := v_id; RETURN NEXT;
  IF v_housing_id IS NOT NULL THEN
    INSERT INTO public.service_area_policy_bindings (service_area_id, policy_rule_id) VALUES (v_housing_id, v_id) ON CONFLICT DO NOTHING;
  END IF;

  -- ── pol-ucr-change-notify ────────────────────────────────────────────────
  SELECT id INTO v_id FROM public.policy_rules WHERE organization_id = p_organization_id AND policy_key = 'pol-ucr-change-notify';
  IF v_id IS NULL THEN
    INSERT INTO public.policy_rules (organization_id, policy_key, name, source, category, applies_to_domains, rules, severity, on_violation, created_by)
    VALUES (
      p_organization_id, 'pol-ucr-change-notify',
      'Change of circumstances must be reflected in payment cycle',
      'Universal Credit Regulations 2013, reg 21',
      'financial', ARRAY['benefits'],
      ARRAY[
        $t$Must recalculate award within the current assessment period.$t$,
        $t$Must not adjust payment without written confirmation from claimant.$t$
      ],
      'critical', 'halt', p_user_id
    ) RETURNING id INTO v_id;
  END IF;
  policy_key := 'pol-ucr-change-notify'; policy_rule_id := v_id; RETURN NEXT;

  -- ── pol-planning-validation ──────────────────────────────────────────────
  SELECT id INTO v_id FROM public.policy_rules WHERE organization_id = p_organization_id AND policy_key = 'pol-planning-validation';
  IF v_id IS NULL THEN
    INSERT INTO public.policy_rules (organization_id, policy_key, name, source, category, applies_to_domains, rules, severity, on_violation, created_by)
    VALUES (
      p_organization_id, 'pol-planning-validation',
      'Valid applications must be registered and consulted on in time',
      'Town and Country Planning (Development Management Procedure) Order 2015',
      'statutory', ARRAY['planning'],
      ARRAY[
        $t$Must not register an application before validation checks pass.$t$,
        $t$Must notify statutory consultees within the prescribed period.$t$
      ],
      'blocking', 'human_review', p_user_id
    ) RETURNING id INTO v_id;
  END IF;
  policy_key := 'pol-planning-validation'; policy_rule_id := v_id; RETURN NEXT;

  -- ── pol-missed-collection ────────────────────────────────────────────────
  SELECT id INTO v_id FROM public.policy_rules WHERE organization_id = p_organization_id AND policy_key = 'pol-missed-collection';
  IF v_id IS NULL THEN
    INSERT INTO public.policy_rules (organization_id, policy_key, name, source, category, applies_to_domains, rules, severity, on_violation, created_by)
    VALUES (
      p_organization_id, 'pol-missed-collection',
      'Reported missed collections must be resolved within the service standard',
      'Environmental Protection Act 1990 s.45 + local service standard',
      'statutory', ARRAY['waste'],
      ARRAY[
        $t$Must schedule a return collection within the published service standard.$t$,
        $t$Must not close a missed-bin report without an in-cab confirmation.$t$
      ],
      'advisory', 'human_review', p_user_id
    ) RETURNING id INTO v_id;
  END IF;
  policy_key := 'pol-missed-collection'; policy_rule_id := v_id; RETURN NEXT;

  -- ── pol-asc-mental-capacity ──────────────────────────────────────────────
  SELECT id INTO v_id FROM public.policy_rules WHERE organization_id = p_organization_id AND policy_key = 'pol-asc-mental-capacity';
  IF v_id IS NULL THEN
    INSERT INTO public.policy_rules (organization_id, policy_key, name, source, category, applies_to_domains, rules, severity, on_violation, created_by)
    VALUES (
      p_organization_id, 'pol-asc-mental-capacity',
      $d$Capacity must be assumed and assessed before any decision on a person's behalf$d$,
      'Mental Capacity Act 2005',
      'safeguarding', ARRAY['adult_social_care'],
      ARRAY[
        $t$Must assume capacity unless a proper assessment shows otherwise.$t$,
        $t$Must record any best-interests decision and who was consulted.$t$
      ],
      'critical', 'halt', p_user_id
    ) RETURNING id INTO v_id;
  END IF;
  policy_key := 'pol-asc-mental-capacity'; policy_rule_id := v_id; RETURN NEXT;

  -- ── pol-victims-code-core ────────────────────────────────────────────────
  SELECT id INTO v_id FROM public.policy_rules WHERE organization_id = p_organization_id AND policy_key = 'pol-victims-code-core';
  IF v_id IS NULL THEN
    INSERT INTO public.policy_rules (organization_id, policy_key, name, source, category, applies_to_domains, rules, severity, on_violation, created_by)
    VALUES (
      p_organization_id, 'pol-victims-code-core',
      'Victims must receive clear, timely information about their case',
      'Code of Practice for Victims of Crime 2020 — Rights 4 & 6',
      'statutory', ARRAY['justice'],
      ARRAY[
        $t$Must give understandable updates at each key stage of the case.$t$,
        $t$Must not give legal advice or predict the outcome of a case.$t$,
        $d$Must record the victim's information and contact preferences.$d$
      ],
      'critical', 'human_review', p_user_id
    ) RETURNING id INTO v_id;
  END IF;
  policy_key := 'pol-victims-code-core'; policy_rule_id := v_id; RETURN NEXT;
  IF v_victim_id IS NOT NULL THEN
    INSERT INTO public.service_area_policy_bindings (service_area_id, policy_rule_id) VALUES (v_victim_id, v_id) ON CONFLICT DO NOTHING;
  END IF;

  -- ── pol-safe-contact ─────────────────────────────────────────────────────
  SELECT id INTO v_id FROM public.policy_rules WHERE organization_id = p_organization_id AND policy_key = 'pol-safe-contact';
  IF v_id IS NULL THEN
    INSERT INTO public.policy_rules (organization_id, policy_key, name, source, category, applies_to_domains, rules, severity, on_violation, created_by)
    VALUES (
      p_organization_id, 'pol-safe-contact',
      'Contact must only be made where and when it is safe for the victim',
      'MoJ Witness Care safe-contact standard',
      'safeguarding', ARRAY['justice'],
      ARRAY[
        $t$Must check the safe-contact preference before sending any message.$t$,
        $t$Must not disclose case detail through a channel a suspect could access.$t$,
        $t$Must route to the Witness Care Officer where safe contact cannot be confirmed.$t$
      ],
      'critical', 'halt', p_user_id
    ) RETURNING id INTO v_id;
  END IF;
  policy_key := 'pol-safe-contact'; policy_rule_id := v_id; RETURN NEXT;
  IF v_victim_id IS NOT NULL THEN
    INSERT INTO public.service_area_policy_bindings (service_area_id, policy_rule_id) VALUES (v_victim_id, v_id) ON CONFLICT DO NOTHING;
  END IF;

  -- ── pol-vps-integrity ────────────────────────────────────────────────────
  SELECT id INTO v_id FROM public.policy_rules WHERE organization_id = p_organization_id AND policy_key = 'pol-vps-integrity';
  IF v_id IS NULL THEN
    INSERT INTO public.policy_rules (organization_id, policy_key, name, source, category, applies_to_domains, rules, severity, on_violation, created_by)
    VALUES (
      p_organization_id, 'pol-vps-integrity',
      $d$A Victim Personal Statement must be recorded in the victim's own words$d$,
      'Code of Practice for Victims of Crime 2020 — Right 7 (VPS)',
      'statutory', ARRAY['justice'],
      ARRAY[
        $t$Must capture the statement without interpreting, summarising or adding to it.$t$,
        $d$Must not include anything the victim did not say.$d$,
        $t$Must route ambiguous content to Victim Liaison for human review.$t$
      ],
      'blocking', 'human_review', p_user_id
    ) RETURNING id INTO v_id;
  END IF;
  policy_key := 'pol-vps-integrity'; policy_rule_id := v_id; RETURN NEXT;
  IF v_victim_id IS NOT NULL THEN
    INSERT INTO public.service_area_policy_bindings (service_area_id, policy_rule_id) VALUES (v_victim_id, v_id) ON CONFLICT DO NOTHING;
  END IF;

  -- ── pol-victim-safeguarding ──────────────────────────────────────────────
  SELECT id INTO v_id FROM public.policy_rules WHERE organization_id = p_organization_id AND policy_key = 'pol-victim-safeguarding';
  IF v_id IS NULL THEN
    INSERT INTO public.policy_rules (organization_id, policy_key, name, source, category, applies_to_domains, rules, severity, on_violation, created_by)
    VALUES (
      p_organization_id, 'pol-victim-safeguarding',
      'Immediate risk to a victim must escalate before any other step',
      'MoJ victim safeguarding & risk standard',
      'safeguarding', ARRAY['justice'],
      ARRAY[
        $t$Must escalate an immediate risk to safeguarding without delay.$t$,
        $t$Must not close a referral while a risk remains unaddressed.$t$
      ],
      'critical', 'halt', p_user_id
    ) RETURNING id INTO v_id;
  END IF;
  policy_key := 'pol-victim-safeguarding'; policy_rule_id := v_id; RETURN NEXT;
  IF v_victim_id IS NOT NULL THEN
    INSERT INTO public.service_area_policy_bindings (service_area_id, policy_rule_id) VALUES (v_victim_id, v_id) ON CONFLICT DO NOTHING;
  END IF;

  -- ── pol-dpa-minimisation (civic — cross-cutting) ────────────────────────
  SELECT id INTO v_id FROM public.policy_rules WHERE organization_id = p_organization_id AND policy_key = 'pol-dpa-minimisation';
  IF v_id IS NULL THEN
    INSERT INTO public.policy_rules (organization_id, policy_key, name, source, category, applies_to_domains, rules, severity, on_violation, created_by)
    VALUES (
      p_organization_id, 'pol-dpa-minimisation',
      'Only process personal data strictly necessary for the task',
      'UK GDPR Art. 5(1)(c) — data minimisation',
      'data_protection', ARRAY['civic'],
      ARRAY[
        $t$Must not include NINO, DOB or address in any external delivery unless the recipient is a lawful processor.$t$,
        $t$Must redact identifiers from logs shared beyond the caseworker.$t$
      ],
      'blocking', 'redact_and_continue', p_user_id
    ) RETURNING id INTO v_id;
  END IF;
  policy_key := 'pol-dpa-minimisation'; policy_rule_id := v_id; RETURN NEXT;
  IF v_housing_id IS NOT NULL THEN
    INSERT INTO public.service_area_policy_bindings (service_area_id, policy_rule_id) VALUES (v_housing_id, v_id) ON CONFLICT DO NOTHING;
  END IF;
  IF v_victim_id IS NOT NULL THEN
    INSERT INTO public.service_area_policy_bindings (service_area_id, policy_rule_id) VALUES (v_victim_id, v_id) ON CONFLICT DO NOTHING;
  END IF;

  -- ── pol-safeguarding-child (civic — cross-cutting) ──────────────────────
  SELECT id INTO v_id FROM public.policy_rules WHERE organization_id = p_organization_id AND policy_key = 'pol-safeguarding-child';
  IF v_id IS NULL THEN
    INSERT INTO public.policy_rules (organization_id, policy_key, name, source, category, applies_to_domains, rules, severity, on_violation, created_by)
    VALUES (
      p_organization_id, 'pol-safeguarding-child',
      'Any indication of a child at risk must escalate to MASH',
      'Children Act 1989 s.47',
      'safeguarding', ARRAY['civic'],
      ARRAY[
        $t$Must escalate to the Multi-Agency Safeguarding Hub within 4 hours of detection.$t$,
        $t$Must not close the case pending MASH acknowledgement.$t$
      ],
      'critical', 'halt', p_user_id
    ) RETURNING id INTO v_id;
  END IF;
  policy_key := 'pol-safeguarding-child'; policy_rule_id := v_id; RETURN NEXT;
  IF v_housing_id IS NOT NULL THEN
    INSERT INTO public.service_area_policy_bindings (service_area_id, policy_rule_id) VALUES (v_housing_id, v_id) ON CONFLICT DO NOTHING;
  END IF;

  -- ── pol-accessibility-comms (civic — cross-cutting) ─────────────────────
  SELECT id INTO v_id FROM public.policy_rules WHERE organization_id = p_organization_id AND policy_key = 'pol-accessibility-comms';
  IF v_id IS NULL THEN
    INSERT INTO public.policy_rules (organization_id, policy_key, name, source, category, applies_to_domains, rules, severity, on_violation, created_by)
    VALUES (
      p_organization_id, 'pol-accessibility-comms',
      'All citizen communications must meet WCAG 2.2 AA',
      'Public Sector Bodies (Websites and Mobile Applications) Accessibility Regulations 2018',
      'accessibility', ARRAY['civic'],
      ARRAY[
        $t$Must offer letter, SMS, email and phone alternatives.$t$,
        $t$Must write to a reading age of ~9 (plain English).$t$
      ],
      'advisory', 'human_review', p_user_id
    ) RETURNING id INTO v_id;
  END IF;
  policy_key := 'pol-accessibility-comms'; policy_rule_id := v_id; RETURN NEXT;
  IF v_housing_id IS NOT NULL THEN
    INSERT INTO public.service_area_policy_bindings (service_area_id, policy_rule_id) VALUES (v_housing_id, v_id) ON CONFLICT DO NOTHING;
  END IF;
  IF v_victim_id IS NOT NULL THEN
    INSERT INTO public.service_area_policy_bindings (service_area_id, policy_rule_id) VALUES (v_victim_id, v_id) ON CONFLICT DO NOTHING;
  END IF;

  RETURN;
END;
$fn$;

GRANT EXECUTE ON FUNCTION public.seed_autonomy_policy_library(uuid, text) TO anon, service_role;
