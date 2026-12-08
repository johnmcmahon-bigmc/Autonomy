-- Migration: Add semantic-search metadata to the six Lightfield-native agents.
--
-- Mirrors the pattern from 20260403200000_add_semantic_search_columns.sql.
-- This improves discoverability in the Agent Store / Discover search and
-- lets the recommendation engine surface these agents for the right
-- personas, metrics and intent phrases.

UPDATE public.star_library
SET
  target_roles      = ARRAY['Product Marketing', 'Sales Enablement', 'Competitive Intel'],
  target_metrics    = ARRAY['Win Rate', 'Objection Handling', 'Battlecard Freshness'],
  semantic_synonyms = ARRAY['objection', 'pushback', 'concern', 'rebuttal', 'battlecard', 'transcript', 'call recording', 'meeting', 'pmm', 'enablement'],
  cost_of_inaction  = 'Battlecards rot in weeks; reps walk into calls unarmed and lose 1 in 3 winnable deals'
WHERE agent_id = 'lfd_001';

UPDATE public.star_library
SET
  target_roles      = ARRAY['AE', 'Sales Manager', 'RevOps', 'CRO'],
  target_metrics    = ARRAY['Forecast Accuracy', 'Pipeline Slippage', 'Sales Velocity'],
  semantic_synonyms = ARRAY['slippage', 'forecast risk', 'deal risk', 'stalled', 'pushed', 'forecast accuracy', 'pipeline health', 'transcript sentiment', 'sentiment drift', 'lifecycle delta'],
  cost_of_inaction  = 'Find deals slipping 14 days before the forecast call — recover 15-20% of at-risk pipeline'
WHERE agent_id = 'lfd_002';

UPDATE public.star_library
SET
  target_roles      = ARRAY['Account Manager', 'Customer Success', 'AE'],
  target_metrics    = ARRAY['Net Revenue Retention', 'Expansion ARR', 'Land-Expand Velocity'],
  semantic_synonyms = ARRAY['expansion', 'upsell', 'cross-sell', 'land and expand', 'buying intent', 'sentiment positive', 'champion', 'expansion brief', 'install base'],
  cost_of_inaction  = 'Net new ARR you''re leaving on the table because no one read the transcript on Tuesday'
WHERE agent_id = 'lfd_003';

UPDATE public.star_library
SET
  target_roles      = ARRAY['CEO', 'CRO', 'VP Sales', 'Executive'],
  target_metrics    = ARRAY['Forecast Confidence', 'Executive Readiness', 'Deal Velocity'],
  semantic_synonyms = ARRAY['exec brief', 'executive summary', 'leadership update', 'weekly briefing', 'qbr prep', 'all hands', 'enterprise deals', 'monday morning'],
  cost_of_inaction  = '90 minutes of exec prep every Monday, plus the gaps a human briefing always has'
WHERE agent_id = 'lfd_004';

UPDATE public.star_library
SET
  target_roles      = ARRAY['AE', 'Sales Manager', 'Sales Enablement'],
  target_metrics    = ARRAY['Win Rate', 'Stakeholder Coverage', 'Buying Committee Depth'],
  semantic_synonyms = ARRAY['persona drift', 'buying committee', 'stakeholder', 'champion change', 'procurement', 'new contact', 'role change', 'committee shift'],
  cost_of_inaction  = 'Lose deals to "we''re now talking to a different team" — catch the shift before the next call'
WHERE agent_id = 'lfd_005';

UPDATE public.star_library
SET
  target_roles      = ARRAY['AE', 'Product Marketing', 'Sales Enablement', 'Competitive Intel'],
  target_metrics    = ARRAY['Competitive Win Rate', 'Time-to-Rebuttal', 'Battlecard Usage'],
  semantic_synonyms = ARRAY['competitor', 'competitive', 'rival', 'salesforce', 'gong', 'mention', 'rebuttal', 'battlecard', 'threat', 'displacement', 'gartner'],
  cost_of_inaction  = 'Reps find out their competitor was named after the call. By then the deal''s already framed'
WHERE agent_id = 'lfd_006';
