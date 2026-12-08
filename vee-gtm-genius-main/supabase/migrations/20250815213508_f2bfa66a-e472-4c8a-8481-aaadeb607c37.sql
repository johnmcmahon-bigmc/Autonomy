-- Enable pg_cron extension for scheduled jobs
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Create a scheduled job to run release detection every night at 2 AM UTC
SELECT cron.schedule(
  'nightly-release-detection',
  '0 2 * * *',
  $$
  SELECT
    net.http_post(
      url := 'https://yehjduqagfajkpawevta.supabase.co/functions/v1/release-detector',
      headers := '{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InllaGpkdXFhZ2ZhamtwYXdldnRhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTI3ODE2MTEsImV4cCI6MjA2ODM1NzYxMX0.ItK14zhD1RhYz4LUWf3Igr7bCwgy6pY0eCyybIv4yvQ"}'::jsonb,
      body := '{"trigger": "scheduled"}'::jsonb
    );
  $$
);