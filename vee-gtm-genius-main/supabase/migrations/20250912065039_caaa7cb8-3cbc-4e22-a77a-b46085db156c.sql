-- Fix the migration with correct table relationships
-- First extend HubSpot tables with UTM fields
ALTER TABLE hubspot_deals ADD COLUMN IF NOT EXISTS utm_source text;
ALTER TABLE hubspot_deals ADD COLUMN IF NOT EXISTS utm_medium text;
ALTER TABLE hubspot_deals ADD COLUMN IF NOT EXISTS utm_campaign text;
ALTER TABLE hubspot_deals ADD COLUMN IF NOT EXISTS utm_term text;
ALTER TABLE hubspot_deals ADD COLUMN IF NOT EXISTS utm_content text;
ALTER TABLE hubspot_deals ADD COLUMN IF NOT EXISTS first_page_seen text;
ALTER TABLE hubspot_deals ADD COLUMN IF NOT EXISTS original_referrer text;

ALTER TABLE hubspot_contacts ADD COLUMN IF NOT EXISTS utm_source text;
ALTER TABLE hubspot_contacts ADD COLUMN IF NOT EXISTS utm_medium text;
ALTER TABLE hubspot_contacts ADD COLUMN IF NOT EXISTS utm_campaign text;
ALTER TABLE hubspot_contacts ADD COLUMN IF NOT EXISTS utm_term text;
ALTER TABLE hubspot_contacts ADD COLUMN IF NOT EXISTS utm_content text;
ALTER TABLE hubspot_contacts ADD COLUMN IF NOT EXISTS first_page_seen text;
ALTER TABLE hubspot_contacts ADD COLUMN IF NOT EXISTS original_referrer text;

-- Create attribution mapping table
CREATE TABLE IF NOT EXISTS hubspot_deal_attributions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  deal_id uuid REFERENCES hubspot_deals(id) ON DELETE CASCADE,
  tactic_id uuid REFERENCES launch_tactics(id) ON DELETE CASCADE,
  attribution_confidence numeric DEFAULT 0.0 CHECK (attribution_confidence >= 0.0 AND attribution_confidence <= 1.0),
  attribution_reason text,
  utm_match_data jsonb DEFAULT '{}',
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Enable RLS on the new table
ALTER TABLE hubspot_deal_attributions ENABLE ROW LEVEL SECURITY;

-- Create simpler RLS policies that work with existing structure
CREATE POLICY "Users can view deal attributions for their deals"
ON hubspot_deal_attributions FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM hubspot_deals hd
    JOIN integrations i ON i.id = hd.integration_id
    WHERE hd.id = hubspot_deal_attributions.deal_id
    AND i.product_id IN (
      SELECT pr.id FROM products pr
      JOIN portfolios p ON p.id = pr.portfolio_id
      JOIN team_members tm ON tm.team_id = p.team_id
      WHERE tm.user_id = get_current_clerk_user_id()
    )
  )
);

CREATE POLICY "Users can manage deal attributions for their deals"
ON hubspot_deal_attributions FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM hubspot_deals hd
    JOIN integrations i ON i.id = hd.integration_id
    WHERE hd.id = hubspot_deal_attributions.deal_id
    AND i.product_id IN (
      SELECT pr.id FROM products pr
      JOIN portfolios p ON p.id = pr.portfolio_id
      JOIN team_members tm ON tm.team_id = p.team_id
      WHERE tm.user_id = get_current_clerk_user_id()
    )
  )
);

-- Create performance indexes
CREATE INDEX IF NOT EXISTS idx_hubspot_deals_utm_campaign ON hubspot_deals(utm_campaign) WHERE utm_campaign IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_hubspot_contacts_utm_campaign ON hubspot_contacts(utm_campaign) WHERE utm_campaign IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_deal_attributions_tactic ON hubspot_deal_attributions(tactic_id);
CREATE INDEX IF NOT EXISTS idx_deal_attributions_deal ON hubspot_deal_attributions(deal_id);