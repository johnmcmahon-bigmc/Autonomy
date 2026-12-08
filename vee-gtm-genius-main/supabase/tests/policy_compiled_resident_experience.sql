BEGIN;

DO $$
DECLARE
  v_org uuid;
  v_area uuid;
  v_team uuid;
  v_star uuid;
  v_procedure uuid;
  v_pack uuid;
  v_model uuid;
  v_analysis uuid;
  v_case_type uuid;
  v_case_version uuid;
  v_context jsonb;
  v_start jsonb;
  v_run uuid;
  v_complete jsonb;
  v_draft uuid;
  v_publish jsonb;
  v_editor jsonb;
  v_impact jsonb;
BEGIN
  INSERT INTO public.organizations(name) VALUES ('Test council') RETURNING id INTO v_org;
  INSERT INTO public.service_areas(
    organization_id, slug, name, description, domain, channels, guidance
  ) VALUES (
    v_org, 'housing', 'Housing', 'Housing services', 'housing', ARRAY['web','sms'],
    '{"readingAge":9,"tone":"calm, direct and supportive"}'::jsonb
  ) RETURNING id INTO v_area;

  INSERT INTO public.teams(organization_id) VALUES (v_org) RETURNING id INTO v_team;
  INSERT INTO public.team_members(team_id, user_id) VALUES (v_team, 'officer-1');

  INSERT INTO public.star_definitions(name, description, latest_version, canvas_data)
  VALUES (
    'Report damp and mould',
    'Capture and route a housing hazard report',
    4,
    jsonb_build_object(
      'nodes', jsonb_build_array(
        jsonb_build_object(
          'id','trigger','type','conversationTriggerNode','position',jsonb_build_object('x',0,'y',0),
          'data',jsonb_build_object('label','Resident starts report')
        ),
        jsonb_build_object(
          'id','read-tenancy','type','dataSourceNode','position',jsonb_build_object('x',200,'y',0),
          'data',jsonb_build_object(
            'label','Read tenancy',
            'connectorId','nec_housing',
            'capability','property.lookup_occupancy',
            'capabilityConfig',jsonb_build_object(
              'capabilityId','property.lookup_occupancy',
              'inputMappings',jsonb_build_object(
                'property.postcode',jsonb_build_object('mode','variable','value','{{trigger.property.postcode}}')
              ),
              'outputFields',jsonb_build_array(
                jsonb_build_object('key','property.address','label','Matched address','schemaType','text'),
                jsonb_build_object('key','resident.vulnerability_flags','label','Vulnerability flags','schemaType','list','sensitive',true)
              )
            ),
            'outputFields',jsonb_build_array(
              jsonb_build_object('key','property.address','label','Matched address','schemaType','text'),
              jsonb_build_object('key','resident.vulnerability_flags','label','Vulnerability flags','schemaType','list','sensitive',true)
            )
          )
        ),
        jsonb_build_object(
          'id','policy','type','policyGateNode','position',jsonb_build_object('x',400,'y',0),
          'data',jsonb_build_object('label','Classify urgency','targetDecisions',jsonb_build_array('hazard.urgency'))
        ),
        jsonb_build_object(
          'id','case','type','systemUpdateNode','position',jsonb_build_object('x',600,'y',0),
          'data',jsonb_build_object('label','Create housing hazard case','connectorId','autonomy_cases','capability','case.create')
        ),
        jsonb_build_object(
          'id','notify','type','deliveryNode','position',jsonb_build_object('x',800,'y',0),
          'data',jsonb_build_object('label','Send confirmation')
        )
      ),
      'edges',jsonb_build_array()
    )
  ) RETURNING id INTO v_star;

  INSERT INTO public.service_area_procedures(
    service_area_id, star_definition_id, procedure_key, intent, status,
    owner_role, resident_label, resident_description, intent_examples
  ) VALUES (
    v_area, v_star, 'report-damp-mould', 'Report damp or mould in a council home', 'live',
    'Housing hazards lead', 'Report damp or mould', 'Tell us what is happening in your home.',
    ARRAY['There is mould in my bathroom','My wall is damp']
  ) RETURNING id INTO v_procedure;

  INSERT INTO public.policy_packs(
    organization_id, service_area_id, pack_key, name, description, owner_role,
    status, version, is_active, approved_at
  ) VALUES (
    v_org, v_area, 'awaab-law', 'Awaab''s Law and Housing Hazards',
    'Policy and service standards for housing hazards', 'Housing policy lead',
    'published', 2, true, now()
  ) RETURNING id INTO v_pack;

  INSERT INTO public.service_decision_models(
    policy_pack_id, model_key, name, version, model_hash, model,
    validation_status, status, is_active
  ) VALUES (
    v_pack, 'housing-hazards', 'Housing hazards decision model', 3, 'model-hash-3',
    jsonb_build_object(
      'facts',jsonb_build_array('hazard.immediate_risk','hazard.room','resident.health_risk'),
      'decisions',jsonb_build_array('hazard.urgency'),
      'rules',jsonb_build_array(
        jsonb_build_object(
          'ruleId','urgent-risk',
          'targetDecisions',jsonb_build_array('hazard.urgency'),
          'requiredFacts',jsonb_build_array('hazard.immediate_risk','resident.health_risk')
        )
      )
    ),
    'ready', 'published', true
  ) RETURNING id INTO v_model;

  INSERT INTO public.policy_pack_analysis_runs(
    organization_id, service_area_id, policy_pack_id, status, model,
    prompt_version, blueprint, completed_at
  ) VALUES (
    v_org, v_area, v_pack, 'completed', 'google/gemini-test',
    'service-blueprint-v2',
    jsonb_build_object(
      'summary','A resident must be able to report immediate danger, location and health risk.',
      'residentFacts',jsonb_build_array(
        jsonb_build_object(
          'key','hazard.immediate_risk','label','Immediate danger',
          'suggestedQuestion','Is there water near electrics, a dangerous ceiling or another immediate danger?',
          'valueType','enum','stage','pre_assurance','required',true,'confidence',0.96,
          'options',jsonb_build_array(
            jsonb_build_object('value','yes','label','Yes'),
            jsonb_build_object('value','no','label','No'),
            jsonb_build_object('value','unsure','label','I''m not sure')
          )
        ),
        jsonb_build_object(
          'key','hazard.room','label','Rooms affected',
          'suggestedQuestion','Which rooms are affected?',
          'valueType','multi_enum','required',true,'confidence',0.94,
          'options',jsonb_build_array(
            jsonb_build_object('value','bathroom','label','Bathroom'),
            jsonb_build_object('value','bedroom','label','Bedroom')
          )
        ),
        jsonb_build_object(
          'key','resident.health_risk','label','Health risk',
          'suggestedQuestion','Does anyone in the home have a condition made worse by damp?',
          'valueType','enum','required',true,'sensitive',true,'confidence',0.92
        )
      ),
      'suggestedResidentExperience',jsonb_build_object(
        'residentLabel','Report damp or mould',
        'residentDescription','Tell us where the problem is and who may be affected.',
        'intentExamples',jsonb_build_array('There is black mould in my bedroom')
      )
    ),
    now()
  ) RETURNING id INTO v_analysis;

  INSERT INTO public.policy_pack_controls(
    policy_pack_id, control_key, statement_type, statement, target_decisions,
    required_facts, result, severity, on_violation, source_refs, rationale,
    owner_role, status, origin
  ) VALUES (
    v_pack, 'assess-urgency', 'must',
    'Assess immediate danger and household health risk before setting the response route.',
    ARRAY['hazard.urgency'], ARRAY['hazard.immediate_risk','resident.health_risk'],
    '{"hazard.route":"policy_evaluated"}'::jsonb, 'critical', 'human_review',
    '[{"documentTitle":"Housing Hazards Policy","section":"Urgent response"}]'::jsonb,
    'The service must not route a hazard without considering immediate danger and health risk.',
    'Housing hazards lead', 'approved', 'human_authored'
  );

  INSERT INTO public.case_types(
    organization_id, service_area_id, case_type_key, name, description
  ) VALUES (
    v_org, v_area, 'damp-mould', 'Damp and mould', 'Durable housing hazard case'
  ) RETURNING id INTO v_case_type;

  INSERT INTO public.case_type_versions(
    case_type_id, version, status, schema, layout, status_model, sla_model,
    permissions, schema_hash, published_at
  ) VALUES (
    v_case_type, 2, 'published',
    jsonb_build_object('properties',jsonb_build_array(
      jsonb_build_object(
        'key','affected_rooms','label','Affected rooms','dataType','multi_select',
        'required',true,'ontologyMapping','hazard.room','allowedValues',jsonb_build_array('bathroom','bedroom')
      ),
      jsonb_build_object(
        'key','health_risk','label','Health risk','dataType','single_select',
        'required',true,'sensitive',true,'classification','special_category',
        'ontologyMapping','resident.health_risk','allowedValues',jsonb_build_array('yes','no','unsure')
      ),
      jsonb_build_object(
        'key','inspection_outcome','label','Inspection outcome','dataType','long_text',
        'required',false,'residentAskable',false
      )
    )),
    '{"sections":[]}'::jsonb,
    '{"initialStatus":"new","statuses":[{"key":"new","label":"New","category":"open"}]}'::jsonb,
    '{"deadlines":[]}'::jsonb,
    '{}'::jsonb,
    'case-schema-hash-2', now()
  ) RETURNING id INTO v_case_version;

  PERFORM public.upsert_procedure_policy_context(
    v_procedure, 'officer-1', v_pack, ARRAY['hazard.urgency'],
    'minimum_sufficient', 'safety_then_decision_value', 0.8, '{}'::jsonb
  );

  v_context := public.get_procedure_resident_experience_editor(v_procedure, 'officer-1');
  IF v_context#>>'{policyPack,id}' IS DISTINCT FROM v_pack::text THEN
    RAISE EXCEPTION 'Expected the procedure policy pack to resolve';
  END IF;
  IF v_context#>>'{procedure,canvas_data,nodes,1,data,capabilityId}' <> 'property.lookup_occupancy' THEN
    RAISE EXCEPTION 'Expected Canvas capabilityConfig to be normalised';
  END IF;
  IF v_context#>>'{procedure,canvas_data,nodes,1,data,outputs,0,key}' <> 'property.address' THEN
    RAISE EXCEPTION 'Expected Canvas outputFields to become semantic outputs';
  END IF;
  IF v_context#>>'{procedure,canvas_data,nodes,1,data,inputs,property.postcode,mode}' <> 'variable' THEN
    RAISE EXCEPTION 'Expected Canvas input mappings to become semantic inputs';
  END IF;

  v_start := public.start_resident_experience_compile(v_procedure, 'officer-1', true, 'initial');
  v_run := (v_start#>>'{run,id}')::uuid;
  IF v_run IS NULL THEN RAISE EXCEPTION 'Compile run was not created'; END IF;

  v_complete := public.complete_resident_experience_compile(
    v_run,
    'officer-1',
    jsonb_build_object(
      'residentLabel','Report damp or mould',
      'residentDescription','Tell us what is happening in your home.',
      'discoverable',true,
      'featured',true,
      'supportedChannels',jsonb_build_array('web','sms'),
      'sortOrder',10,
      'intentExamples',jsonb_build_array('There is mould in my bathroom'),
      'exclusionExamples',jsonb_build_array('I want to pay my rent')
    ),
    jsonb_build_object(
      'schemaVersion',2,
      'procedureKey','report-damp-mould',
      'requiredAssurance','property_match',
      'requiredFacts',jsonb_build_array(
        jsonb_build_object(
          'key','hazard.immediate_risk','label','Is there an immediate danger?',
          'valueType','enum','stage','pre_assurance','blocking',true,
          'residentAskable',true,'acquisition',jsonb_build_object('mode','ask')
        ),
        jsonb_build_object(
          'key','property.address','label','Matched address',
          'valueType','text','stage','post_assurance','blocking',false,
          'residentAskable',false,'connectorSources',jsonb_build_array('property.lookup_occupancy'),
          'acquisition',jsonb_build_object('mode','retrieve','capabilityId','property.lookup_occupancy','fallback','ask')
        )
      ),
      'interactionPlan',jsonb_build_object(
        'facts',jsonb_build_array(
          jsonb_build_object(
            'key','hazard.immediate_risk','label','Is there an immediate danger?',
            'valueType','enum','stage','pre_assurance','blocking',true,
            'residentAskable',true,'acquisition',jsonb_build_object('mode','ask')
          ),
          jsonb_build_object(
            'key','property.address','label','Matched address',
            'valueType','text','stage','post_assurance','blocking',false,
            'residentAskable',false,'connectorSources',jsonb_build_array('property.lookup_occupancy'),
            'acquisition',jsonb_build_object('mode','retrieve','capabilityId','property.lookup_occupancy','fallback','ask')
          )
        ),
        'orderingStrategy','priority_then_declared'
      ),
      'targetDecisions',jsonb_build_array('hazard.urgency'),
      'completionCondition','case_created',
      'permittedTools',jsonb_build_array(),
      'starDefinitionId',v_star,
      'starVersion',4,
      'caseBehaviour',jsonb_build_object(
        'mode','required','connectorId','autonomy_cases','serviceAreaSlug','housing',
        'caseTypeKey','damp-mould','linkTranscript',true,'linkEvidence',true,
        'exposeReferenceToCitizen',true
      ),
      'completionPresentation',jsonb_build_object(
        'successTitle','Report submitted',
        'successIntroduction','Your report has been recorded.',
        'nextAction','The housing team will assess the report.',
        'nextUpdateMessage','You will receive an update using your selected contact method.'
      )
    ),
    jsonb_build_array(
      jsonb_build_object('key','hazard.immediate_risk','acquisition','ask'),
      jsonb_build_object('key','property.address','acquisition','retrieve')
    ),
    jsonb_build_object('policyPack',jsonb_build_object('id',v_pack,'version',2)),
    jsonb_build_object(
      'score',100,'errors',jsonb_build_array(),'warnings',jsonb_build_array(),
      'checks',jsonb_build_array(jsonb_build_object('key','blocking','passed',true)),
      'tests',jsonb_build_array(),'summary',jsonb_build_object('questions',1,'retrieved',1)
    ),
    jsonb_build_object('basis','No published contract'),
    jsonb_build_array(
      jsonb_build_object(
        'item_kind','fact','item_key','hazard.immediate_risk',
        'proposal',jsonb_build_object('key','hazard.immediate_risk'),
        'review_state','accepted'
      )
    )
  );

  v_draft := (v_complete#>>'{draft,id}')::uuid;
  IF v_draft IS NULL THEN RAISE EXCEPTION 'Resident Experience draft was not created'; END IF;
  IF v_complete#>>'{draft,source_manifest,inputHash}' IS NULL THEN
    RAISE EXCEPTION 'Draft source manifest was not stamped with an input hash';
  END IF;

  v_publish := public.publish_procedure_resident_experience_v2(v_draft, 'officer-1');
  IF (v_publish->>'version')::integer <> 1 THEN
    RAISE EXCEPTION 'Expected first published contract version';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.procedure_invocation_contracts
    WHERE id = (v_publish->>'contract_id')::uuid
      AND status = 'published'
      AND contract#>>'{_authoring,inputHash}' IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Published contract did not retain compile provenance';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.service_area_procedures
    WHERE id = v_procedure
      AND resident_label = 'Report damp or mould'
      AND featured = true
  ) THEN
    RAISE EXCEPTION 'Procedure presentation metadata was not updated';
  END IF;

  v_editor := public.get_procedure_resident_experience_editor(v_procedure, 'officer-1');
  IF v_editor#>>'{currentContract,version}' <> '1' THEN
    RAISE EXCEPTION 'Editor did not return the published contract';
  END IF;

  v_impact := public.get_resident_experience_change_impact(v_procedure, 'officer-1');
  IF (v_impact->>'changed')::boolean THEN
    RAISE EXCEPTION 'The just-published upstream context should not be stale';
  END IF;

  UPDATE public.star_definitions
  SET latest_version = 5,
      canvas_data = jsonb_set(canvas_data, '{nodes,0,data,label}', '"Changed resident trigger"'::jsonb)
  WHERE id = v_star;

  v_impact := public.get_resident_experience_change_impact(v_procedure, 'officer-1');
  IF NOT (v_impact->>'changed')::boolean THEN
    RAISE EXCEPTION 'A Canvas change should mark the Resident Experience for review';
  END IF;
END;
$$;

ROLLBACK;
