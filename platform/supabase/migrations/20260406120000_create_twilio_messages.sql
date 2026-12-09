-- Twilio message audit trail for inbound + outbound SMS/WhatsApp messages
CREATE TABLE IF NOT EXISTS twilio_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES organizations(id),
  integration_id uuid REFERENCES integrations(id),
  message_sid text NOT NULL,
  from_number text NOT NULL,
  to_number text NOT NULL,
  channel text NOT NULL CHECK (channel IN ('sms', 'whatsapp')),
  direction text NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  body text,
  media_urls text[] DEFAULT '{}',
  status text DEFAULT 'received',
  error_code text,
  triggered_star_id uuid REFERENCES star_definitions(id),
  metadata jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_twilio_messages_integration ON twilio_messages(integration_id);
CREATE INDEX IF NOT EXISTS idx_twilio_messages_sid ON twilio_messages(message_sid);
CREATE INDEX IF NOT EXISTS idx_twilio_messages_created ON twilio_messages(created_at DESC);

ALTER TABLE twilio_messages ENABLE ROW LEVEL SECURITY;
