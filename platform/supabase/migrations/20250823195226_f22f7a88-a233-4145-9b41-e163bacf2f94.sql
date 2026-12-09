-- Schedule the launch task reminders to run daily at 9:00 AM UTC
select
  cron.schedule(
    'launch-task-reminders',
    '0 9 * * *', -- Daily at 9:00 AM UTC
    $$
    select
      net.http_post(
          url:='https://yehjduqagfajkpawevta.supabase.co/functions/v1/launch-task-reminders',
          headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InllaGpkdXFhZ2ZhamtwYXdldnRhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTI3ODE2MTEsImV4cCI6MjA2ODM1NzYxMX0.ItK14zhD1RhYz4LUWf3Igr7bCwgy6pY0eCyybIv4yvQ"}'::jsonb,
          body:='{"trigger": "daily_cron"}'::jsonb
      ) as request_id;
    $$
  );