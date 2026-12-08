-- Extend HubSpot deals and contacts to capture UTM parameters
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

-- Create attribution mapping table to track deal -> tactic relationships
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

-- Add RLS policies for the new attribution table
ALTER TABLE hubspot_deal_attributions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view deal attributions for their organization"
ON hubspot_deal_attributions FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM hubspot_deals hd
    JOIN integrations i ON i.id = hd.integration_id
    JOIN teams t ON t.organization_id = i.organization_id
    JOIN team_members tm ON tm.team_id = t.id
    WHERE hd.id = hubspot_deal_attributions.deal_id
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can manage deal attributions for their organization"
ON hubspot_deal_attributions FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM hubspot_deals hd
    JOIN integrations i ON i.id = hd.integration_id
    JOIN teams t ON t.organization_id = i.organization_id
    JOIN team_members tm ON tm.team_id = t.id
    WHERE hd.id = hubspot_deal_attributions.deal_id
    AND tm.user_id = get_current_clerk_user_id()
  )
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_hubspot_deals_utm_campaign ON hubspot_deals(utm_campaign) WHERE utm_campaign IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_hubspot_contacts_utm_campaign ON hubspot_contacts(utm_campaign) WHERE utm_campaign IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_deal_attributions_tactic ON hubspot_deal_attributions(tactic_id);
CREATE INDEX IF NOT EXISTS idx_deal_attributions_deal ON hubspot_deal_attributions(deal_id);