-- Apollo integration — per-workspace (per-product) rate limits.
--
-- Subject = integration.product_id (passed by the four operation edge
-- functions). The scope label is 'workspace' because Apollo's billing &
-- credit pool is workspace-level even though we key buckets by product.
--
-- Capacities sized for the operation's blast radius:
--   apollo.enrichment      — single-record lookup, cheap → high cap.
--   apollo.search          — multi-record discovery, more expensive → mid cap.
--   apollo.sequence_add    — enrols real prospects in real outbound → low cap.
--                            Cost is per-contact (see apollo-sequence-add),
--                            so capacity 200 with refill 60/min covers a
--                            burst of 2 full 100-contact batches.
--   apollo.contact_update  — single-record write, idempotent → mid cap.

INSERT INTO public.rate_limit_policies (key, description, scope, capacity, refill_per_minute)
VALUES
  ('apollo.enrichment',     'Apollo people/match calls (per workspace)',          'workspace', 120, 60),
  ('apollo.search',         'Apollo mixed_people/search calls (per workspace)',   'workspace',  60, 30),
  ('apollo.sequence_add',   'Apollo emailer_campaigns add_contact_ids (cost = N)', 'workspace', 200, 60),
  ('apollo.contact_update', 'Apollo contact PUT operations (per workspace)',      'workspace', 120, 60)
ON CONFLICT (key) DO NOTHING;
