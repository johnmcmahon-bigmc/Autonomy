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
  v_canvas_json JSONB;
BEGIN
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

NOTIFY pgrst, 'reload schema';
