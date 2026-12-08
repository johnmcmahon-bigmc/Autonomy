-- Enable pg_cron extension if not already enabled
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Schedule the nightly article caching to run at 2 AM UTC every day
SELECT cron.schedule(
  'cache-articles-nightly',
  '0 2 * * *', -- Run at 2 AM UTC daily
  $$
  SELECT
    net.http_post(
        url:='https://yehjduqagfajkpawevta.supabase.co/functions/v1/cache-articles-nightly',
        headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InllaGpkdXFhZ2ZhamtwYXdldnRhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1Mjc4MTYxMSwiZXhwIjoyMDY4MzU3NjExfQ.qmHn_sLEV5hBFKzKHtpZI_qxNc1rjwvZcEbwS5v2XYs"}'::jsonb,
        body:='{}'::jsonb
    ) as request_id;
  $$
);