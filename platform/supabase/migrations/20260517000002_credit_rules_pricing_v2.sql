-- ─────────────────────────────────────────────────────────────────────────
-- credit_rules — pricing v2 (PRD §28)
--
-- Re-prices premium data, premium delivery, and generative assets. Adds
-- two new rules (delivery_email, gen_powerpoint) that didn't exist in the
-- initial seed.
--
-- Apollo / Clay / ZoomInfo are billed per record at 50 credits regardless
-- of direction — both reads (dataSourceNode) and writes (systemUpdateNode)
-- hit a paid third-party API, so the runtime treats them identically.
--
-- Cognitive engine tiers (2 / 10 / 40) and HeyGen / Synthesia (200/min)
-- are unchanged.
-- ─────────────────────────────────────────────────────────────────────────

INSERT INTO public.credit_rules
  (rule_id, category, provider, model, tier, unit_type, unit_credit_cost, display_label)
VALUES
  -- Premium data — bumped 10 → 50 / record (read or write)
  ('data_clay',                'premium_data',     'clay',      NULL,       NULL, 'per_record',  50,  '50 credits / contact'),
  ('data_apollo',              'premium_data',     'apollo',    NULL,       NULL, 'per_record',  50,  '50 credits / contact'),
  ('data_zoominfo',            'premium_data',     'zoominfo',  NULL,       NULL, 'per_record',  50,  '50 credits / contact'),
  -- Premium delivery — re-priced; email becomes a paid delivery channel
  ('delivery_twilio_sms',      'premium_delivery', 'twilio',    'sms',      NULL, 'per_message', 30,  '30 credits / message'),
  ('delivery_twilio_whatsapp', 'premium_delivery', 'twilio',    'whatsapp', NULL, 'per_message', 25,  '25 credits / message'),
  ('delivery_email',           'premium_delivery', 'email',     NULL,       NULL, 'per_message', 5,   '5 credits / message'),
  -- Generative assets — re-priced; PowerPoint added at 100 / deck
  ('gen_elevenlabs',           'generative_assets','elevenlabs',NULL,       NULL, 'per_30s',     75,  '75 credits / 30 seconds'),
  ('gen_gamma',                'generative_assets','gamma',     NULL,       NULL, 'per_deck',    150, '150 credits / deck'),
  ('gen_powerpoint',           'generative_assets','powerpoint',NULL,       NULL, 'per_deck',    100, '100 credits / deck')
ON CONFLICT (rule_id) DO UPDATE SET
  category         = EXCLUDED.category,
  provider         = EXCLUDED.provider,
  model            = EXCLUDED.model,
  tier             = EXCLUDED.tier,
  unit_type        = EXCLUDED.unit_type,
  unit_credit_cost = EXCLUDED.unit_credit_cost,
  display_label    = EXCLUDED.display_label,
  updated_at       = now();
