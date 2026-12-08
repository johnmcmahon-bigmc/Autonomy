-- Migration: Add 6 new strategic intelligence agents to star_library
-- These agents power the /agents and /discover catalogs. Each preserves the
-- exact node sequence from the product spec rather than the simple
-- Trigger → DataSource → Think → SystemUpdate → Delivery template, so
-- canvas_data is built inline per agent.

INSERT INTO public.star_library
  (agent_id, name, description, category, direction, trigger_type, primary_beneficiary,
   context_scope, delivery_channels, is_featured, value_score,
   target_roles, target_metrics, semantic_synonyms, cost_of_inaction,
   jtbd_intent, jtbd_role, canvas_data)
VALUES

  -- ── 1. The Technographic Sentinel ──────────────────────────────────────────
  ('vee_017', 'The Technographic Sentinel',
   'Detects competitor trials in your highest-value Stripe accounts 30 days before churn signals appear in internal telemetry, by enriching them with Apollo technographic data and routing risks as HubSpot tasks.',
   'Technical Customer Success & Revenue Protection', 'External -> CRM', 'schedule', 'RevOps',
   '["OpenAI","Stripe","Apollo","HubSpot"]'::jsonb,
   ARRAY['HubSpot'], true, 145,
   ARRAY['RevOps', 'CSM', 'Account Manager'],
   ARRAY['Account Retention', 'ARR Protection'],
   ARRAY['competitor', 'trial', 'churn signal', 'technographic', 'high value', 'protect ARR', 'install', 'displacement'],
   'Detect competitor trials 30 days before churn signals',
   'Protect & Retain Customers', 'Sales & Revenue',
   jsonb_build_object(
     'nodes', jsonb_build_array(
       jsonb_build_object('id','trigger-0','type','triggerNode',
         'position', jsonb_build_object('x',0,'y',200),
         'data', jsonb_build_object('triggerType','schedule','label','Schedule')),
       jsonb_build_object('id','data-0','type','dataSourceNode',
         'position', jsonb_build_object('x',280,'y',200),
         'data', jsonb_build_object('label','Stripe','source','Stripe','filter','High-value accounts')),
       jsonb_build_object('id','loop-0','type','loopNode',
         'position', jsonb_build_object('x',560,'y',200),
         'data', jsonb_build_object('label','Loop accounts')),
       jsonb_build_object('id','data-1','type','dataSourceNode',
         'position', jsonb_build_object('x',840,'y',200),
         'data', jsonb_build_object('label','Apollo','source','Apollo','filter','Technographics')),
       jsonb_build_object('id','cond-0','type','conditionsNode',
         'position', jsonb_build_object('x',1120,'y',200),
         'data', jsonb_build_object('label','Competitor install detected')),
       jsonb_build_object('id','think-0','type','thinkNode',
         'position', jsonb_build_object('x',1400,'y',200),
         'data', jsonb_build_object('label','Assess risk','platform','OpenAI')),
       jsonb_build_object('id','update-0','type','systemUpdateNode',
         'position', jsonb_build_object('x',1680,'y',200),
         'data', jsonb_build_object('label','HubSpot Task','tool','hubspot'))
     ),
     'edges', jsonb_build_array(
       jsonb_build_object('id','e-trigger-0-data-0','source','trigger-0','target','data-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-0-loop-0','source','data-0','target','loop-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-loop-0-data-1','source','loop-0','target','data-1','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-1-cond-0','source','data-1','target','cond-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-cond-0-think-0','source','cond-0','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-think-0-update-0','source','think-0','target','update-0','markerEnd', jsonb_build_object('type','arrowclosed'))
     )
   )),

  -- ── 2. Hiring Velocity Aligner ─────────────────────────────────────────────
  ('vee_018', 'Hiring Velocity Aligner',
   'Prioritises the product backlog by aligning top-requested Productboard features with companies actively hiring for the skills those features unlock — turning the roadmap into a revenue-driven plan.',
   'Product Discovery, Feedback & Strategy', 'Internal -> External', 'schedule', 'Product Management',
   '["OpenAI","Productboard","Apollo"]'::jsonb,
   ARRAY['Slack'], true, 140,
   ARRAY['Product Management', 'Product Marketing', 'GTM Leader'],
   ARRAY['R&D ROI', 'Pipeline Velocity'],
   ARRAY['hiring', 'job posting', 'feature priority', 'roadmap', 'demand signal', 'job market', 'backlog', 'productboard'],
   'Build features your prospects are already hiring for',
   'Align Product & Strategy', 'Product & Marketing',
   jsonb_build_object(
     'nodes', jsonb_build_array(
       jsonb_build_object('id','trigger-0','type','triggerNode',
         'position', jsonb_build_object('x',0,'y',200),
         'data', jsonb_build_object('triggerType','schedule','label','Schedule')),
       jsonb_build_object('id','data-0','type','dataSourceNode',
         'position', jsonb_build_object('x',280,'y',200),
         'data', jsonb_build_object('label','Productboard','source','Productboard','filter','Top Features')),
       jsonb_build_object('id','agg-0','type','aggregatorNode',
         'position', jsonb_build_object('x',560,'y',200),
         'data', jsonb_build_object('label','Aggregate feature signals')),
       jsonb_build_object('id','data-1','type','dataSourceNode',
         'position', jsonb_build_object('x',840,'y',200),
         'data', jsonb_build_object('label','Apollo','source','Apollo','filter','Job Postings')),
       jsonb_build_object('id','think-0','type','thinkNode',
         'position', jsonb_build_object('x',1120,'y',200),
         'data', jsonb_build_object('label','Cross-reference hiring + features','platform','OpenAI')),
       jsonb_build_object('id','reporter-0','type','reporterNode',
         'position', jsonb_build_object('x',1400,'y',200),
         'data', jsonb_build_object('label','ROI Analyst report')),
       jsonb_build_object('id','delivery-0','type','deliveryNode',
         'position', jsonb_build_object('x',1680,'y',200),
         'data', jsonb_build_object('label','Slack','tool','slack'))
     ),
     'edges', jsonb_build_array(
       jsonb_build_object('id','e-trigger-0-data-0','source','trigger-0','target','data-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-0-agg-0','source','data-0','target','agg-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-agg-0-data-1','source','agg-0','target','data-1','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-1-think-0','source','data-1','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-think-0-reporter-0','source','think-0','target','reporter-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-reporter-0-delivery-0','source','reporter-0','target','delivery-0','markerEnd', jsonb_build_object('type','arrowclosed'))
     )
   )),

  -- ── 3. Territory Intel Scout ───────────────────────────────────────────────
  ('vee_019', 'Territory Intel Scout',
   'Replaces static territory spreadsheets with live, AI-synthesised intelligence on funding rounds and executive shifts across every account in a rep''s patch.',
   'Market Intelligence & Base Enrichment', 'External -> CRM', 'manual', 'Sales',
   '["OpenAI","HubSpot","Apollo"]'::jsonb,
   ARRAY['Vee'], true, 138,
   ARRAY['AE', 'Sales Manager', 'RevOps'],
   ARRAY['Pipeline Velocity', 'Territory Coverage'],
   ARRAY['territory', 'patch', 'funding', 'leadership change', 'news', 'briefing', 'rep', 'account intel'],
   'Live territory intelligence on demand',
   'Grow Revenue & Pipeline', 'Sales & Revenue',
   jsonb_build_object(
     'nodes', jsonb_build_array(
       jsonb_build_object('id','trigger-0','type','triggerNode',
         'position', jsonb_build_object('x',0,'y',200),
         'data', jsonb_build_object('triggerType','manual','label','Manual run')),
       jsonb_build_object('id','data-0','type','dataSourceNode',
         'position', jsonb_build_object('x',280,'y',200),
         'data', jsonb_build_object('label','HubSpot','source','HubSpot','filter','Patch accounts')),
       jsonb_build_object('id','loop-0','type','loopNode',
         'position', jsonb_build_object('x',560,'y',200),
         'data', jsonb_build_object('label','Loop accounts')),
       jsonb_build_object('id','data-1','type','dataSourceNode',
         'position', jsonb_build_object('x',840,'y',200),
         'data', jsonb_build_object('label','Apollo','source','Apollo','filter','News + Leadership')),
       jsonb_build_object('id','reporter-0','type','reporterNode',
         'position', jsonb_build_object('x',1120,'y',200),
         'data', jsonb_build_object('label','Manager Briefing')),
       jsonb_build_object('id','delivery-0','type','deliveryNode',
         'position', jsonb_build_object('x',1400,'y',200),
         'data', jsonb_build_object('label','Vee','tool','vee'))
     ),
     'edges', jsonb_build_array(
       jsonb_build_object('id','e-trigger-0-data-0','source','trigger-0','target','data-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-0-loop-0','source','data-0','target','loop-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-loop-0-data-1','source','loop-0','target','data-1','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-1-reporter-0','source','data-1','target','reporter-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-reporter-0-delivery-0','source','reporter-0','target','delivery-0','markerEnd', jsonb_build_object('type','arrowclosed'))
     )
   )),

  -- ── 4. Loss-to-Launch Recapture ────────────────────────────────────────────
  ('vee_020', 'Loss-to-Launch Recapture',
   'When a Linear ticket ships, automatically re-engages every prospect who left due to that missing feature with a personalised HeyGen video and Apollo sequence.',
   'Sales Orchestration & Pipeline Velocity', 'Engineering -> Sales', 'event', 'Account Executive',
   '["OpenAI","Linear","HubSpot","Apollo","HeyGen"]'::jsonb,
   ARRAY['Apollo'], true, 142,
   ARRAY['AE', 'Product Marketing', 'Sales Manager'],
   ARRAY['Pipeline Recapture', 'Sales Velocity'],
   ARRAY['win-back', 'recapture', 'closed-lost', 'feature launch', 'launch', 'reactivate', 'sequence', 'shipped'],
   'Recapture revenue when shipped features unblock closed-lost deals',
   'Grow Revenue & Pipeline', 'Sales & Revenue',
   jsonb_build_object(
     'nodes', jsonb_build_array(
       jsonb_build_object('id','trigger-0','type','triggerNode',
         'position', jsonb_build_object('x',0,'y',200),
         'data', jsonb_build_object('triggerType','event','label','Linear ticket Done','source','Linear')),
       jsonb_build_object('id','data-0','type','dataSourceNode',
         'position', jsonb_build_object('x',280,'y',200),
         'data', jsonb_build_object('label','HubSpot','source','HubSpot','filter','Closed-Lost (feature gap)')),
       jsonb_build_object('id','loop-0','type','loopNode',
         'position', jsonb_build_object('x',560,'y',200),
         'data', jsonb_build_object('label','Loop prospects')),
       jsonb_build_object('id','data-1','type','dataSourceNode',
         'position', jsonb_build_object('x',840,'y',200),
         'data', jsonb_build_object('label','Apollo','source','Apollo','filter','Contact Status')),
       jsonb_build_object('id','think-0','type','thinkNode',
         'position', jsonb_build_object('x',1120,'y',200),
         'data', jsonb_build_object('label','Match prospect to shipped feature','platform','OpenAI')),
       jsonb_build_object('id','asset-0','type','assetNode',
         'position', jsonb_build_object('x',1400,'y',200),
         'data', jsonb_build_object('label','HeyGen video','tool','heygen')),
       jsonb_build_object('id','update-0','type','systemUpdateNode',
         'position', jsonb_build_object('x',1680,'y',200),
         'data', jsonb_build_object('label','Apollo Sequence','tool','apollo'))
     ),
     'edges', jsonb_build_array(
       jsonb_build_object('id','e-trigger-0-data-0','source','trigger-0','target','data-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-0-loop-0','source','data-0','target','loop-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-loop-0-data-1','source','loop-0','target','data-1','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-1-think-0','source','data-1','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-think-0-asset-0','source','think-0','target','asset-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-asset-0-update-0','source','asset-0','target','update-0','markerEnd', jsonb_build_object('type','arrowclosed'))
     )
   )),

  -- ── 5. CXO-Shift Guardrail ─────────────────────────────────────────────────
  ('vee_021', 'CXO-Shift Guardrail',
   'When Apollo flags a new CXO at a target account, aggregates HubSpot context and Zendesk sentiment, then arms the AE with a bespoke pitch deck and battlecard within 24 hours.',
   'Asset Generation & Media Synthesis', 'External -> Sales', 'webhook', 'Sales Enablement',
   '["OpenAI","Apollo","HubSpot","Zendesk"]'::jsonb,
   ARRAY['Slack'], true, 141,
   ARRAY['AE', 'Sales Enablement', 'RevOps'],
   ARRAY['Win Rate', 'Account Protection'],
   ARRAY['CXO', 'new hire', 'executive change', 'leadership', 'deck', 'battlecard', 'champion', 'pitch'],
   'Pitch deck and battlecard ready within 24h of a new CXO landing',
   'Align Product & Strategy', 'Sales & Revenue',
   jsonb_build_object(
     'nodes', jsonb_build_array(
       jsonb_build_object('id','trigger-0','type','triggerNode',
         'position', jsonb_build_object('x',0,'y',200),
         'data', jsonb_build_object('triggerType','webhook','label','Apollo New Hire','source','Apollo')),
       jsonb_build_object('id','data-0','type','dataSourceNode',
         'position', jsonb_build_object('x',280,'y',200),
         'data', jsonb_build_object('label','HubSpot','source','HubSpot','filter','Account context')),
       jsonb_build_object('id','data-1','type','dataSourceNode',
         'position', jsonb_build_object('x',560,'y',200),
         'data', jsonb_build_object('label','Zendesk','source','Zendesk','filter','Sentiment')),
       jsonb_build_object('id','agg-0','type','aggregatorNode',
         'position', jsonb_build_object('x',840,'y',200),
         'data', jsonb_build_object('label','Aggregate context')),
       jsonb_build_object('id','think-0','type','thinkNode',
         'position', jsonb_build_object('x',1120,'y',200),
         'data', jsonb_build_object('label','Background analysis','platform','OpenAI')),
       jsonb_build_object('id','asset-0','type','assetNode',
         'position', jsonb_build_object('x',1400,'y',200),
         'data', jsonb_build_object('label','Pitch deck + battlecard','tool','slides')),
       jsonb_build_object('id','delivery-0','type','deliveryNode',
         'position', jsonb_build_object('x',1680,'y',200),
         'data', jsonb_build_object('label','Slack','tool','slack'))
     ),
     'edges', jsonb_build_array(
       jsonb_build_object('id','e-trigger-0-data-0','source','trigger-0','target','data-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-0-data-1','source','data-0','target','data-1','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-1-agg-0','source','data-1','target','agg-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-agg-0-think-0','source','agg-0','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-think-0-asset-0','source','think-0','target','asset-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-asset-0-delivery-0','source','asset-0','target','delivery-0','markerEnd', jsonb_build_object('type','arrowclosed'))
     )
   )),

  -- ── 6. Product-Led Prospecting (PLP) ───────────────────────────────────────
  ('vee_022', 'Product-Led Prospecting',
   'When an individual contributor clicks a high-intent feature, walks Apollo''s org chart to surface their managers and VPs, then writes the top-down business case automatically.',
   'Sales Orchestration & Pipeline Velocity', 'Internal -> External', 'webhook', 'Sales',
   '["OpenAI","Apollo","HubSpot"]'::jsonb,
   ARRAY['Email'], true, 139,
   ARRAY['SDR', 'AE', 'Product Marketing'],
   ARRAY['PLG Conversion', 'Pipeline Velocity'],
   ARRAY['PLG', 'product-led', 'feature usage', 'usage signal', 'org chart', 'top-down', 'champion', 'individual contributor'],
   'Convert active product users into top-down enterprise deals',
   'Grow Revenue & Pipeline', 'Sales & Revenue',
   jsonb_build_object(
     'nodes', jsonb_build_array(
       jsonb_build_object('id','trigger-0','type','triggerNode',
         'position', jsonb_build_object('x',0,'y',200),
         'data', jsonb_build_object('triggerType','webhook','label','Feature click event')),
       jsonb_build_object('id','data-0','type','dataSourceNode',
         'position', jsonb_build_object('x',280,'y',200),
         'data', jsonb_build_object('label','Apollo','source','Apollo','filter','Org Chart')),
       jsonb_build_object('id','think-0','type','thinkNode',
         'position', jsonb_build_object('x',560,'y',200),
         'data', jsonb_build_object('label','Intent synthesis','platform','OpenAI')),
       jsonb_build_object('id','reporter-0','type','reporterNode',
         'position', jsonb_build_object('x',840,'y',200),
         'data', jsonb_build_object('label','Usage Impact report')),
       jsonb_build_object('id','update-0','type','systemUpdateNode',
         'position', jsonb_build_object('x',1120,'y',200),
         'data', jsonb_build_object('label','HubSpot','tool','hubspot')),
       jsonb_build_object('id','delivery-0','type','deliveryNode',
         'position', jsonb_build_object('x',1400,'y',200),
         'data', jsonb_build_object('label','Email','tool','email'))
     ),
     'edges', jsonb_build_array(
       jsonb_build_object('id','e-trigger-0-data-0','source','trigger-0','target','data-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-0-think-0','source','data-0','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-think-0-reporter-0','source','think-0','target','reporter-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-reporter-0-update-0','source','reporter-0','target','update-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-update-0-delivery-0','source','update-0','target','delivery-0','markerEnd', jsonb_build_object('type','arrowclosed'))
     )
   ));
