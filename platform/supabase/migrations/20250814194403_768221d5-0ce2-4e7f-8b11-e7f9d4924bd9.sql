-- Set up nightly cron job for release detection
-- First enable required extensions
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Schedule release detection to run every night at 2 AM UTC
SELECT cron.schedule(
  'nightly-release-detection',
  '0 2 * * *', -- 2 AM UTC every day
  $$
  SELECT
    net.http_post(
      url := 'https://yehjduqagfajkpawevta.supabase.co/functions/v1/release-detector',
      headers := '{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InllaGpkdXFhZ2ZhamtwYXdldnRhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTI3ODE2MTEsImV4cCI6MjA2ODM1NzYxMX0.ItK14zhD1RhYz4LUWf3Igr7bCwgy6pY0eCyybIv4yvQ"}'::jsonb,
      body := '{"trigger": "nightly_cron"}'::jsonb
    ) as request_id;
  $$
);

-- Function to manually trigger release detection (for testing)
CREATE OR REPLACE FUNCTION public.trigger_release_detection()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT
    net.http_post(
      url := 'https://yehjduqagfajkpawevta.supabase.co/functions/v1/release-detector',
      headers := '{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InllaGpkdXFhZ2ZhamtwYXdldnRhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTI3ODE2MTEsImV4cCI6MjA2ODM1NzYxMX0.ItK14zhD1RhYz4LUWf3Igr7bCwgy6pY0eCyybIv4yvQ"}'::jsonb,
      body := '{"trigger": "manual"}'::jsonb
    );
$$;