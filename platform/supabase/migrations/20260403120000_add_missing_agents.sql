-- Migration: Add 16 missing agents to star_library + fix 3 name inconsistencies
-- These agents were listed by the product team as required in the Discover tab.

-- ── Recreate canvas builder helper (dropped in seed migration) ─────────────────
CREATE OR REPLACE FUNCTION _lib_canvas(
  p_trigger  text,
  p_sources  text[],
  p_post     text,
  p_delivery text DEFAULT 'Slack',
  p_think    text DEFAULT 'OpenAI'
) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
  x      int  := 0;
  i      int  := 0;
  nodes  jsonb := '[]'::jsonb;
  edges  jsonb := '[]'::jsonb;
  prev   text;
  curr   text;
  src    text;
BEGIN
  curr  := 'trigger-0';
  nodes := nodes || jsonb_build_array(jsonb_build_object(
    'id', curr, 'type', 'triggerNode',
    'position', jsonb_build_object('x', x, 'y', 200),
    'data', jsonb_build_object('triggerType', p_trigger, 'label', 'Trigger')
  ));
  prev := curr;

  FOREACH src IN ARRAY p_sources LOOP
    x    := x + 280;
    curr := 'data-' || i;
    nodes := nodes || jsonb_build_array(jsonb_build_object(
      'id', curr, 'type', 'dataSourceNode',
      'position', jsonb_build_object('x', x, 'y', 200),
      'data', jsonb_build_object('label', src, 'source', src)
    ));
    edges := edges || jsonb_build_array(jsonb_build_object(
      'id', 'e-' || prev || '-' || curr,
      'source', prev, 'target', curr,
      'markerEnd', jsonb_build_object('type', 'arrowclosed')
    ));
    prev := curr;
    i    := i + 1;
  END LOOP;

  x    := x + 280;
  curr := 'think-0';
  nodes := nodes || jsonb_build_array(jsonb_build_object(
    'id', curr, 'type', 'thinkNode',
    'position', jsonb_build_object('x', x, 'y', 200),
    'data', jsonb_build_object('label', 'Think', 'platform', p_think)
  ));
  edges := edges || jsonb_build_array(jsonb_build_object(
    'id', 'e-' || prev || '-' || curr,
    'source', prev, 'target', curr,
    'markerEnd', jsonb_build_object('type', 'arrowclosed')
  ));
  prev := curr;

  x    := x + 280;
  curr := 'update-0';
  nodes := nodes || jsonb_build_array(jsonb_build_object(
    'id', curr, 'type', 'systemUpdateNode',
    'position', jsonb_build_object('x', x, 'y', 200),
    'data', jsonb_build_object('label', p_post, 'tool', lower(p_post))
  ));
  edges := edges || jsonb_build_array(jsonb_build_object(
    'id', 'e-' || prev || '-' || curr,
    'source', prev, 'target', curr,
    'markerEnd', jsonb_build_object('type', 'arrowclosed')
  ));
  prev := curr;

  x    := x + 280;
  curr := 'delivery-0';
  nodes := nodes || jsonb_build_array(jsonb_build_object(
    'id', curr, 'type', 'deliveryNode',
    'position', jsonb_build_object('x', x, 'y', 200),
    'data', jsonb_build_object('label', p_delivery, 'tool', lower(p_delivery))
  ));
  edges := edges || jsonb_build_array(jsonb_build_object(
    'id', 'e-' || prev || '-' || curr,
    'source', prev, 'target', curr,
    'markerEnd', jsonb_build_object('type', 'arrowclosed')
  ));

  RETURN jsonb_build_object('nodes', nodes, 'edges', edges);
END;
$$;

-- ── Fix name inconsistencies (add "The" prefix to match product spec) ──────────
UPDATE public.star_library SET name = 'The Competitive Intel Striker'
  WHERE agent_id = 'sls_009';

UPDATE public.star_library SET name = 'The Ghosted Pipeline Reviver'
  WHERE agent_id = 'sls_002';

UPDATE public.star_library SET name = 'The Executive Event Briefer'
  WHERE agent_id = 'exe_011';

-- ── Insert 16 missing agents ───────────────────────────────────────────────────
INSERT INTO public.star_library
  (agent_id, name, description, category, direction, trigger_type, primary_beneficiary,
   context_scope, delivery_channels, is_featured, value_score, canvas_data)
VALUES

  -- 1. The QBR Automator
  ('vee_001', 'The QBR Automator',
   'Before a contract renewal, pull support tickets and usage metrics, synthesize account health, and auto-generate a branded QBR deck.',
   'Sales Orchestration & Pipeline Velocity', 'CRM -> Internal', 'schedule', 'Account Executive',
   '["OpenAI","HubSpot","Linear"]'::jsonb,
   ARRAY['Slack'], true, 130,
   _lib_canvas('schedule', ARRAY['HubSpot','Linear'], 'HubSpot', 'Slack', 'OpenAI')),

  -- 2. The Dark Funnel Account Scorer
  ('vee_002', 'The Dark Funnel Account Scorer',
   'When anonymous intent surges on a target account, find matching contacts, research their pain points, and draft hyper-targeted outreach.',
   'Market Intelligence & Base Enrichment', 'External -> CRM', 'webhook', 'Sales',
   '["OpenAI","HubSpot","Perplexity"]'::jsonb,
   ARRAY['Slack'], true, 125,
   _lib_canvas('webhook', ARRAY['HubSpot','Perplexity'], 'HubSpot', 'Slack', 'OpenAI')),

  -- 3. The Win-Back Engine
  ('vee_003', 'The Win-Back Engine',
   'When a Jira epic ships, cross-reference closed-lost deals in HubSpot to find prospects who left due to missing features, then draft personalised win-back emails for sales review.',
   'Sales Orchestration & Pipeline Velocity', 'Engineering -> Sales', 'webhook', 'Account Executive',
   '["OpenAI","Linear","HubSpot","Perplexity"]'::jsonb,
   ARRAY['Slack'], true, 135,
   _lib_canvas('webhook', ARRAY['Linear','HubSpot','Perplexity'], 'HubSpot', 'Slack', 'OpenAI')),

  -- 4. The Enablement Engine
  ('vee_004', 'The Enablement Engine',
   'When a release ships, auto-generate sales talking points and HeyGen video, then deliver to Sales and GTM via Slack.',
   'Asset Generation & Media Synthesis', 'Engineering -> Sales', 'webhook', 'Sales Enablement',
   '["OpenAI","Linear","Perplexity"]'::jsonb,
   ARRAY['Slack'], false, 120,
   _lib_canvas('webhook', ARRAY['Linear','Perplexity'], 'Notion', 'Slack', 'OpenAI')),

  -- 5. The Launch Pilot
  ('vee_005', 'The Launch Pilot',
   'When a launch is created, generate a multi-channel launch checklist and distribute to GTM, Sales, and CS via Teams/Slack.',
   'Sales Orchestration & Pipeline Velocity', 'Product -> Sales', 'webhook', 'GTM',
   '["OpenAI","Linear"]'::jsonb,
   ARRAY['Slack'], false, 115,
   _lib_canvas('webhook', ARRAY['Linear'], 'Notion', 'Slack', 'OpenAI')),

  -- 6. Weekly Sales Video Briefing
  ('vee_006', 'Weekly Sales Video Briefing',
   'This agent generates a weekly HeyGen video briefing for qualified HubSpot deals and delivers it to MS Teams every Monday.',
   'Asset Generation & Media Synthesis', 'CRM -> Internal', 'schedule', 'Sales',
   '["OpenAI","HubSpot"]'::jsonb,
   ARRAY['MS Teams'], false, 110,
   _lib_canvas('schedule', ARRAY['HubSpot'], 'HubSpot', 'MS Teams', 'OpenAI')),

  -- 7. The Upsell Trigger
  ('vee_007', 'The Upsell Trigger',
   'When a user hits usage limits or clicks gated enterprise features, check their contract status and draft a personalized upgrade proposal.',
   'Technical Customer Success & Revenue Protection', 'CRM -> CRM', 'webhook', 'Customer Success',
   '["OpenAI","HubSpot","Linear"]'::jsonb,
   ARRAY['Slack'], false, 118,
   _lib_canvas('webhook', ARRAY['HubSpot','Linear'], 'HubSpot', 'Slack', 'OpenAI')),

  -- 8. The Loss Analyst
  ('vee_008', 'The Loss Analyst',
   'Every Monday, summarize closed-lost themes from HubSpot and surface insights to Product and GTM.',
   'Sales Orchestration & Pipeline Velocity', 'CRM -> Internal', 'schedule', 'RevOps',
   '["OpenAI","HubSpot"]'::jsonb,
   ARRAY['Slack'], false, 105,
   _lib_canvas('schedule', ARRAY['HubSpot'], 'Notion', 'Slack', 'OpenAI')),

  -- 9. The Churn Risk Escalation Matrix
  ('vee_009', 'The Churn Risk Escalation Matrix',
   'When a high-severity support ticket arrives from a high-value account, draft an executive apology and remediation plan for VP approval.',
   'Technical Customer Success & Revenue Protection', 'Support -> Executive', 'webhook', 'Customer Success',
   '["OpenAI","HubSpot"]'::jsonb,
   ARRAY['Slack'], false, 122,
   _lib_canvas('webhook', ARRAY['HubSpot'], 'HubSpot', 'Slack', 'OpenAI')),

  -- 10. The Knowledge Curator
  ('vee_010', 'The Knowledge Curator',
   'When new features ship from Linear/Jira, auto-generate FAQ and troubleshooting docs for Support and CS.',
   'Workspace Orchestration & Internal Knowledge', 'Engineering -> Support', 'webhook', 'Customer Success',
   '["OpenAI","Linear"]'::jsonb,
   ARRAY['Notion'], false, 95,
   _lib_canvas('webhook', ARRAY['Linear'], 'Notion', 'Slack', 'OpenAI')),

  -- 11. The Incident Commander
  ('vee_011', 'The Incident Commander',
   'After an incident is resolved in Linear/Jira, auto-generate an incident post-mortem and share with CEO, Product, and CS.',
   'Engineering Alignment & Execution', 'Engineering -> Internal', 'webhook', 'Engineering',
   '["OpenAI","Linear"]'::jsonb,
   ARRAY['Slack'], false, 108,
   _lib_canvas('webhook', ARRAY['Linear'], 'Notion', 'Slack', 'OpenAI')),

  -- 12. The Roadmap Sync
  ('vee_012', 'The Roadmap Sync',
   'Periodically pull the latest roadmap from Productboard/ProdPad and generate an executive roadmap view for CEO, GTM, and Sales.',
   'Product Discovery, Feedback & Strategy', 'Product -> Executive', 'schedule', 'Product',
   '["OpenAI","Linear","Productboard"]'::jsonb,
   ARRAY['Slack'], false, 100,
   _lib_canvas('schedule', ARRAY['Linear','Productboard'], 'Notion', 'Slack', 'OpenAI')),

  -- 13. The Strategic North Star
  ('vee_013', 'The Strategic North Star',
   'Compile internal strategy data into a GTM Strategy Deck for CEO, GTM, Sales, and Product teams via Teams/HubSpot.',
   'Workspace Orchestration & Internal Knowledge', 'Cross-Functional -> Executive', 'schedule', 'Executive',
   '["OpenAI","Perplexity"]'::jsonb,
   ARRAY['Slack'], true, 112,
   _lib_canvas('schedule', ARRAY['Perplexity'], 'Notion', 'Slack', 'OpenAI')),

  -- 14. The ICP Refiner
  ('vee_014', 'The ICP Refiner',
   'Analyze HubSpot and Perplexity data to refine ICP alignment, then deliver an updated ICP doc to Product and Sales via Teams/Productboard.',
   'Market Intelligence & Base Enrichment', 'CRM -> Internal', 'schedule', 'Marketing',
   '["OpenAI","HubSpot","Perplexity","Productboard"]'::jsonb,
   ARRAY['Slack'], false, 107,
   _lib_canvas('schedule', ARRAY['HubSpot','Perplexity'], 'Notion', 'Slack', 'OpenAI')),

  -- 15. The Intel Scout
  ('vee_015', 'The Intel Scout',
   'When new competitor intel arrives via Perplexity, refresh battlecards and notify Sales and Product.',
   'Market Intelligence & Base Enrichment', 'External -> Internal', 'webhook', 'Product Marketing',
   '["OpenAI","Perplexity"]'::jsonb,
   ARRAY['Slack'], false, 115,
   _lib_canvas('webhook', ARRAY['Perplexity'], 'Notion', 'Slack', 'OpenAI')),

  -- 16. The Executive Shield
  ('vee_016', 'The Executive Shield',
   'When a high-value account escalation is detected in HubSpot, generate an executive escalation brief for CEO and Sales via priority Slack.',
   'Technical Customer Success & Revenue Protection', 'Support -> Executive', 'webhook', 'Executive',
   '["OpenAI","HubSpot"]'::jsonb,
   ARRAY['Slack'], true, 128,
   _lib_canvas('webhook', ARRAY['HubSpot'], 'HubSpot', 'Slack', 'OpenAI'));

-- ── Cleanup helper ─────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS _lib_canvas(text, text[], text, text, text);
