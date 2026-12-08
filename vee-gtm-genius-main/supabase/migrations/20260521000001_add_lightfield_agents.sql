-- Migration: Seed the six Lightfield-native agents (PRD §7).
--
-- These agents exist to demonstrate the Lightfield integration's unique
-- capabilities — transcript intelligence, lifecycle deltas, semantic
-- retrieval and knowledge writeback. They are not duplicates of the
-- HubSpot/Pipedrive equivalents because the source platform changes the
-- shape of the agent: Lightfield agents read transcripts, objections,
-- competitor mentions and sentiment trajectories that HubSpot/Pipedrive
-- never expose.

-- ── Inline canvas builder (mirrors the helper used in the 154-agent seed) ──
CREATE OR REPLACE FUNCTION _lf_canvas(
  p_trigger  text,      -- 'schedule' | 'webhook' | 'event'
  p_sources  text[],    -- GET platform names
  p_post     text,      -- POST (system update) platform
  p_delivery text DEFAULT 'Slack',
  p_think    text DEFAULT 'OpenAI'
) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
  x      int   := 0;
  i      int   := 0;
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
    'data', jsonb_build_object('label', p_delivery, 'channel', lower(p_delivery))
  ));
  edges := edges || jsonb_build_array(jsonb_build_object(
    'id', 'e-' || prev || '-' || curr,
    'source', prev, 'target', curr,
    'markerEnd', jsonb_build_object('type', 'arrowclosed')
  ));

  RETURN jsonb_build_object('nodes', nodes, 'edges', edges);
END
$$;

-- ── Lightfield agents ─────────────────────────────────────────────────────────
INSERT INTO public.star_library
  (agent_id, name, description, category, direction, trigger_type, primary_beneficiary,
   delivery_channels, is_featured, value_score, canvas_data)
VALUES
  ('lfd_001', 'Meeting Objection Analyzer',
   'Analyses every recent Lightfield transcript for recurring objections, clusters them by theme, and automatically updates the matching battlecard in your knowledge area. Product Marketing gets a live view of which objections are landing — and stops finding out from Gong dashboards a quarter too late.',
   'Market Intelligence & Base Enrichment', 'CRM -> Internal', 'schedule', 'Product Marketing',
   ARRAY['Slack'], true, 148,
   _lf_canvas('schedule', ARRAY['Lightfield'], 'Lightfield', 'Slack', 'Claude')),

  ('lfd_002', 'Deal Slippage Predictor',
   'Combines Lightfield transcript sentiment with opportunity lifecycle deltas (stage age, forecast drift, competitor mentions) to predict slippage 14+ days before it shows up in the forecast. Adds risk flags directly to the opportunity and pings the AE with a recovery brief.',
   'Sales Orchestration & Pipeline Velocity', 'CRM -> Sales', 'event', 'Account Executive',
   ARRAY['Slack'], true, 152,
   _lf_canvas('event', ARRAY['Lightfield'], 'Lightfield', 'Slack', 'OpenAI')),

  ('lfd_003', 'Expansion Signal Detector',
   'Scans Lightfield meetings for buying intent across the installed base — phrases like "roll this out to the team", positive sentiment trajectory, additional stakeholders joining calls — then drafts an expansion brief and creates an AM task with the deal angle pre-loaded.',
   'Sales Orchestration & Pipeline Velocity', 'CRM -> Sales', 'event', 'Account Manager',
   ARRAY['Slack'], true, 140,
   _lf_canvas('event', ARRAY['Lightfield'], 'Lightfield', 'Slack', 'Claude')),

  ('lfd_004', 'Executive Call Briefing Agent',
   'Synthesises every enterprise meeting from the past week into a strategic executive briefing: deal-by-deal summaries, recurring blockers, competitive landscape and forecast confidence. Published to a Notion exec page and emailed to leadership every Monday morning.',
   'Workspace Orchestration & Internal Knowledge', 'CRM -> Executive', 'schedule', 'Executive',
   ARRAY['Email'], true, 138,
   _lf_canvas('schedule', ARRAY['Lightfield'], 'Notion', 'Email', 'Gemini')),

  ('lfd_005', 'Persona Drift Detector',
   'Detects when the buying committee shifts mid-deal — new stakeholders joining calls, original champion going quiet, procurement appearing — and updates the persona classification on each contact in Lightfield. AEs get a heads-up before they walk into a different room than they prepared for.',
   'Market Intelligence & Base Enrichment', 'CRM -> Sales', 'event', 'Account Executive',
   ARRAY['Slack'], false, 125,
   _lf_canvas('event', ARRAY['Lightfield'], 'Lightfield', 'Slack', 'Claude')),

  ('lfd_006', 'Competitive Threat Sentinel',
   'Tracks competitor mentions across every Lightfield meeting in real time. When a competitor is named, retrieves the matching battlecard from your knowledge area, drafts a rebuttal, appends it to the opportunity as a risk flag, and alerts the AE — all before the rep gets back to their desk.',
   'Market Intelligence & Base Enrichment', 'CRM -> Sales', 'event', 'Account Executive',
   ARRAY['Slack'], true, 145,
   _lf_canvas('event', ARRAY['Lightfield'], 'Lightfield', 'Slack', 'OpenAI'));

-- ── Cleanup helper ────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS _lf_canvas(text, text[], text, text, text);
