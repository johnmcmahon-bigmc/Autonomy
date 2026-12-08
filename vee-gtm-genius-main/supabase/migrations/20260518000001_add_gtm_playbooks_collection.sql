-- Migration: AI-Native GTM Playbooks collection — 15 curated outbound,
-- inbound, content and competitive-intel agents grouped under a single
-- curated "AI-Native GTM Playbooks" collection on the AgentStore.
--
-- The collection is implemented as a text column on star_library so it
-- composes with the existing jtbd_intent / jtbd_role / category filters
-- without a separate join table. setup_complexity is added in the same
-- migration for forward-looking detail-page metadata (Phase 2 of the
-- AgentStore plan) — kept nullable so existing rows are unaffected.

BEGIN;

ALTER TABLE public.star_library
  ADD COLUMN IF NOT EXISTS collection       text,
  ADD COLUMN IF NOT EXISTS setup_complexity text;

CREATE INDEX IF NOT EXISTS idx_star_library_collection
  ON public.star_library (collection);

-- ── 15 AI-Native GTM Playbook agents ─────────────────────────────────────
--
-- Convention: agent_id uses the PRD-specified kebab-case slug (used as the
-- /agents/:agentId URL param). jtbd_intent and jtbd_role are single-valued
-- and align with the existing JTBD taxonomy (see 20260405120000); the
-- broader PRD goals/roles are mirrored in semantic_synonyms so search still
-- matches them. Canvas data follows the same Trigger → DataSource → Think →
-- SystemUpdate → Delivery skeleton used by 20260511000001 so previews work
-- out-of-the-box and Think nodes resolve to OpenAI (the project standard
-- after the Perplexity removal in 20260407120000).

INSERT INTO public.star_library
  (agent_id, name, description, category, direction, trigger_type, primary_beneficiary,
   context_scope, delivery_channels, is_featured, value_score,
   target_roles, target_metrics, semantic_synonyms, cost_of_inaction,
   jtbd_intent, jtbd_role, collection, setup_complexity, canvas_data)
VALUES

  -- 1. Signal Activation Agent ─────────────────────────────────────────────
  ('signal-activation-agent', 'The Signal Activation Agent',
   'Monitors target accounts for buying signals including funding, leadership change, hiring activity, website visits, competitor mentions and product launches; scores urgency and creates recommended sales actions.',
   'Grow Revenue', 'External -> Sales', 'schedule', 'Account Executive',
   '["OpenAI","HubSpot","Apollo","Perplexity","Slack"]'::jsonb,
   ARRAY['Slack','HubSpot'], true, 160,
   ARRAY['AE', 'SDR', 'Sales Manager', 'RevOps'],
   ARRAY['Pipeline Velocity', 'Outbound Conversion'],
   ARRAY['signal', 'buying signal', 'funding', 'leadership change', 'hiring', 'intent', 'pipeline', 'abm', 'outbound', 'grow revenue'],
   'Turn market signals into pipeline actions automatically',
   'Grow Revenue & Pipeline', 'Sales & Revenue',
   'AI-Native GTM Playbooks', 'Medium',
   jsonb_build_object(
     'nodes', jsonb_build_array(
       jsonb_build_object('id','trigger-0','type','triggerNode',
         'position', jsonb_build_object('x',0,'y',200),
         'data', jsonb_build_object('triggerType','schedule','label','Daily signal sweep')),
       jsonb_build_object('id','data-0','type','dataSourceNode',
         'position', jsonb_build_object('x',280,'y',200),
         'data', jsonb_build_object('label','HubSpot','source','HubSpot','filter','Target accounts')),
       jsonb_build_object('id','data-1','type','dataSourceNode',
         'position', jsonb_build_object('x',560,'y',200),
         'data', jsonb_build_object('label','Apollo','source','Apollo','filter','Funding + hiring + leadership')),
       jsonb_build_object('id','think-0','type','thinkNode',
         'position', jsonb_build_object('x',840,'y',200),
         'data', jsonb_build_object('label','Score urgency + recommend actions','platform','OpenAI')),
       jsonb_build_object('id','update-0','type','systemUpdateNode',
         'position', jsonb_build_object('x',1120,'y',200),
         'data', jsonb_build_object('label','HubSpot Task','tool','hubspot')),
       jsonb_build_object('id','delivery-0','type','deliveryNode',
         'position', jsonb_build_object('x',1400,'y',200),
         'data', jsonb_build_object('label','Slack','tool','slack'))
     ),
     'edges', jsonb_build_array(
       jsonb_build_object('id','e-trigger-0-data-0','source','trigger-0','target','data-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-0-data-1','source','data-0','target','data-1','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-1-think-0','source','data-1','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-think-0-update-0','source','think-0','target','update-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-update-0-delivery-0','source','update-0','target','delivery-0','markerEnd', jsonb_build_object('type','arrowclosed'))
     )
   )),

  -- 2. Inbound Red Carpet Pro ──────────────────────────────────────────────
  ('inbound-red-carpet-pro', 'The Inbound Red Carpet Pro',
   'Instantly enriches high-intent inbound leads, scores ICP fit, identifies the buying committee, drafts a personalised response and routes the lead to the right owner.',
   'Grow Revenue', 'External -> Sales', 'webhook', 'SDR',
   '["OpenAI","HubSpot","Apollo","Slack","Gmail"]'::jsonb,
   ARRAY['Slack','Gmail'], true, 159,
   ARRAY['SDR', 'AE', 'RevOps'],
   ARRAY['Lead Response Time', 'Inbound Conversion'],
   ARRAY['inbound', 'lead routing', 'icp', 'speed to lead', 'enrich', 'buying committee', 'qualify', 'grow revenue'],
   'Respond to high-intent leads in under 5 minutes',
   'Grow Revenue & Pipeline', 'Sales & Revenue',
   'AI-Native GTM Playbooks', 'Medium',
   jsonb_build_object(
     'nodes', jsonb_build_array(
       jsonb_build_object('id','trigger-0','type','triggerNode',
         'position', jsonb_build_object('x',0,'y',200),
         'data', jsonb_build_object('triggerType','webhook','label','Inbound form fill')),
       jsonb_build_object('id','data-0','type','dataSourceNode',
         'position', jsonb_build_object('x',280,'y',200),
         'data', jsonb_build_object('label','Apollo','source','Apollo','filter','Contact + company enrich')),
       jsonb_build_object('id','think-0','type','thinkNode',
         'position', jsonb_build_object('x',560,'y',200),
         'data', jsonb_build_object('label','Score ICP + draft reply','platform','OpenAI')),
       jsonb_build_object('id','update-0','type','systemUpdateNode',
         'position', jsonb_build_object('x',840,'y',200),
         'data', jsonb_build_object('label','HubSpot Route','tool','hubspot')),
       jsonb_build_object('id','delivery-0','type','deliveryNode',
         'position', jsonb_build_object('x',1120,'y',200),
         'data', jsonb_build_object('label','Slack notify owner','tool','slack'))
     ),
     'edges', jsonb_build_array(
       jsonb_build_object('id','e-trigger-0-data-0','source','trigger-0','target','data-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-0-think-0','source','data-0','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-think-0-update-0','source','think-0','target','update-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-update-0-delivery-0','source','update-0','target','delivery-0','markerEnd', jsonb_build_object('type','arrowclosed'))
     )
   )),

  -- 3. Account Tiering & Scoring Agent ─────────────────────────────────────
  ('account-tiering-scoring-agent', 'Account Tiering & Scoring Agent',
   'Analyses CRM, firmographic, technographic and revenue data to classify accounts into strategic tiers, then updates HubSpot with scoring rationale and next-best actions.',
   'Optimise Operations', 'External -> CRM', 'schedule', 'RevOps',
   '["OpenAI","HubSpot","Apollo","Clay","Notion"]'::jsonb,
   ARRAY['HubSpot','Notion'], true, 158,
   ARRAY['RevOps', 'Sales Manager', 'VP of Sales'],
   ARRAY['Account Prioritisation', 'ICP Conversion'],
   ARRAY['account scoring', 'tiering', 'icp', 'firmographic', 'technographic', 'account prioritisation', 'revops', 'optimise operations'],
   'Focus reps on the accounts most likely to convert',
   'Optimise Operations', 'Sales & Revenue',
   'AI-Native GTM Playbooks', 'Medium',
   jsonb_build_object(
     'nodes', jsonb_build_array(
       jsonb_build_object('id','trigger-0','type','triggerNode',
         'position', jsonb_build_object('x',0,'y',200),
         'data', jsonb_build_object('triggerType','schedule','label','Weekly tiering refresh')),
       jsonb_build_object('id','data-0','type','dataSourceNode',
         'position', jsonb_build_object('x',280,'y',200),
         'data', jsonb_build_object('label','HubSpot','source','HubSpot','filter','All accounts')),
       jsonb_build_object('id','data-1','type','dataSourceNode',
         'position', jsonb_build_object('x',560,'y',200),
         'data', jsonb_build_object('label','Clay','source','Clay','filter','Firmographic + technographic')),
       jsonb_build_object('id','think-0','type','thinkNode',
         'position', jsonb_build_object('x',840,'y',200),
         'data', jsonb_build_object('label','Classify tier + rationale','platform','OpenAI')),
       jsonb_build_object('id','update-0','type','systemUpdateNode',
         'position', jsonb_build_object('x',1120,'y',200),
         'data', jsonb_build_object('label','HubSpot tier field','tool','hubspot'))
     ),
     'edges', jsonb_build_array(
       jsonb_build_object('id','e-trigger-0-data-0','source','trigger-0','target','data-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-0-data-1','source','data-0','target','data-1','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-1-think-0','source','data-1','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-think-0-update-0','source','think-0','target','update-0','markerEnd', jsonb_build_object('type','arrowclosed'))
     )
   )),

  -- 4. The Outbound Architect ──────────────────────────────────────────────
  ('outbound-architect', 'The Outbound Architect',
   'Builds prioritised outbound lists from ICP criteria, enriches accounts, identifies relevant personas, drafts personalised sequences and prepares rep-ready campaigns.',
   'Grow Revenue', 'External -> Sales', 'manual', 'SDR',
   '["OpenAI","HubSpot","Apollo","Clay","Instantly"]'::jsonb,
   ARRAY['Instantly','HubSpot'], true, 157,
   ARRAY['SDR', 'AE', 'Sales Manager'],
   ARRAY['Outbound Volume', 'Outbound Reply Rate'],
   ARRAY['outbound', 'prospecting', 'sequence', 'icp', 'persona', 'list build', 'enrichment', 'grow revenue'],
   'Build outbound campaigns from ICP to sequence',
   'Grow Revenue & Pipeline', 'Sales & Revenue',
   'AI-Native GTM Playbooks', 'Medium',
   jsonb_build_object(
     'nodes', jsonb_build_array(
       jsonb_build_object('id','trigger-0','type','triggerNode',
         'position', jsonb_build_object('x',0,'y',200),
         'data', jsonb_build_object('triggerType','manual','label','Build outbound campaign')),
       jsonb_build_object('id','data-0','type','dataSourceNode',
         'position', jsonb_build_object('x',280,'y',200),
         'data', jsonb_build_object('label','Apollo','source','Apollo','filter','ICP search')),
       jsonb_build_object('id','data-1','type','dataSourceNode',
         'position', jsonb_build_object('x',560,'y',200),
         'data', jsonb_build_object('label','Clay','source','Clay','filter','Enrich accounts')),
       jsonb_build_object('id','think-0','type','thinkNode',
         'position', jsonb_build_object('x',840,'y',200),
         'data', jsonb_build_object('label','Draft persona-specific sequences','platform','OpenAI')),
       jsonb_build_object('id','update-0','type','systemUpdateNode',
         'position', jsonb_build_object('x',1120,'y',200),
         'data', jsonb_build_object('label','Instantly sequence','tool','instantly'))
     ),
     'edges', jsonb_build_array(
       jsonb_build_object('id','e-trigger-0-data-0','source','trigger-0','target','data-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-0-data-1','source','data-0','target','data-1','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-1-think-0','source','data-1','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-think-0-update-0','source','think-0','target','update-0','markerEnd', jsonb_build_object('type','arrowclosed'))
     )
   )),

  -- 5. Cold Email Message Coach ────────────────────────────────────────────
  ('cold-email-message-coach', 'Cold Email Message Coach',
   'Reviews outbound messages against sales copy frameworks, buyer pain, account context and previous conversion data; then rewrites messaging for higher reply probability.',
   'Grow Revenue', 'Internal -> Sales', 'manual', 'SDR',
   '["OpenAI","HubSpot","Instantly","Notion"]'::jsonb,
   ARRAY['Notion','HubSpot'], false, 145,
   ARRAY['SDR', 'AE', 'Sales Enablement'],
   ARRAY['Reply Rate', 'Outbound Conversion'],
   ARRAY['cold email', 'messaging', 'sales copy', 'rewrite', 'sequence', 'reply rate', 'grow revenue'],
   'Improve cold outreach quality before launch',
   'Grow Revenue & Pipeline', 'Sales & Revenue',
   'AI-Native GTM Playbooks', 'Low',
   jsonb_build_object(
     'nodes', jsonb_build_array(
       jsonb_build_object('id','trigger-0','type','triggerNode',
         'position', jsonb_build_object('x',0,'y',200),
         'data', jsonb_build_object('triggerType','manual','label','Submit draft message')),
       jsonb_build_object('id','data-0','type','dataSourceNode',
         'position', jsonb_build_object('x',280,'y',200),
         'data', jsonb_build_object('label','HubSpot','source','HubSpot','filter','Account + persona context')),
       jsonb_build_object('id','think-0','type','thinkNode',
         'position', jsonb_build_object('x',560,'y',200),
         'data', jsonb_build_object('label','Score + rewrite copy','platform','OpenAI')),
       jsonb_build_object('id','update-0','type','systemUpdateNode',
         'position', jsonb_build_object('x',840,'y',200),
         'data', jsonb_build_object('label','Notion suggestions','tool','notion'))
     ),
     'edges', jsonb_build_array(
       jsonb_build_object('id','e-trigger-0-data-0','source','trigger-0','target','data-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-0-think-0','source','data-0','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-think-0-update-0','source','think-0','target','update-0','markerEnd', jsonb_build_object('type','arrowclosed'))
     )
   )),

  -- 6. Outbound Attribution Analyst ────────────────────────────────────────
  ('outbound-attribution-analyst', 'Outbound Attribution Analyst',
   'Connects outbound activity, anonymous web visits, CRM engagement and opportunity creation to reveal which campaigns, sequences and signals are actually driving pipeline.',
   'Executive Briefings', 'External -> Internal', 'schedule', 'RevOps',
   '["OpenAI","HubSpot","RB2B","Stripe","Notion"]'::jsonb,
   ARRAY['Notion','Slack'], false, 144,
   ARRAY['RevOps', 'VP of Sales', 'CEO', 'COO'],
   ARRAY['Attribution Accuracy', 'Pipeline Sourced'],
   ARRAY['attribution', 'outbound', 'reporting', 'revenue intelligence', 'executive briefing', 'pipeline', 'grow revenue', 'executive'],
   'Prove outbound influence beyond first-touch attribution',
   'Grow Revenue & Pipeline', 'Executive Leadership',
   'AI-Native GTM Playbooks', 'High',
   jsonb_build_object(
     'nodes', jsonb_build_array(
       jsonb_build_object('id','trigger-0','type','triggerNode',
         'position', jsonb_build_object('x',0,'y',200),
         'data', jsonb_build_object('triggerType','schedule','label','Weekly attribution roll-up')),
       jsonb_build_object('id','data-0','type','dataSourceNode',
         'position', jsonb_build_object('x',280,'y',200),
         'data', jsonb_build_object('label','HubSpot','source','HubSpot','filter','Engagement + deals')),
       jsonb_build_object('id','data-1','type','dataSourceNode',
         'position', jsonb_build_object('x',560,'y',200),
         'data', jsonb_build_object('label','RB2B','source','RB2B','filter','Anonymous visits')),
       jsonb_build_object('id','agg-0','type','aggregatorNode',
         'position', jsonb_build_object('x',840,'y',200),
         'data', jsonb_build_object('label','Stitch touchpoints')),
       jsonb_build_object('id','think-0','type','thinkNode',
         'position', jsonb_build_object('x',1120,'y',200),
         'data', jsonb_build_object('label','Attribute influence','platform','OpenAI')),
       jsonb_build_object('id','update-0','type','systemUpdateNode',
         'position', jsonb_build_object('x',1400,'y',200),
         'data', jsonb_build_object('label','Notion exec brief','tool','notion'))
     ),
     'edges', jsonb_build_array(
       jsonb_build_object('id','e-trigger-0-data-0','source','trigger-0','target','data-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-0-data-1','source','data-0','target','data-1','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-1-agg-0','source','data-1','target','agg-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-agg-0-think-0','source','agg-0','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-think-0-update-0','source','think-0','target','update-0','markerEnd', jsonb_build_object('type','arrowclosed'))
     )
   )),

  -- 7. The Dark Funnel Signal Miner ────────────────────────────────────────
  ('dark-funnel-signal-miner', 'The Dark Funnel Signal Miner',
   'Detects anonymous or semi-anonymous account activity across website visits, content engagement and market signals, then identifies likely contacts and creates personalised sales plays.',
   'Grow Revenue', 'External -> Sales', 'event', 'SDR',
   '["OpenAI","HubSpot","RB2B","Apollo","Slack"]'::jsonb,
   ARRAY['Slack','HubSpot'], true, 156,
   ARRAY['SDR', 'AE', 'RevOps'],
   ARRAY['Dark Funnel Conversion', 'Pipeline Velocity'],
   ARRAY['dark funnel', 'intent', 'anonymous', 'website visitor', 'pipeline', 'rb2b', 'sales play', 'grow revenue'],
   'Convert invisible demand into named opportunities',
   'Grow Revenue & Pipeline', 'Sales & Revenue',
   'AI-Native GTM Playbooks', 'High',
   jsonb_build_object(
     'nodes', jsonb_build_array(
       jsonb_build_object('id','trigger-0','type','triggerNode',
         'position', jsonb_build_object('x',0,'y',200),
         'data', jsonb_build_object('triggerType','event','label','Anonymous account visit')),
       jsonb_build_object('id','data-0','type','dataSourceNode',
         'position', jsonb_build_object('x',280,'y',200),
         'data', jsonb_build_object('label','RB2B','source','RB2B','filter','Identified visitor')),
       jsonb_build_object('id','data-1','type','dataSourceNode',
         'position', jsonb_build_object('x',560,'y',200),
         'data', jsonb_build_object('label','Apollo','source','Apollo','filter','Likely contacts')),
       jsonb_build_object('id','think-0','type','thinkNode',
         'position', jsonb_build_object('x',840,'y',200),
         'data', jsonb_build_object('label','Draft personalised play','platform','OpenAI')),
       jsonb_build_object('id','update-0','type','systemUpdateNode',
         'position', jsonb_build_object('x',1120,'y',200),
         'data', jsonb_build_object('label','HubSpot Task','tool','hubspot')),
       jsonb_build_object('id','delivery-0','type','deliveryNode',
         'position', jsonb_build_object('x',1400,'y',200),
         'data', jsonb_build_object('label','Slack rep brief','tool','slack'))
     ),
     'edges', jsonb_build_array(
       jsonb_build_object('id','e-trigger-0-data-0','source','trigger-0','target','data-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-0-data-1','source','data-0','target','data-1','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-1-think-0','source','data-1','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-think-0-update-0','source','think-0','target','update-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-update-0-delivery-0','source','update-0','target','delivery-0','markerEnd', jsonb_build_object('type','arrowclosed'))
     )
   )),

  -- 8. Meeting Request Orchestrator ────────────────────────────────────────
  ('meeting-request-orchestrator', 'Meeting Request Orchestrator',
   'Qualifies meeting requests, enriches the attendee and company, checks account history, assigns the right owner and generates a pre-meeting briefing.',
   'Optimise Operations', 'External -> Sales', 'event', 'AE',
   '["OpenAI","HubSpot","Google Calendar","Apollo","Slack"]'::jsonb,
   ARRAY['Slack','Google Calendar'], false, 143,
   ARRAY['AE', 'SDR', 'Sales Manager'],
   ARRAY['Meeting Show Rate', 'Sales Velocity'],
   ARRAY['meeting prep', 'routing', 'lead qualification', 'sales ops', 'briefing', 'calendar', 'optimise operations'],
   'Route and prep every qualified meeting automatically',
   'Optimise Operations', 'Sales & Revenue',
   'AI-Native GTM Playbooks', 'Medium',
   jsonb_build_object(
     'nodes', jsonb_build_array(
       jsonb_build_object('id','trigger-0','type','triggerNode',
         'position', jsonb_build_object('x',0,'y',200),
         'data', jsonb_build_object('triggerType','event','label','New meeting requested')),
       jsonb_build_object('id','data-0','type','dataSourceNode',
         'position', jsonb_build_object('x',280,'y',200),
         'data', jsonb_build_object('label','HubSpot','source','HubSpot','filter','Account history')),
       jsonb_build_object('id','data-1','type','dataSourceNode',
         'position', jsonb_build_object('x',560,'y',200),
         'data', jsonb_build_object('label','Apollo','source','Apollo','filter','Attendee enrich')),
       jsonb_build_object('id','think-0','type','thinkNode',
         'position', jsonb_build_object('x',840,'y',200),
         'data', jsonb_build_object('label','Qualify + draft brief','platform','OpenAI')),
       jsonb_build_object('id','update-0','type','systemUpdateNode',
         'position', jsonb_build_object('x',1120,'y',200),
         'data', jsonb_build_object('label','Google Calendar invite','tool','google calendar')),
       jsonb_build_object('id','delivery-0','type','deliveryNode',
         'position', jsonb_build_object('x',1400,'y',200),
         'data', jsonb_build_object('label','Slack briefing','tool','slack'))
     ),
     'edges', jsonb_build_array(
       jsonb_build_object('id','e-trigger-0-data-0','source','trigger-0','target','data-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-0-data-1','source','data-0','target','data-1','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-1-think-0','source','data-1','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-think-0-update-0','source','think-0','target','update-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-update-0-delivery-0','source','update-0','target','delivery-0','markerEnd', jsonb_build_object('type','arrowclosed'))
     )
   )),

  -- 9. The ABM Account Builder ─────────────────────────────────────────────
  ('abm-account-builder', 'The ABM Account Builder',
   'Creates ABM account lists by combining ICP criteria, CRM history, market events, hiring patterns, technology stack and competitor context.',
   'Grow Revenue', 'External -> Sales', 'manual', 'Sales Manager',
   '["OpenAI","HubSpot","Apollo","Perplexity","Notion"]'::jsonb,
   ARRAY['Notion','HubSpot'], true, 155,
   ARRAY['Sales Manager', 'AE', 'Product Marketing'],
   ARRAY['ABM Coverage', 'Pipeline Sourced'],
   ARRAY['abm', 'icp', 'account selection', 'market intelligence', 'target list', 'grow revenue'],
   'Build target account lists with live market intelligence',
   'Grow Revenue & Pipeline', 'Sales & Revenue',
   'AI-Native GTM Playbooks', 'Medium',
   jsonb_build_object(
     'nodes', jsonb_build_array(
       jsonb_build_object('id','trigger-0','type','triggerNode',
         'position', jsonb_build_object('x',0,'y',200),
         'data', jsonb_build_object('triggerType','manual','label','Build ABM list')),
       jsonb_build_object('id','data-0','type','dataSourceNode',
         'position', jsonb_build_object('x',280,'y',200),
         'data', jsonb_build_object('label','Apollo','source','Apollo','filter','ICP firmographics')),
       jsonb_build_object('id','data-1','type','dataSourceNode',
         'position', jsonb_build_object('x',560,'y',200),
         'data', jsonb_build_object('label','HubSpot','source','HubSpot','filter','Existing relationships')),
       jsonb_build_object('id','think-0','type','thinkNode',
         'position', jsonb_build_object('x',840,'y',200),
         'data', jsonb_build_object('label','Score + rank accounts','platform','OpenAI')),
       jsonb_build_object('id','update-0','type','systemUpdateNode',
         'position', jsonb_build_object('x',1120,'y',200),
         'data', jsonb_build_object('label','Notion target list','tool','notion'))
     ),
     'edges', jsonb_build_array(
       jsonb_build_object('id','e-trigger-0-data-0','source','trigger-0','target','data-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-0-data-1','source','data-0','target','data-1','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-1-think-0','source','data-1','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-think-0-update-0','source','think-0','target','update-0','markerEnd', jsonb_build_object('type','arrowclosed'))
     )
   )),

  -- 10. Territory Signal Scout ─────────────────────────────────────────────
  ('territory-signal-scout', 'Territory Signal Scout',
   'Monitors every account in a sales territory for live growth signals, risk signals, executive changes and competitive activity, then produces a daily rep briefing.',
   'Grow Revenue', 'External -> Sales', 'schedule', 'AE',
   '["OpenAI","HubSpot","Apollo","Slack"]'::jsonb,
   ARRAY['Slack'], false, 142,
   ARRAY['AE', 'Sales Manager', 'RevOps', 'CEO'],
   ARRAY['Territory Coverage', 'Pipeline Velocity'],
   ARRAY['territory', 'signals', 'sales intelligence', 'briefing', 'daily', 'executive briefing', 'grow revenue', 'executive'],
   'Replace static territory plans with live intelligence',
   'Grow Revenue & Pipeline', 'Sales & Revenue',
   'AI-Native GTM Playbooks', 'Medium',
   jsonb_build_object(
     'nodes', jsonb_build_array(
       jsonb_build_object('id','trigger-0','type','triggerNode',
         'position', jsonb_build_object('x',0,'y',200),
         'data', jsonb_build_object('triggerType','schedule','label','Daily territory sweep')),
       jsonb_build_object('id','data-0','type','dataSourceNode',
         'position', jsonb_build_object('x',280,'y',200),
         'data', jsonb_build_object('label','HubSpot','source','HubSpot','filter','Rep territory accounts')),
       jsonb_build_object('id','data-1','type','dataSourceNode',
         'position', jsonb_build_object('x',560,'y',200),
         'data', jsonb_build_object('label','Apollo','source','Apollo','filter','Growth + risk signals')),
       jsonb_build_object('id','think-0','type','thinkNode',
         'position', jsonb_build_object('x',840,'y',200),
         'data', jsonb_build_object('label','Synthesise rep briefing','platform','OpenAI')),
       jsonb_build_object('id','delivery-0','type','deliveryNode',
         'position', jsonb_build_object('x',1120,'y',200),
         'data', jsonb_build_object('label','Slack daily brief','tool','slack'))
     ),
     'edges', jsonb_build_array(
       jsonb_build_object('id','e-trigger-0-data-0','source','trigger-0','target','data-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-0-data-1','source','data-0','target','data-1','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-1-think-0','source','data-1','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-think-0-delivery-0','source','think-0','target','delivery-0','markerEnd', jsonb_build_object('type','arrowclosed'))
     )
   )),

  -- 11. LinkedIn-to-Blog Publisher ─────────────────────────────────────────
  ('linkedin-to-blog-publisher', 'LinkedIn-to-Blog Publisher',
   'Converts high-performing LinkedIn posts into structured, brand-aligned blog drafts, adds supporting research, creates SEO metadata and routes for approval before publishing.',
   'Launch Products', 'External -> Marketing', 'manual', 'Product Marketing',
   '["OpenAI","LinkedIn","Notion","Webflow","Perplexity"]'::jsonb,
   ARRAY['Notion','Webflow'], true, 154,
   ARRAY['Product Marketing', 'Content Marketer', 'Growth Marketer'],
   ARRAY['Content Velocity', 'Organic Traffic'],
   ARRAY['linkedin', 'blog', 'content', 'seo', 'long form', 'publishing', 'launch products', 'social to blog'],
   'Turn social insight into long-form content automatically',
   'Align Product & Strategy', 'Product & Marketing',
   'AI-Native GTM Playbooks', 'Medium',
   jsonb_build_object(
     'nodes', jsonb_build_array(
       jsonb_build_object('id','trigger-0','type','triggerNode',
         'position', jsonb_build_object('x',0,'y',200),
         'data', jsonb_build_object('triggerType','manual','label','Select top LinkedIn post')),
       jsonb_build_object('id','data-0','type','dataSourceNode',
         'position', jsonb_build_object('x',280,'y',200),
         'data', jsonb_build_object('label','LinkedIn','source','LinkedIn','filter','Top posts')),
       jsonb_build_object('id','think-0','type','thinkNode',
         'position', jsonb_build_object('x',560,'y',200),
         'data', jsonb_build_object('label','Expand into blog draft + SEO','platform','OpenAI')),
       jsonb_build_object('id','update-0','type','systemUpdateNode',
         'position', jsonb_build_object('x',840,'y',200),
         'data', jsonb_build_object('label','Notion draft','tool','notion')),
       jsonb_build_object('id','delivery-0','type','deliveryNode',
         'position', jsonb_build_object('x',1120,'y',200),
         'data', jsonb_build_object('label','Webflow review','tool','webflow'))
     ),
     'edges', jsonb_build_array(
       jsonb_build_object('id','e-trigger-0-data-0','source','trigger-0','target','data-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-0-think-0','source','data-0','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-think-0-update-0','source','think-0','target','update-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-update-0-delivery-0','source','update-0','target','delivery-0','markerEnd', jsonb_build_object('type','arrowclosed'))
     )
   )),

  -- 12. Founder Voice Content Engine ───────────────────────────────────────
  ('founder-voice-content-engine', 'Founder Voice Content Engine',
   'Learns the tone, structure and argument patterns from approved posts, then drafts new LinkedIn content from product updates, market shifts and internal strategy notes.',
   'Launch Products', 'Internal -> External', 'manual', 'Founder',
   '["OpenAI","Notion","LinkedIn","Perplexity"]'::jsonb,
   ARRAY['Notion','LinkedIn'], true, 153,
   ARRAY['Founder', 'Product Marketing', 'CEO'],
   ARRAY['Content Velocity', 'Inbound Pipeline'],
   ARRAY['founder content', 'linkedin', 'thought leadership', 'content ops', 'launch products', 'voice', 'tone'],
   'Scale authentic founder-led content without losing voice',
   'Align Product & Strategy', 'Product & Marketing',
   'AI-Native GTM Playbooks', 'Medium',
   jsonb_build_object(
     'nodes', jsonb_build_array(
       jsonb_build_object('id','trigger-0','type','triggerNode',
         'position', jsonb_build_object('x',0,'y',200),
         'data', jsonb_build_object('triggerType','manual','label','Submit insight or update')),
       jsonb_build_object('id','data-0','type','dataSourceNode',
         'position', jsonb_build_object('x',280,'y',200),
         'data', jsonb_build_object('label','Notion','source','Notion','filter','Approved post archive')),
       jsonb_build_object('id','think-0','type','thinkNode',
         'position', jsonb_build_object('x',560,'y',200),
         'data', jsonb_build_object('label','Draft in founder voice','platform','OpenAI')),
       jsonb_build_object('id','update-0','type','systemUpdateNode',
         'position', jsonb_build_object('x',840,'y',200),
         'data', jsonb_build_object('label','LinkedIn draft','tool','linkedin'))
     ),
     'edges', jsonb_build_array(
       jsonb_build_object('id','e-trigger-0-data-0','source','trigger-0','target','data-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-0-think-0','source','data-0','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-think-0-update-0','source','think-0','target','update-0','markerEnd', jsonb_build_object('type','arrowclosed'))
     )
   )),

  -- 13. Content Engagement Revenue Tracker ─────────────────────────────────
  ('content-engagement-revenue-tracker', 'Content Engagement Revenue Tracker',
   'Tracks who engages with executive and employee LinkedIn content, enriches those people and companies, scores fit and routes warm leads into CRM.',
   'Grow Revenue', 'External -> CRM', 'schedule', 'Demand Generation',
   '["OpenAI","LinkedIn","Apollo","HubSpot","Slack"]'::jsonb,
   ARRAY['HubSpot','Slack'], true, 152,
   ARRAY['Demand Generation', 'SDR', 'Product Marketing'],
   ARRAY['Warm Lead Volume', 'Content ROI'],
   ARRAY['content attribution', 'linkedin', 'warm leads', 'pipeline', 'engagement', 'content ROI', 'grow revenue'],
   'Turn content engagement into qualified pipeline',
   'Grow Revenue & Pipeline', 'Product & Marketing',
   'AI-Native GTM Playbooks', 'High',
   jsonb_build_object(
     'nodes', jsonb_build_array(
       jsonb_build_object('id','trigger-0','type','triggerNode',
         'position', jsonb_build_object('x',0,'y',200),
         'data', jsonb_build_object('triggerType','schedule','label','Daily engagement scan')),
       jsonb_build_object('id','data-0','type','dataSourceNode',
         'position', jsonb_build_object('x',280,'y',200),
         'data', jsonb_build_object('label','LinkedIn','source','LinkedIn','filter','Post engagements')),
       jsonb_build_object('id','data-1','type','dataSourceNode',
         'position', jsonb_build_object('x',560,'y',200),
         'data', jsonb_build_object('label','Apollo','source','Apollo','filter','Engager enrichment')),
       jsonb_build_object('id','think-0','type','thinkNode',
         'position', jsonb_build_object('x',840,'y',200),
         'data', jsonb_build_object('label','Score ICP fit','platform','OpenAI')),
       jsonb_build_object('id','update-0','type','systemUpdateNode',
         'position', jsonb_build_object('x',1120,'y',200),
         'data', jsonb_build_object('label','HubSpot warm lead','tool','hubspot')),
       jsonb_build_object('id','delivery-0','type','deliveryNode',
         'position', jsonb_build_object('x',1400,'y',200),
         'data', jsonb_build_object('label','Slack rep alert','tool','slack'))
     ),
     'edges', jsonb_build_array(
       jsonb_build_object('id','e-trigger-0-data-0','source','trigger-0','target','data-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-0-data-1','source','data-0','target','data-1','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-1-think-0','source','data-1','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-think-0-update-0','source','think-0','target','update-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-update-0-delivery-0','source','update-0','target','delivery-0','markerEnd', jsonb_build_object('type','arrowclosed'))
     )
   )),

  -- 14. Competitor Movement Sentinel ───────────────────────────────────────
  ('competitor-movement-sentinel', 'Competitor Movement Sentinel',
   'Monitors competitor websites, product launches, pricing pages, hiring, funding, partnerships and messaging changes; then summarises implications for Sales and Product.',
   'Monitor Competitors', 'External -> Internal', 'schedule', 'Product Marketing',
   '["OpenAI","Perplexity","HubSpot","Notion","Slack"]'::jsonb,
   ARRAY['Slack','Notion'], true, 151,
   ARRAY['Product Marketing', 'Competitive Intel Lead', 'CEO'],
   ARRAY['Competitive Win Rate', 'Time-to-Reaction'],
   ARRAY['competitor', 'competitive intelligence', 'battlecard', 'market monitoring', 'sales enablement', 'monitor competitors'],
   'Know when competitors move before your pipeline feels it',
   'Align Product & Strategy', 'Product & Marketing',
   'AI-Native GTM Playbooks', 'Medium',
   jsonb_build_object(
     'nodes', jsonb_build_array(
       jsonb_build_object('id','trigger-0','type','triggerNode',
         'position', jsonb_build_object('x',0,'y',200),
         'data', jsonb_build_object('triggerType','schedule','label','Daily competitor scan')),
       jsonb_build_object('id','data-0','type','dataSourceNode',
         'position', jsonb_build_object('x',280,'y',200),
         'data', jsonb_build_object('label','Competitor sites','source','OpenAI','filter','Pricing + launches + hiring')),
       jsonb_build_object('id','think-0','type','thinkNode',
         'position', jsonb_build_object('x',560,'y',200),
         'data', jsonb_build_object('label','Summarise implications','platform','OpenAI')),
       jsonb_build_object('id','update-0','type','systemUpdateNode',
         'position', jsonb_build_object('x',840,'y',200),
         'data', jsonb_build_object('label','Notion battlecard','tool','notion')),
       jsonb_build_object('id','delivery-0','type','deliveryNode',
         'position', jsonb_build_object('x',1120,'y',200),
         'data', jsonb_build_object('label','Slack alert','tool','slack'))
     ),
     'edges', jsonb_build_array(
       jsonb_build_object('id','e-trigger-0-data-0','source','trigger-0','target','data-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-0-think-0','source','data-0','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-think-0-update-0','source','think-0','target','update-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-update-0-delivery-0','source','update-0','target','delivery-0','markerEnd', jsonb_build_object('type','arrowclosed'))
     )
   )),

  -- 15. Launch Command Agent ───────────────────────────────────────────────
  ('launch-command-agent', 'Launch Command Agent',
   'Converts a product launch brief into a full GTM launch plan, including audience, messaging, channels, owners, dates, risks and readiness checks.',
   'Launch Products', 'Internal -> Internal', 'manual', 'Product Marketing',
   '["OpenAI","Linear","Productboard","HubSpot","Slack"]'::jsonb,
   ARRAY['Slack','Linear'], true, 150,
   ARRAY['Product Marketing', 'Product Management', 'CEO'],
   ARRAY['Launch Readiness', 'Time-to-Market'],
   ARRAY['launch', 'gtm', 'product marketing', 'readiness', 'plan', 'rollout', 'launch products'],
   'Move from launch idea to execution plan in minutes',
   'Align Product & Strategy', 'Product & Marketing',
   'AI-Native GTM Playbooks', 'Medium',
   jsonb_build_object(
     'nodes', jsonb_build_array(
       jsonb_build_object('id','trigger-0','type','triggerNode',
         'position', jsonb_build_object('x',0,'y',200),
         'data', jsonb_build_object('triggerType','manual','label','Submit launch brief')),
       jsonb_build_object('id','data-0','type','dataSourceNode',
         'position', jsonb_build_object('x',280,'y',200),
         'data', jsonb_build_object('label','Productboard','source','Productboard','filter','Launch feature')),
       jsonb_build_object('id','think-0','type','thinkNode',
         'position', jsonb_build_object('x',560,'y',200),
         'data', jsonb_build_object('label','Generate launch plan','platform','OpenAI')),
       jsonb_build_object('id','update-0','type','systemUpdateNode',
         'position', jsonb_build_object('x',840,'y',200),
         'data', jsonb_build_object('label','Linear tasks','tool','linear')),
       jsonb_build_object('id','delivery-0','type','deliveryNode',
         'position', jsonb_build_object('x',1120,'y',200),
         'data', jsonb_build_object('label','Slack launch room','tool','slack'))
     ),
     'edges', jsonb_build_array(
       jsonb_build_object('id','e-trigger-0-data-0','source','trigger-0','target','data-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-data-0-think-0','source','data-0','target','think-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-think-0-update-0','source','think-0','target','update-0','markerEnd', jsonb_build_object('type','arrowclosed')),
       jsonb_build_object('id','e-update-0-delivery-0','source','update-0','target','delivery-0','markerEnd', jsonb_build_object('type','arrowclosed'))
     )
   ))

ON CONFLICT (agent_id) DO UPDATE SET
  name              = EXCLUDED.name,
  description       = EXCLUDED.description,
  category          = EXCLUDED.category,
  context_scope     = EXCLUDED.context_scope,
  delivery_channels = EXCLUDED.delivery_channels,
  is_featured       = EXCLUDED.is_featured,
  value_score       = EXCLUDED.value_score,
  target_roles      = EXCLUDED.target_roles,
  target_metrics    = EXCLUDED.target_metrics,
  semantic_synonyms = EXCLUDED.semantic_synonyms,
  cost_of_inaction  = EXCLUDED.cost_of_inaction,
  jtbd_intent       = EXCLUDED.jtbd_intent,
  jtbd_role         = EXCLUDED.jtbd_role,
  collection        = EXCLUDED.collection,
  setup_complexity  = EXCLUDED.setup_complexity,
  canvas_data       = EXCLUDED.canvas_data;

COMMIT;
