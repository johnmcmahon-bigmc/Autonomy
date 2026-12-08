-- 1. Add sync_source column to hubspot_sync_logs
ALTER TABLE public.hubspot_sync_logs
  ADD COLUMN IF NOT EXISTS sync_source text NOT NULL DEFAULT 'manual'
  CHECK (sync_source IN ('manual', 'automated_nightly'));

-- 2. Enable extensions for nightly cron
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- 3. Schedule nightly HubSpot sync at 02:00 UTC every day
-- The function trigger_hubspot_nightly_sync() is created in a DB function
-- that calls the edge function via net.http_post.
CREATE OR REPLACE FUNCTION public.trigger_hubspot_nightly_sync()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_integration_id uuid;
  v_url text := current_setting('app.settings.supabase_url', true);
  v_key text := current_setting('app.settings.service_role_key', true);
BEGIN
  -- Loop over all active hubspot integrations
  FOR v_integration_id IN
    SELECT id FROM integrations WHERE integration_type = 'hubspot'
  LOOP
    PERFORM net.http_post(
      url     := v_url || '/functions/v1/hubspot-sync',
      headers := jsonb_build_object(
        'Content-Type',  'application/json',
        'Authorization', 'Bearer ' || v_key
      ),
      body    := jsonb_build_object(
        'integration_id', v_integration_id::text,
        'sync_types',     '["contacts","deals","companies"]'::jsonb,
        'sync_source',    'automated_nightly'
      )
    );
  END LOOP;
END;
$$;

-- 4. Schedule: every day at 02:00 UTC
SELECT cron.schedule(
  'hubspot-nightly-sync',
  '0 2 * * *',
  'SELECT public.trigger_hubspot_nightly_sync()'
);
