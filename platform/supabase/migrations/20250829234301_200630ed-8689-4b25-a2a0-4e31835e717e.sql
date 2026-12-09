-- Set up nightly cron job for competitor monitoring
-- This requires pg_cron extension to be enabled

-- Schedule competitor monitoring to run nightly at 2 AM UTC
SELECT cron.schedule(
  'competitor-nightly-monitoring',
  '0 2 * * *', -- Every day at 2 AM UTC
  $$
  SELECT
    net.http_post(
        url := 'https://yehjduqagfajkpawevta.supabase.co/functions/v1/competitor-monitoring',
        headers := '{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InllaGpkdXFhZ2ZhamtwYXdldnRhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTI3ODE2MTEsImV4cCI6MjA2ODM1NzYxMX0.ItK14zhD1RhYz4LUWf3Igr7bCwgy6pY0eCyybIv4yvQ"}'::jsonb,
        body := jsonb_build_object(
          'organizationId', org.id,
          'productId', (
            SELECT p.id FROM products p 
            JOIN portfolios pf ON pf.id = p.portfolio_id 
            JOIN teams t ON t.id = pf.team_id 
            WHERE t.organization_id = org.id 
            ORDER BY p.created_at DESC 
            LIMIT 1
          )
        )
    ) as request_id
  FROM organizations org
  WHERE EXISTS (
    SELECT 1 FROM comp_competitors cc 
    WHERE cc.organization_id = org.id
  );
  $$
);