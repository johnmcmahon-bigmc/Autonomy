-- Migration: Add semantic search metadata columns to star_library
-- Enables intent-driven agent discovery via target roles, metrics, and synonyms.

ALTER TABLE public.star_library
  ADD COLUMN IF NOT EXISTS target_roles text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS target_metrics text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS semantic_synonyms text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS cost_of_inaction text;

-- ── Seed the 31 highest-impact agents with semantic metadata ─────────────────

-- Category 1: Growth & Pipeline Velocity (New ARR)

UPDATE public.star_library SET
  target_roles = ARRAY['SDR', 'AE', 'Marketing Ops'],
  target_metrics = ARRAY['Pipeline Velocity', 'Inbound Conversion'],
  semantic_synonyms = ARRAY['dark funnel', 'intent', 'pricing page', 'buying committee', 'outreach', 'high intent', 'visitor', 'anonymous'],
  cost_of_inaction = 'Capture 3x more high-intent visitors'
WHERE agent_id = 'sls_019';

UPDATE public.star_library SET
  target_roles = ARRAY['AE', 'Sales Manager'],
  target_metrics = ARRAY['Pipeline Recapture', 'Sales Velocity'],
  semantic_synonyms = ARRAY['ghosted', 'stalled', 'silent', 'dead deal', 're-engage', 'follow up', 'cold', 'dormant', 'revive'],
  cost_of_inaction = 'Revive 15% of stalled pipeline'
WHERE agent_id = 'sls_002';

UPDATE public.star_library SET
  target_roles = ARRAY['AE', 'Sales Enablement'],
  target_metrics = ARRAY['Sales Velocity', 'Win Rate'],
  semantic_synonyms = ARRAY['pitch', 'deck', 'tailor', 'customize', 'prep', 'faster', 'presentation', 'prospect', 'personalize', 'efficiency'],
  cost_of_inaction = 'Save 2 hours per pitch deck'
WHERE agent_id = 'ast_003';

UPDATE public.star_library SET
  target_roles = ARRAY['GTM Leader', 'Product Marketing'],
  target_metrics = ARRAY['Sales Velocity', 'Win Rate'],
  semantic_synonyms = ARRAY['competitor', 'competitive', 'rival', 'funding', 'hiring', 'battlecard', 'war room', 'defensive', 'threat', 'market move'],
  cost_of_inaction = 'React to competitor moves in hours, not weeks'
WHERE agent_id = 'sls_009';

UPDATE public.star_library SET
  target_roles = ARRAY['SDR', 'RevOps'],
  target_metrics = ARRAY['Lead Response Time', 'CAC'],
  semantic_synonyms = ARRAY['inbound', 'qualify', 'score', 'route', 'lead', 'ICP', 'auto-qualify', 'triage', 'response time'],
  cost_of_inaction = 'Cut lead response time to under 5 minutes'
WHERE agent_id = 'mkt_001';

UPDATE public.star_library SET
  target_roles = ARRAY['Sales', 'AE', 'Sales Manager'],
  target_metrics = ARRAY['Pipeline Velocity', 'Win Rate'],
  semantic_synonyms = ARRAY['pipeline', 'review', 'prep', 'briefing', 'forecast', 'deal', 'meeting', 'preparation', 'CRM data'],
  cost_of_inaction = 'Recapture 3 hours per pipeline review'
WHERE agent_id = 'sls_001';

-- Category 2: Retention & Defence (Defending GRR)

UPDATE public.star_library SET
  target_roles = ARRAY['CSM', 'CS Leader'],
  target_metrics = ARRAY['Defend GRR', 'Churn Defence'],
  semantic_synonyms = ARRAY['churn', 'usage drop', 'sentiment', 'at risk', 'health score', 'predict', 'early warning', 'retention', 'save'],
  cost_of_inaction = 'Detect churn signals 30 days earlier'
WHERE agent_id = 'cs_004';

UPDATE public.star_library SET
  target_roles = ARRAY['C-Suite', 'CS Leader'],
  target_metrics = ARRAY['Defend GRR', 'Churn Defence'],
  semantic_synonyms = ARRAY['outage', 'incident', 'ARR at risk', 'executive', 'crisis', 'comms', 'shield', 'protect', 'tier 1'],
  cost_of_inaction = 'Protect ARR during critical incidents'
WHERE agent_id = 'cs_001';

UPDATE public.star_library SET
  target_roles = ARRAY['Finance', 'RevOps'],
  target_metrics = ARRAY['Defend GRR', 'Involuntary Churn'],
  semantic_synonyms = ARRAY['payment', 'failed', 'dunning', 'retry', 'billing', 'invoice', 'rescue', 'decline', 'card expired'],
  cost_of_inaction = 'Recover 40% of failed payments automatically'
WHERE agent_id = 'fin_002';

UPDATE public.star_library SET
  target_roles = ARRAY['Support Lead', 'CSM'],
  target_metrics = ARRAY['Defend GRR', 'Support SLA'],
  semantic_synonyms = ARRAY['VIP', 'P1', 'escalation', 'priority', 'ticket', 'resolution', 'CSAT', 'SLA', 'tier 1'],
  cost_of_inaction = 'Resolve VIP tickets 50% faster'
WHERE agent_id = 'cs_009';

UPDATE public.star_library SET
  target_roles = ARRAY['CSM', 'Account Manager'],
  target_metrics = ARRAY['Defend GRR', 'Account Health'],
  semantic_synonyms = ARRAY['health', 'score', 'monitor', 'alert', 'risk', 'engagement', 'sentiment', 'usage'],
  cost_of_inaction = 'Catch at-risk accounts before renewal'
WHERE agent_id = 'cs_003';

-- Category 3: Expansion (Driving NRR)

UPDATE public.star_library SET
  target_roles = ARRAY['Account Manager', 'AE'],
  target_metrics = ARRAY['Drive NRR', 'Expansion ARR'],
  semantic_synonyms = ARRAY['upsell', 'tier limit', 'usage', 'upgrade', 'expand', 'seat', 'plan', 'growth', 'consumption'],
  cost_of_inaction = 'Surface upsell signals automatically'
WHERE agent_id = 'fin_001';

UPDATE public.star_library SET
  target_roles = ARRAY['RevOps', 'Sales Manager'],
  target_metrics = ARRAY['Drive NRR', 'Seat Utilisation'],
  semantic_synonyms = ARRAY['expansion', 'seat', 'utilisation', 'renewal', 'signal', 'route', 'capacity', 'headcount'],
  cost_of_inaction = 'Catch expansion signals before renewal'
WHERE agent_id = 'sls_010';

UPDATE public.star_library SET
  target_roles = ARRAY['CSM', 'CS Leader'],
  target_metrics = ARRAY['Drive NRR', 'Renewal Velocity'],
  semantic_synonyms = ARRAY['QBR', 'quarterly', 'review', 'renewal', 'ROI', 'value', 'narrative', 'deck', 'recalculate'],
  cost_of_inaction = 'Recapture 4 hours per CSM per QBR'
WHERE agent_id = 'ast_001';

UPDATE public.star_library SET
  target_roles = ARRAY['Growth Marketer', 'Product'],
  target_metrics = ARRAY['Drive NRR', 'PLG Conversion'],
  semantic_synonyms = ARRAY['trial', 'convert', 'activation', 'aha moment', 'onboard', 'PLG', 'freemium', 'signup'],
  cost_of_inaction = 'Double trial-to-paid conversion rate'
WHERE agent_id = 'cs_002';

-- Category 4: Product & Engineering ROI

UPDATE public.star_library SET
  target_roles = ARRAY['Engineering Manager'],
  target_metrics = ARRAY['R&D ROI', 'System Reliability'],
  semantic_synonyms = ARRAY['tech debt', 'error', 'spike', 'deploy', 'reliability', 'bug', 'regression', 'performance'],
  cost_of_inaction = 'Quantify tech debt in ARR impact'
WHERE agent_id = 'eng_009';

UPDATE public.star_library SET
  target_roles = ARRAY['DevOps', 'SRE'],
  target_metrics = ARRAY['R&D ROI', 'MTTR'],
  semantic_synonyms = ARRAY['regression', 'latency', 'API', 'rollback', 'alert', 'incident', 'recovery', 'outage', 'performance'],
  cost_of_inaction = 'Cut mean time to recovery by 60%'
WHERE agent_id = 'eng_008';

UPDATE public.star_library SET
  target_roles = ARRAY['Head of Product', 'CTO'],
  target_metrics = ARRAY['R&D ROI', 'R&D Efficiency'],
  semantic_synonyms = ARRAY['feature', 'ROI', 'adoption', 'dev hours', 'ship', 'epic', 'engineering cost', 'value', 'audit'],
  cost_of_inaction = 'Prove feature ROI within 30 days of launch'
WHERE agent_id = 'eng_016';

UPDATE public.star_library SET
  target_roles = ARRAY['Product Designer', 'Product Manager'],
  target_metrics = ARRAY['R&D ROI', 'User Activation'],
  semantic_synonyms = ARRAY['friction', 'rage click', 'UX', 'roadmap', 'support ticket', 'user experience', 'drop off', 'funnel'],
  cost_of_inaction = 'Turn friction signals into roadmap items automatically'
WHERE agent_id = 'prd_018';

UPDATE public.star_library SET
  target_roles = ARRAY['Product Manager', 'UX Researcher'],
  target_metrics = ARRAY['R&D ROI', 'Customer Centricity'],
  semantic_synonyms = ARRAY['voice of customer', 'VOC', 'feedback', 'theme', 'sentiment', 'ticket', 'chat', 'synthesize', 'trend'],
  cost_of_inaction = 'Synthesize customer themes weekly, not quarterly'
WHERE agent_id = 'prd_004';

UPDATE public.star_library SET
  target_roles = ARRAY['Product Marketing'],
  target_metrics = ARRAY['R&D ROI', 'Time-to-Market Comms'],
  semantic_synonyms = ARRAY['release', 'changelog', 'notes', 'publish', 'ship', 'PR', 'merge', 'update', 'transparency'],
  cost_of_inaction = 'Publish release notes in minutes, not days'
WHERE agent_id = 'eng_005';

-- Category 5: Operational Leverage & Compliance (Rule of 40)

UPDATE public.star_library SET
  target_roles = ARRAY['CRO', 'Deal Desk'],
  target_metrics = ARRAY['OpEx Efficiency', 'Profit Margins'],
  semantic_synonyms = ARRAY['discount', 'margin', 'approval', 'pricing', 'override', 'quote', 'deal desk'],
  cost_of_inaction = 'Prevent margin erosion on every deal'
WHERE agent_id = 'fin_005';

UPDATE public.star_library SET
  target_roles = ARRAY['Finance', 'RevOps'],
  target_metrics = ARRAY['OpEx Efficiency', 'Cash Flow'],
  semantic_synonyms = ARRAY['dunning', 'collections', 'failed payment', 'escalate', 'overdue', 'DSO', 'cash flow'],
  cost_of_inaction = 'Reduce DSO by 15 days'
WHERE agent_id = 'fin_004';

UPDATE public.star_library SET
  target_roles = ARRAY['Legal Counsel', 'Deal Desk'],
  target_metrics = ARRAY['OpEx Efficiency', 'Legal Risk'],
  semantic_synonyms = ARRAY['contract', 'deviation', 'terms', 'MSA', 'liability', 'legal', 'compliance', 'risk'],
  cost_of_inaction = 'Flag contract deviations before signing'
WHERE agent_id = 'fin_003';

UPDATE public.star_library SET
  target_roles = ARRAY['C-Suite', 'COO'],
  target_metrics = ARRAY['OpEx Efficiency', 'Exec Visibility'],
  semantic_synonyms = ARRAY['board', 'briefing', 'daily', 'cashflow', 'pipeline', 'velocity', 'digest', 'executive', 'morning brief'],
  cost_of_inaction = 'Get a daily exec briefing automatically'
WHERE agent_id = 'exe_001';

UPDATE public.star_library SET
  target_roles = ARRAY['RevOps Leader'],
  target_metrics = ARRAY['OpEx Efficiency', 'Sales Efficiency'],
  semantic_synonyms = ARRAY['territory', 'balance', 'quota', 'TAM', 'zip code', 'hiring', 'headcount', 'capacity'],
  cost_of_inaction = 'Rebalance territories as markets shift'
WHERE agent_id = 'sls_021';

UPDATE public.star_library SET
  target_roles = ARRAY['Sales Enablement', 'Sales Manager'],
  target_metrics = ARRAY['OpEx Efficiency', 'Enablement Velocity'],
  semantic_synonyms = ARRAY['objection', 'roleplay', 'practice', 'sim', 'training', 'ramp', 'onboard', 'coaching'],
  cost_of_inaction = 'Cut rep ramp time by 40%'
WHERE agent_id = 'ast_011';

UPDATE public.star_library SET
  target_roles = ARRAY['Sales', 'AE'],
  target_metrics = ARRAY['Pipeline Velocity', 'Exec Visibility'],
  semantic_synonyms = ARRAY['daily', 'sales', 'brief', 'digest', 'intelligence', 'morning', 'news', 'summary'],
  cost_of_inaction = 'Start every day with actionable sales intel'
WHERE agent_id = 'sls_017';

-- Also seed a few more high-value agents with metadata for richer search

UPDATE public.star_library SET
  target_roles = ARRAY['AE', 'Sales Manager'],
  target_metrics = ARRAY['Sales Velocity', 'Win Rate'],
  semantic_synonyms = ARRAY['win', 'loss', 'pattern', 'analyze', 'close', 'lost', 'reason', 'trend'],
  cost_of_inaction = 'Turn losses into winning patterns'
WHERE agent_id = 'sls_016';

UPDATE public.star_library SET
  target_roles = ARRAY['CSM', 'CS Leader'],
  target_metrics = ARRAY['Drive NRR', 'Renewal Velocity'],
  semantic_synonyms = ARRAY['renewal', 'contract', 'prepare', 'renewal management', 'retain', 'save'],
  cost_of_inaction = 'Never miss a renewal deadline'
WHERE agent_id = 'cs_007';

UPDATE public.star_library SET
  target_roles = ARRAY['Product Manager', 'Head of Product'],
  target_metrics = ARRAY['R&D ROI', 'Customer Centricity'],
  semantic_synonyms = ARRAY['feature', 'request', 'centralize', 'prioritize', 'backlog', 'customer request', 'demand'],
  cost_of_inaction = 'Centralize feature requests across all channels'
WHERE agent_id = 'prd_003';
