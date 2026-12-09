-- ============================================================================
-- Autonomy platform — Phase 1 fix: seed baseline procedure versions.
-- ============================================================================
-- Supersedes 20260718120001_seed_autonomy_demo_rpc.sql via CREATE OR REPLACE
-- (same idiom as 20260514000003_routine_library_anon_rls.sql fixing
-- 20260414000001_routine_library.sql) — the original seed function inserted
-- star_definitions rows directly but never called publish_star_version, so
-- every seeded procedure would sit at latest_version = 0 with no row in
-- star_versions at all. That contradicts the product's own claim ("every
-- change is versioned and released through Assurance") and leaves nothing
-- for Procedure Studio's version display or Releases to show. This adds one
-- publish_star_version(...) call per procedure — an unlocked v1, changelog
-- "Initial seeded version." — right after each star_definitions insert, so
-- freshly seeded procedures start with a real, visible version history.
--
-- Seed data can't be baked into the migration itself in a multi-tenant app —
-- there is no fixed `organization_id` to seed against. Instead this ships a
-- SECURITY DEFINER RPC, callable once per organisation (from the frontend,
-- in a later phase), that idempotently creates the Housing and Victims of
-- Crime Support service areas with their real procedures.
--
-- Five of the seven procedures already modelled in the frontend demo have a
-- complete conversation-lane canvas (proc-damp-mould, and all four Victims
-- of Crime Support procedures); those are seeded here with real, executable
-- canvas_data in the exact shape `star-executor` expects. The remaining two
-- housing procedures (proc-repairs-triage, proc-asb-report) only have the
-- simpler business-view shape in the frontend mock and are deliberately left
-- for a follow-up migration once their conversation-lane canvases exist.
--
-- Idempotency: re-running for the same organisation is a no-op — each
-- service area is looked up by (organization_id, slug) and each procedure by
-- (service_area_id, procedure_key) before inserting anything. Note this
-- means the publish_star_version calls below only ever fire once per
-- procedure per organisation too, inside the same `IF v_star_id IS NULL`
-- guard as the star_definitions insert.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.seed_autonomy_demo_content(
  p_organization_id UUID,
  p_user_id TEXT
)
RETURNS TABLE(service_area_id UUID, procedure_key TEXT, star_definition_id UUID)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_housing_id UUID;
  v_victim_id UUID;
  v_star_id UUID;
  -- star_versions.canvas_data is NOT NULL — captured via RETURNING right
  -- after each star_definitions insert so publish_star_version below gets a
  -- real snapshot without re-embedding the canvas JSON a third time.
  v_canvas_json JSONB;
BEGIN
  -- ── Housing service area ───────────────────────────────────────────────────
  INSERT INTO public.service_areas (
    organization_id, slug, name, description, domain, domain_pack, tenant_overlay,
    accent, channels, connected_systems, guidance, escalation_routes,
    deployment_posture, outcome_metrics, ready, created_by
  ) VALUES (
    p_organization_id, 'housing', 'Housing',
    'Resolve repairs, damp and mould, inspections, evidence, no-access and resident updates through governed housing procedures.',
    'housing', 'Housing v1.0', 'Camden v0.4', '#0F766E',
    ARRAY['Web chat', 'WhatsApp', 'SMS', 'Voice / IVR', 'Staff console'],
    ARRAY['NEC Housing', 'MRI', 'Aareon', 'Civica Cx', 'GOV.UK Notify'],
    '{"tone":"Warm, plain English","readingAge":"Age 9","answerLength":"Short — 2–3 sentences"}'::jsonb,
    ARRAY['Damp & mould specialist queue', 'Duty manager', 'Safeguarding', 'Complaints'],
    'Resident-facing web chat + staff console',
    ARRAY['Resolution rate', 'Awaab statutory clock', 'Escalation rate', 'Evidence completeness'],
    true, p_user_id
  )
  ON CONFLICT (organization_id, slug) DO UPDATE SET updated_at = now()
  RETURNING id INTO v_housing_id;

  -- ── Victims of Crime Support service area ──────────────────────────────────
  INSERT INTO public.service_areas (
    organization_id, slug, name, description, organisation_label, domain, domain_pack,
    tenant_overlay, accent, channels, connected_systems, guidance, escalation_routes,
    deployment_posture, outcome_metrics, ready, created_by
  ) VALUES (
    p_organization_id, 'victim-support', 'Victims of Crime Support',
    $d$Coordinate the whole victim journey — case updates, personal statements, court preparation and support referrals — as one governed operating layer across the criminal justice system.$d$,
    'Ministry of Justice', 'justice', 'Justice v1.0', 'MoJ v0.3', '#0F766E',
    ARRAY['Web chat', 'WhatsApp', 'SMS', 'Voice / IVR', 'Witness care console'],
    ARRAY['CJS Common Platform', 'Witness Management System', 'Victim Support CRM', 'GOV.UK Notify'],
    '{"tone":"Warm, trauma-informed","readingAge":"Age 9–11","answerLength":"Short, gentle, with clear next step"}'::jsonb,
    ARRAY['Witness Care Officer', 'Victim Liaison Unit', 'Safeguarding', $t$Victims' Code complaint$t$],
    'Victim-facing concierge + witness care console',
    ARRAY[$t$Victims' Code compliance$t$, 'Case-update timeliness', 'VPS completion', 'Support referral uptake'],
    true, p_user_id
  )
  ON CONFLICT (organization_id, slug) DO UPDATE SET updated_at = now()
  RETURNING id INTO v_victim_id;

  -- ── proc-damp-mould (Housing) ───────────────────────────────────────────────
  SELECT sap.star_definition_id INTO v_star_id
    FROM public.service_area_procedures sap
    WHERE sap.service_area_id = v_housing_id AND sap.procedure_key = 'proc-damp-mould';

  IF v_star_id IS NULL THEN
    INSERT INTO public.star_definitions (
      organization_id, name, description, direction, trigger_type, trigger_config,
      context_scope, action_chain, autonomy_level, delivery_channels, enabled,
      canvas_data, created_by
    ) VALUES (
      p_organization_id, 'Damp & Mould Report',
      $d$End-to-end intake for damp & mould. Captures property + symptoms, applies Awaab's Law timescales, checks vulnerability, creates a case in NEC Housing, and confirms with the resident.$d$,
      'cross_functional', 'event', '{}'::jsonb, '[]'::jsonb, '[]'::jsonb, 'approve',
      ARRAY['govuk_notify'], true,
      $j$
      {
        "nodes": [
          {"id":"conv-trigger","type":"conversationTriggerNode","position":{"x":0,"y":40},"data":{"label":"Resident message","channel":"web_chat","actor":"Resident"}},
          {"id":"router","type":"intentRouterNode","position":{"x":300,"y":40},"data":{"label":"Route housing conversation","serviceArea":"Housing","confidenceThreshold":0.82,"candidateProcedures":["proc-damp-mould","proc-emergency-repair","proc-repair-status"]}},
          {"id":"capture","type":"captureClarifyNode","position":{"x":600,"y":40},"data":{"label":"Collect damp & mould details","procedureId":"proc-damp-mould","procedureName":"Damp & Mould Report","fields":[1,2,3,4,5,6,7,8]}},
          {"id":"invoke","type":"procedureInvocationNode","position":{"x":900,"y":40},"data":{"label":"Start Damp & Mould procedure","procedureId":"proc-damp-mould","procedureName":"Damp & Mould Report","procedureVersion":"v1.4"}},
          {"id":"escalation","type":"conversationEscalationNode","position":{"x":300,"y":320},"data":{"label":"Escalate → specialist","destination":"Damp & mould specialist queue","slaTarget":"2 hours"}},
          {"id":"ds","type":"dataSourceNode","position":{"x":900,"y":340},"data":{"label":"Tenancy & repair history","source":"nec_housing","objects":["tenancy","property","work_order","vulnerability_flag"]}},
          {"id":"think","type":"thinkNode","position":{"x":1180,"y":340},"data":{"label":"Triage: mould vs condensation","mode":"structured"}},
          {"id":"policy","type":"policyGateNode","position":{"x":1460,"y":340},"data":{"label":"Awaab's Law timescales","policyId":"pol-awaab","policyName":"Awaab's Law — damp & mould","severity":"critical","onViolation":"human_review"}},
          {"id":"update","type":"systemUpdateNode","position":{"x":1760,"y":200},"data":{"label":"Raise hazard work order","channel":"nec_housing","primaryObject":"work_order","logicalAction":"create"}},
          {"id":"handback","type":"conversationHandbackNode","position":{"x":1760,"y":470},"data":{"label":"Ask resident for photos","handbackType":"Evidence request","recipient":"Resident"}},
          {"id":"deliver","type":"deliveryNode","position":{"x":2060,"y":320},"data":{"label":"Update resident","channel":"govuk_notify","veeDestinations":["sms","email"]}},
          {"id":"end","type":"endNode","position":{"x":2340,"y":320},"data":{"label":"Case tracked"}}
        ],
        "edges": [
          {"id":"c1","source":"conv-trigger","sourceHandle":"out","target":"router"},
          {"id":"c2","source":"router","sourceHandle":"out","target":"capture"},
          {"id":"c3","source":"router","sourceHandle":"fallback","target":"escalation","label":"low confidence"},
          {"id":"c4","source":"capture","sourceHandle":"out","target":"invoke"},
          {"id":"c5","source":"invoke","sourceHandle":"out","target":"ds","animated":true,"style":{"strokeDasharray":"6 4","stroke":"#0E7490"}},
          {"id":"c6","source":"ds","target":"think"},
          {"id":"c7","source":"think","target":"policy"},
          {"id":"c8","source":"policy","sourceHandle":"allow","target":"update"},
          {"id":"c9","source":"policy","sourceHandle":"deny","target":"escalation"},
          {"id":"c10","source":"update","target":"handback"},
          {"id":"c11","source":"update","target":"deliver"},
          {"id":"c12","source":"handback","sourceHandle":"out","target":"deliver"},
          {"id":"c13","source":"deliver","target":"end"}
        ]
      }
      $j$::jsonb, p_user_id
    )
    RETURNING id, canvas_data INTO v_star_id, v_canvas_json;

    PERFORM public.publish_star_version(
      v_star_id, v_canvas_json, 'Damp & Mould Report', NULL, NULL,
      'Initial seeded version.', false, NULL, p_user_id
    );

    INSERT INTO public.service_area_procedures (
      service_area_id, star_definition_id, procedure_key, intent, status, owner_role,
      sla_hours, policy_bindings, signals, evidence_kinds
    ) VALUES (
      v_housing_id, v_star_id, 'proc-damp-mould', 'Resident reports damp or mould in their home',
      'live', 'Housing Service Owner', 24,
      $j$[{"id":"p1","title":"Awaab's Law timescales","ref":"HRA-2023-§10A"},{"id":"p2","title":"Vulnerability safeguarding","ref":"Camden-SAFEG-v2"},{"id":"p3","title":"Data minimisation & consent","ref":"UK-GDPR-Art5"}]$j$::jsonb,
      $j$[{"label":"Autonomous resolution","value":"71%","hint":"+13pp / 12w"},{"label":"24h clock met","value":"96%"},{"label":"Cost / resolved","value":"£4.20"},{"label":"Human exceptions","value":"12%"}]$j$::jsonb,
      ARRAY['Resident transcript', 'Uploaded photos', 'Policy citation', 'Connector call', 'Approval decision', 'Outbound notification']
    );
  END IF;

  service_area_id := v_housing_id; procedure_key := 'proc-damp-mould'; star_definition_id := v_star_id;
  RETURN NEXT;

  -- ── proc-victim-case-update (Victims of Crime Support) ─────────────────────
  SELECT sap.star_definition_id INTO v_star_id
    FROM public.service_area_procedures sap
    WHERE sap.service_area_id = v_victim_id AND sap.procedure_key = 'proc-victim-case-update';

  IF v_star_id IS NULL THEN
    INSERT INTO public.star_definitions (
      organization_id, name, description, direction, trigger_type, trigger_config,
      context_scope, action_chain, autonomy_level, delivery_channels, enabled,
      canvas_data, created_by
    ) VALUES (
      p_organization_id, 'Victim Support and Case Update',
      $d$The spine of the victim journey. Confirms identity, checks how it is safe to make contact, retrieves the current case position from the Common Platform, explains it in plain, trauma-informed language, and records the victim's contact and information preferences under the Victims' Code.$d$,
      'cross_functional', 'event', '{}'::jsonb, '[]'::jsonb, '[]'::jsonb, 'approve',
      ARRAY['govuk_notify'], true,
      $j$
      {
        "nodes": [
          {"id":"conv-trigger","type":"conversationTriggerNode","position":{"x":0,"y":40},"data":{"label":"Victim message","channel":"web_chat","actor":"Resident"}},
          {"id":"router","type":"intentRouterNode","position":{"x":300,"y":40},"data":{"label":"Route victim support conversation","serviceArea":"Victim Support","confidenceThreshold":0.82,"candidateProcedures":["proc-victim-case-update","proc-court-preparation","proc-recovery-support"]}},
          {"id":"capture","type":"captureClarifyNode","position":{"x":600,"y":40},"data":{"label":"Confirm identity & case reference","procedureId":"proc-victim-case-update","procedureName":"Victim Support and Case Update","fields":[1,2,3]}},
          {"id":"invoke","type":"procedureInvocationNode","position":{"x":900,"y":40},"data":{"label":"Start Victim Support and Case Update","procedureId":"proc-victim-case-update","procedureName":"Victim Support and Case Update","procedureVersion":"v1.2"}},
          {"id":"escalation","type":"conversationEscalationNode","position":{"x":300,"y":320},"data":{"label":"Escalate → Witness Care Officer","destination":"Witness Care Officer","slaTarget":"1 working day"}},
          {"id":"ds","type":"dataSourceNode","position":{"x":900,"y":340},"data":{"label":"Case position & hearings","source":"cjs_common_platform","objects":["criminal_case","hearing","victim"]}},
          {"id":"think","type":"thinkNode","position":{"x":1180,"y":340},"data":{"label":"Explain status in plain English","mode":"structured"}},
          {"id":"policy","type":"policyGateNode","position":{"x":1460,"y":340},"data":{"label":"Victims' Code — right to information","policyId":"pol-victims-code-core","policyName":"Victims' Code — right to information","severity":"critical","onViolation":"human_review"}},
          {"id":"update","type":"systemUpdateNode","position":{"x":1760,"y":200},"data":{"label":"Record contact preferences","channel":"witness_management","primaryObject":"contact_preference","logicalAction":"update"}},
          {"id":"handback","type":"conversationHandbackNode","position":{"x":1760,"y":470},"data":{"label":"Confirm how to keep in touch","handbackType":"Preference confirmation","recipient":"Resident"}},
          {"id":"deliver","type":"deliveryNode","position":{"x":2060,"y":320},"data":{"label":"Send plain-English update","channel":"govuk_notify","veeDestinations":["sms","email"]}},
          {"id":"end","type":"endNode","position":{"x":2340,"y":320},"data":{"label":"Victim informed"}}
        ],
        "edges": [
          {"id":"c1","source":"conv-trigger","sourceHandle":"out","target":"router"},
          {"id":"c2","source":"router","sourceHandle":"out","target":"capture"},
          {"id":"c3","source":"router","sourceHandle":"fallback","target":"escalation","label":"low confidence"},
          {"id":"c4","source":"capture","sourceHandle":"out","target":"invoke"},
          {"id":"c5","source":"invoke","sourceHandle":"out","target":"ds","animated":true,"style":{"strokeDasharray":"6 4","stroke":"#0E7490"}},
          {"id":"c6","source":"ds","target":"think"},
          {"id":"c7","source":"think","target":"policy"},
          {"id":"c8","source":"policy","sourceHandle":"allow","target":"update"},
          {"id":"c9","source":"policy","sourceHandle":"deny","target":"escalation"},
          {"id":"c10","source":"update","target":"handback"},
          {"id":"c11","source":"update","target":"deliver"},
          {"id":"c12","source":"handback","sourceHandle":"out","target":"deliver"},
          {"id":"c13","source":"deliver","target":"end"}
        ]
      }
      $j$::jsonb, p_user_id
    )
    RETURNING id, canvas_data INTO v_star_id, v_canvas_json;

    PERFORM public.publish_star_version(
      v_star_id, v_canvas_json, 'Victim Support and Case Update', NULL, NULL,
      'Initial seeded version.', false, NULL, p_user_id
    );

    INSERT INTO public.service_area_procedures (
      service_area_id, star_definition_id, procedure_key, intent, status, owner_role,
      sla_hours, policy_bindings, signals, evidence_kinds
    ) VALUES (
      v_victim_id, v_star_id, 'proc-victim-case-update',
      'Victim asks where their case is up to or how they will be kept informed',
      'live', 'Witness Care Service Owner', 24,
      $j$[{"id":"p1","title":"Victims' Code — Right to information","ref":"VC-2020-R6"},{"id":"p2","title":"Safe contact","ref":"MoJ-SAFEC-v2"},{"id":"p3","title":"Case explanation integrity","ref":"MoJ-EXPL-v1"}]$j$::jsonb,
      $j$[{"label":"Autonomous resolution","value":"64%","hint":"+9pp / 12w"},{"label":"Update within 1 working day","value":"92%"},{"label":"Cost / resolved","value":"£3.80"},{"label":"Human exceptions","value":"18%"}]$j$::jsonb,
      ARRAY['Victim transcript', 'Identity confirmation', 'Safe-contact check', 'Common Platform call', 'Policy citation', 'Outbound update']
    );
  END IF;

  service_area_id := v_victim_id; procedure_key := 'proc-victim-case-update'; star_definition_id := v_star_id;
  RETURN NEXT;

  -- ── proc-victim-statement (Victims of Crime Support) ───────────────────────
  SELECT sap.star_definition_id INTO v_star_id
    FROM public.service_area_procedures sap
    WHERE sap.service_area_id = v_victim_id AND sap.procedure_key = 'proc-victim-statement';

  IF v_star_id IS NULL THEN
    INSERT INTO public.star_definitions (
      organization_id, name, description, direction, trigger_type, trigger_config,
      context_scope, action_chain, autonomy_level, delivery_channels, enabled,
      canvas_data, created_by
    ) VALUES (
      p_organization_id, 'Victim Personal Statement',
      $d$Supports a victim to make or update their Victim Personal Statement — their own account of how the crime has affected them. Explains what a VPS is and is not, captures it in the victim's own words, applies integrity controls so nothing is added or interpreted, and lodges it against the case.$d$,
      'cross_functional', 'event', '{}'::jsonb, '[]'::jsonb, '[]'::jsonb, 'approve',
      ARRAY['govuk_notify'], true,
      $j$
      {
        "nodes": [
          {"id":"conv-trigger","type":"conversationTriggerNode","position":{"x":0,"y":40},"data":{"label":"Victim message","channel":"web_chat","actor":"Resident"}},
          {"id":"router","type":"intentRouterNode","position":{"x":300,"y":40},"data":{"label":"Route victim support conversation","serviceArea":"Victim Support","confidenceThreshold":0.82,"candidateProcedures":["proc-victim-statement"]}},
          {"id":"capture","type":"captureClarifyNode","position":{"x":600,"y":40},"data":{"label":"Capture the statement in your words","procedureId":"proc-victim-statement","procedureName":"Victim Personal Statement","fields":[1,2,3,4]}},
          {"id":"invoke","type":"procedureInvocationNode","position":{"x":900,"y":40},"data":{"label":"Start Victim Personal Statement","procedureId":"proc-victim-statement","procedureName":"Victim Personal Statement","procedureVersion":"v1.0"}},
          {"id":"escalation","type":"conversationEscalationNode","position":{"x":300,"y":320},"data":{"label":"Escalate → Victim Liaison","destination":"Victim Liaison Unit","slaTarget":"2 working days"}},
          {"id":"ds","type":"dataSourceNode","position":{"x":900,"y":340},"data":{"label":"Case & existing VPS","source":"witness_management","objects":["victim","criminal_case","victim_personal_statement"]}},
          {"id":"think","type":"thinkNode","position":{"x":1180,"y":340},"data":{"label":"Check against integrity rules","mode":"structured"}},
          {"id":"policy","type":"policyGateNode","position":{"x":1460,"y":340},"data":{"label":"VPS integrity — own words only","policyId":"pol-vps-integrity","policyName":"VPS integrity — own words only","severity":"blocking","onViolation":"human_review"}},
          {"id":"update","type":"systemUpdateNode","position":{"x":1760,"y":200},"data":{"label":"Lodge VPS against case","channel":"witness_management","primaryObject":"victim_personal_statement","logicalAction":"create"}},
          {"id":"handback","type":"conversationHandbackNode","position":{"x":1760,"y":470},"data":{"label":"Confirm the statement is complete","handbackType":"Confirmation","recipient":"Resident"}},
          {"id":"deliver","type":"deliveryNode","position":{"x":2060,"y":320},"data":{"label":"Confirm the VPS is lodged","channel":"govuk_notify","veeDestinations":["email"]}},
          {"id":"end","type":"endNode","position":{"x":2340,"y":320},"data":{"label":"VPS lodged"}}
        ],
        "edges": [
          {"id":"c1","source":"conv-trigger","sourceHandle":"out","target":"router"},
          {"id":"c2","source":"router","sourceHandle":"out","target":"capture"},
          {"id":"c3","source":"router","sourceHandle":"fallback","target":"escalation","label":"low confidence"},
          {"id":"c4","source":"capture","sourceHandle":"out","target":"invoke"},
          {"id":"c5","source":"invoke","sourceHandle":"out","target":"ds","animated":true,"style":{"strokeDasharray":"6 4","stroke":"#0E7490"}},
          {"id":"c6","source":"ds","target":"think"},
          {"id":"c7","source":"think","target":"policy"},
          {"id":"c8","source":"policy","sourceHandle":"allow","target":"update"},
          {"id":"c9","source":"policy","sourceHandle":"deny","target":"escalation"},
          {"id":"c10","source":"update","target":"handback"},
          {"id":"c11","source":"update","target":"deliver"},
          {"id":"c12","source":"handback","sourceHandle":"out","target":"deliver"},
          {"id":"c13","source":"deliver","target":"end"}
        ]
      }
      $j$::jsonb, p_user_id
    )
    RETURNING id, canvas_data INTO v_star_id, v_canvas_json;

    PERFORM public.publish_star_version(
      v_star_id, v_canvas_json, 'Victim Personal Statement', NULL, NULL,
      'Initial seeded version.', false, NULL, p_user_id
    );

    INSERT INTO public.service_area_procedures (
      service_area_id, star_definition_id, procedure_key, intent, status, owner_role,
      sla_hours, policy_bindings, signals, evidence_kinds
    ) VALUES (
      v_victim_id, v_star_id, 'proc-victim-statement',
      'Victim wants to make, update or ask about a Victim Personal Statement',
      'live', 'Victim Liaison Lead', 48,
      $j$[{"id":"p1","title":"Victims' Code — Right to make a VPS","ref":"VC-2020-R7"},{"id":"p2","title":"VPS integrity","ref":"MoJ-VPS-v1"},{"id":"p3","title":"Data minimisation & consent","ref":"UK-GDPR-Art5"}]$j$::jsonb,
      $j$[{"label":"Autonomous resolution","value":"58%"},{"label":"VPS lodged within SLA","value":"90%"},{"label":"Human exceptions","value":"22%"}]$j$::jsonb,
      ARRAY['Victim transcript', 'VPS draft', 'Consent record', 'Policy citation', 'Common Platform call']
    );
  END IF;

  service_area_id := v_victim_id; procedure_key := 'proc-victim-statement'; star_definition_id := v_star_id;
  RETURN NEXT;

  -- ── proc-court-preparation (Victims of Crime Support) ──────────────────────
  SELECT sap.star_definition_id INTO v_star_id
    FROM public.service_area_procedures sap
    WHERE sap.service_area_id = v_victim_id AND sap.procedure_key = 'proc-court-preparation';

  IF v_star_id IS NULL THEN
    INSERT INTO public.star_definitions (
      organization_id, name, description, direction, trigger_type, trigger_config,
      context_scope, action_chain, autonomy_level, delivery_channels, enabled,
      canvas_data, created_by
    ) VALUES (
      p_organization_id, 'Court Preparation',
      'Prepares a victim for a hearing. Retrieves the hearing details, checks and requests special measures (screens, video link, separate entrance), explains what will happen on the day in gentle language, and books a familiarisation visit where wanted.',
      'cross_functional', 'event', '{}'::jsonb, '[]'::jsonb, '[]'::jsonb, 'approve',
      ARRAY['govuk_notify'], true,
      $j$
      {
        "nodes": [
          {"id":"conv-trigger","type":"conversationTriggerNode","position":{"x":0,"y":40},"data":{"label":"Victim message","channel":"web_chat","actor":"Resident"}},
          {"id":"router","type":"intentRouterNode","position":{"x":300,"y":40},"data":{"label":"Route victim support conversation","serviceArea":"Victim Support","confidenceThreshold":0.82,"candidateProcedures":["proc-court-preparation"]}},
          {"id":"capture","type":"captureClarifyNode","position":{"x":600,"y":40},"data":{"label":"Confirm hearing & any worries","procedureId":"proc-court-preparation","procedureName":"Court Preparation","fields":[1,2,3,4]}},
          {"id":"invoke","type":"procedureInvocationNode","position":{"x":900,"y":40},"data":{"label":"Start Court Preparation","procedureId":"proc-court-preparation","procedureName":"Court Preparation","procedureVersion":"v1.1"}},
          {"id":"escalation","type":"conversationEscalationNode","position":{"x":300,"y":320},"data":{"label":"Escalate → Witness Care Officer","destination":"Witness Care Officer","slaTarget":"1 working day"}},
          {"id":"ds","type":"dataSourceNode","position":{"x":900,"y":340},"data":{"label":"Hearing details","source":"cjs_common_platform","objects":["hearing","criminal_case","victim"]}},
          {"id":"think","type":"thinkNode","position":{"x":1180,"y":340},"data":{"label":"Assess special-measures needs","mode":"structured"}},
          {"id":"policy","type":"policyGateNode","position":{"x":1460,"y":340},"data":{"label":"Special measures eligibility","policyId":"pol-safe-contact","policyName":"Special measures eligibility","severity":"blocking","onViolation":"human_review"}},
          {"id":"update","type":"systemUpdateNode","position":{"x":1760,"y":200},"data":{"label":"Request special measures","channel":"witness_management","primaryObject":"special_measures_request","logicalAction":"create"}},
          {"id":"handback","type":"conversationHandbackNode","position":{"x":1760,"y":470},"data":{"label":"Offer a familiarisation visit","handbackType":"Offer","recipient":"Resident"}},
          {"id":"deliver","type":"deliveryNode","position":{"x":2060,"y":320},"data":{"label":"Send \"what to expect\" guide","channel":"govuk_notify","veeDestinations":["sms","email"]}},
          {"id":"end","type":"endNode","position":{"x":2340,"y":320},"data":{"label":"Victim prepared"}}
        ],
        "edges": [
          {"id":"c1","source":"conv-trigger","sourceHandle":"out","target":"router"},
          {"id":"c2","source":"router","sourceHandle":"out","target":"capture"},
          {"id":"c3","source":"router","sourceHandle":"fallback","target":"escalation","label":"low confidence"},
          {"id":"c4","source":"capture","sourceHandle":"out","target":"invoke"},
          {"id":"c5","source":"invoke","sourceHandle":"out","target":"ds","animated":true,"style":{"strokeDasharray":"6 4","stroke":"#0E7490"}},
          {"id":"c6","source":"ds","target":"think"},
          {"id":"c7","source":"think","target":"policy"},
          {"id":"c8","source":"policy","sourceHandle":"allow","target":"update"},
          {"id":"c9","source":"policy","sourceHandle":"deny","target":"escalation"},
          {"id":"c10","source":"update","target":"handback"},
          {"id":"c11","source":"update","target":"deliver"},
          {"id":"c12","source":"handback","sourceHandle":"out","target":"deliver"},
          {"id":"c13","source":"deliver","target":"end"}
        ]
      }
      $j$::jsonb, p_user_id
    )
    RETURNING id, canvas_data INTO v_star_id, v_canvas_json;

    PERFORM public.publish_star_version(
      v_star_id, v_canvas_json, 'Court Preparation', NULL, NULL,
      'Initial seeded version.', false, NULL, p_user_id
    );

    INSERT INTO public.service_area_procedures (
      service_area_id, star_definition_id, procedure_key, intent, status, owner_role,
      sla_hours, policy_bindings, signals, evidence_kinds
    ) VALUES (
      v_victim_id, v_star_id, 'proc-court-preparation',
      'Victim is anxious about attending court or wants to know what to expect',
      'live', 'Witness Care Service Owner', 24,
      $j$[{"id":"p1","title":"Victims' Code — Right to information","ref":"VC-2020-R6"},{"id":"p2","title":"Special measures","ref":"MoJ-SPMEA-v1"},{"id":"p3","title":"Safe contact","ref":"MoJ-SAFEC-v2"}]$j$::jsonb,
      $j$[{"label":"Autonomous resolution","value":"61%"},{"label":"Special measures requested in time","value":"95%"},{"label":"Human exceptions","value":"19%"}]$j$::jsonb,
      ARRAY['Victim transcript', 'Hearing details', 'Special-measures request', 'Policy citation', 'Outbound update']
    );
  END IF;

  service_area_id := v_victim_id; procedure_key := 'proc-court-preparation'; star_definition_id := v_star_id;
  RETURN NEXT;

  -- ── proc-recovery-support (Victims of Crime Support) ───────────────────────
  SELECT sap.star_definition_id INTO v_star_id
    FROM public.service_area_procedures sap
    WHERE sap.service_area_id = v_victim_id AND sap.procedure_key = 'proc-recovery-support';

  IF v_star_id IS NULL THEN
    INSERT INTO public.star_definitions (
      organization_id, name, description, direction, trigger_type, trigger_config,
      context_scope, action_chain, autonomy_level, delivery_channels, enabled,
      canvas_data, created_by
    ) VALUES (
      p_organization_id, 'Recovery and Support Referral',
      'Matches a victim to the right emotional, practical or specialist support. Runs a gentle needs and risk check, confirms safe contact and consent, refers into the appropriate service, and follows up so no one is left without a response.',
      'cross_functional', 'event', '{}'::jsonb, '[]'::jsonb, '[]'::jsonb, 'approve',
      ARRAY['govuk_notify'], true,
      $j$
      {
        "nodes": [
          {"id":"conv-trigger","type":"conversationTriggerNode","position":{"x":0,"y":40},"data":{"label":"Victim message","channel":"web_chat","actor":"Resident"}},
          {"id":"router","type":"intentRouterNode","position":{"x":300,"y":40},"data":{"label":"Route victim support conversation","serviceArea":"Victim Support","confidenceThreshold":0.82,"candidateProcedures":["proc-recovery-support"]}},
          {"id":"capture","type":"captureClarifyNode","position":{"x":600,"y":40},"data":{"label":"Gentle needs & risk check","procedureId":"proc-recovery-support","procedureName":"Recovery and Support Referral","fields":[1,2,3,4]}},
          {"id":"invoke","type":"procedureInvocationNode","position":{"x":900,"y":40},"data":{"label":"Start Recovery and Support Referral","procedureId":"proc-recovery-support","procedureName":"Recovery and Support Referral","procedureVersion":"v1.0"}},
          {"id":"escalation","type":"conversationEscalationNode","position":{"x":300,"y":320},"data":{"label":"Escalate → safeguarding","destination":"Safeguarding","slaTarget":"Immediate"}},
          {"id":"ds","type":"dataSourceNode","position":{"x":900,"y":340},"data":{"label":"Victim & prior referrals","source":"victim_support_crm","objects":["victim","support_referral","safe_contact_preference"]}},
          {"id":"think","type":"thinkNode","position":{"x":1180,"y":340},"data":{"label":"Match need to support service","mode":"structured"}},
          {"id":"policy","type":"policyGateNode","position":{"x":1460,"y":340},"data":{"label":"Safeguarding — immediate risk first","policyId":"pol-victim-safeguarding","policyName":"Safeguarding — immediate risk first","severity":"critical","onViolation":"human_review"}},
          {"id":"update","type":"systemUpdateNode","position":{"x":1760,"y":200},"data":{"label":"Refer to support service","channel":"victim_support_crm","primaryObject":"support_referral","logicalAction":"create"}},
          {"id":"handback","type":"conversationHandbackNode","position":{"x":1760,"y":470},"data":{"label":"Confirm consent to refer","handbackType":"Consent","recipient":"Resident"}},
          {"id":"deliver","type":"deliveryNode","position":{"x":2060,"y":320},"data":{"label":"Confirm referral & follow-up","channel":"govuk_notify","veeDestinations":["sms","email"]}},
          {"id":"end","type":"endNode","position":{"x":2340,"y":320},"data":{"label":"Support arranged"}}
        ],
        "edges": [
          {"id":"c1","source":"conv-trigger","sourceHandle":"out","target":"router"},
          {"id":"c2","source":"router","sourceHandle":"out","target":"capture"},
          {"id":"c3","source":"router","sourceHandle":"fallback","target":"escalation","label":"low confidence"},
          {"id":"c4","source":"capture","sourceHandle":"out","target":"invoke"},
          {"id":"c5","source":"invoke","sourceHandle":"out","target":"ds","animated":true,"style":{"strokeDasharray":"6 4","stroke":"#0E7490"}},
          {"id":"c6","source":"ds","target":"think"},
          {"id":"c7","source":"think","target":"policy"},
          {"id":"c8","source":"policy","sourceHandle":"allow","target":"update"},
          {"id":"c9","source":"policy","sourceHandle":"deny","target":"escalation"},
          {"id":"c10","source":"update","target":"handback"},
          {"id":"c11","source":"update","target":"deliver"},
          {"id":"c12","source":"handback","sourceHandle":"out","target":"deliver"},
          {"id":"c13","source":"deliver","target":"end"}
        ]
      }
      $j$::jsonb, p_user_id
    )
    RETURNING id, canvas_data INTO v_star_id, v_canvas_json;

    PERFORM public.publish_star_version(
      v_star_id, v_canvas_json, 'Recovery and Support Referral', NULL, NULL,
      'Initial seeded version.', false, NULL, p_user_id
    );

    INSERT INTO public.service_area_procedures (
      service_area_id, star_definition_id, procedure_key, intent, status, owner_role,
      sla_hours, policy_bindings, signals, evidence_kinds
    ) VALUES (
      v_victim_id, v_star_id, 'proc-recovery-support',
      'Victim needs emotional, practical or specialist support after a crime',
      'live', 'Victim Liaison Lead', 24,
      $j$[{"id":"p1","title":"Victims' Code — Right to support","ref":"VC-2020-R4"},{"id":"p2","title":"Safeguarding & risk","ref":"MoJ-SAFEG-v1"},{"id":"p3","title":"Safe contact","ref":"MoJ-SAFEC-v2"}]$j$::jsonb,
      $j$[{"label":"Autonomous resolution","value":"55%"},{"label":"Referral acknowledged","value":"88%"},{"label":"Human exceptions","value":"25%"}]$j$::jsonb,
      ARRAY['Victim transcript', 'Needs & risk check', 'Consent record', 'Referral record', 'Follow-up log']
    );
  END IF;

  service_area_id := v_victim_id; procedure_key := 'proc-recovery-support'; star_definition_id := v_star_id;
  RETURN NEXT;
END;
$$;

GRANT EXECUTE ON FUNCTION public.seed_autonomy_demo_content(UUID, TEXT) TO anon, authenticated, service_role;
