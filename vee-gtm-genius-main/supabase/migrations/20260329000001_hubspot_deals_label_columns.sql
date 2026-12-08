-- Add human-readable label columns to hubspot_deals.
-- hubspot-sync already resolves pipeline/stage IDs → labels via the
-- HubSpot pipelines API and was writing these columns, but they didn't
-- exist, causing silent upsert failures and 42703 errors in hubspot-nl-query.

ALTER TABLE hubspot_deals
  ADD COLUMN IF NOT EXISTS pipeline_label    text,
  ADD COLUMN IF NOT EXISTS deal_stage_label  text;
