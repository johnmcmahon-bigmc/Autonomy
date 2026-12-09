-- Twilio Phase 3: Multi-number management and agent subscriptions

-- Phone number registry (replaces single from_number in connection_data)
CREATE TABLE IF NOT EXISTS twilio_phone_numbers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
  phone_number text NOT NULL,
  friendly_name text,
  capabilities text[] DEFAULT '{sms}' CHECK (capabilities <@ ARRAY['sms','whatsapp','voice']),
  purpose text,
  is_default boolean DEFAULT false,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(integration_id, phone_number)
);

CREATE INDEX IF NOT EXISTS idx_twilio_phone_numbers_number ON twilio_phone_numbers(phone_number);
CREATE INDEX IF NOT EXISTS idx_twilio_phone_numbers_integration ON twilio_phone_numbers(integration_id);

ALTER TABLE twilio_phone_numbers ENABLE ROW LEVEL SECURITY;

-- Agent subscriptions: link phone numbers to specific STAR definitions
CREATE TABLE IF NOT EXISTS twilio_number_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_number_id uuid NOT NULL REFERENCES twilio_phone_numbers(id) ON DELETE CASCADE,
  star_id uuid NOT NULL REFERENCES star_definitions(id) ON DELETE CASCADE,
  channel_filter text DEFAULT '*' CHECK (channel_filter IN ('*', 'sms', 'whatsapp')),
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  UNIQUE(phone_number_id, star_id)
);

CREATE INDEX IF NOT EXISTS idx_twilio_subs_phone ON twilio_number_subscriptions(phone_number_id);

ALTER TABLE twilio_number_subscriptions ENABLE ROW LEVEL SECURITY;

-- Migrate existing from_number into the new table
INSERT INTO twilio_phone_numbers (integration_id, phone_number, friendly_name, is_default, capabilities)
SELECT id, connection_data->>'from_number', 'Primary Number', true, ARRAY['sms','whatsapp']
FROM integrations
WHERE integration_type = 'twilio'
  AND connection_data->>'from_number' IS NOT NULL
  AND connection_data->>'from_number' != ''
ON CONFLICT (integration_id, phone_number) DO NOTHING;
