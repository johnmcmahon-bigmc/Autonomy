-- Fix trigger_hubspot_nightly_sync: the previous implementation used
-- current_setting('app.settings.supabase_url') and
-- current_setting('app.settings.service_role_key') which were never
-- configured via ALTER DATABASE, so both returned NULL and every
-- net.http_post call failed silently.
--
-- New approach:
--   1. Supabase URL is hardcoded (it is not a secret — same value as in client.ts)
--   2. Service role key is stored in _app_secrets table (service_role-only RLS)
--
-- IMPORTANT: After this migration deploys, run the following ONCE in the
-- Supabase Dashboard → SQL Editor to activate the nightly sync:
--
--   INSERT INTO public._app_secrets (key, value)
--   VALUES ('service_role_key', 'eyJ...<your service role key>...')
--   ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
--
-- Your service role key is in: Supabase Dashboard → Settings → API → service_role

-- 1. Secrets table (service_role access only — never readable by authenticated/anon)
CREATE TABLE IF NOT EXISTS public._app_secrets (
  key   text PRIMARY KEY,
  value text NOT NULL
);

ALTER TABLE public._app_secrets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "_app_secrets service_role only" ON public._app_secrets;
CREATE POLICY "_app_secrets service_role only"
  ON public._app_secrets
  FOR ALL
  USING (auth.role() = 'service_role');

-- 2. Updated nightly sync trigger
CREATE OR REPLACE FUNCTION public.trigger_hubspot_nightly_sync()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_integration_id uuid;
  v_url  text := 'https://yehjduqagfajkpawevta.supabase.co';
  v_key  text;
BEGIN
  SELECT value INTO v_key FROM public._app_secrets WHERE key = 'service_role_key';

  IF v_key IS NULL OR v_key = '' THEN
    RAISE WARNING 'trigger_hubspot_nightly_sync: service_role_key not set in _app_secrets. Run: INSERT INTO public._app_secrets VALUES (''service_role_key'', ''eyJ...'')';
    RETURN;
  END IF;

  FOR v_integration_id IN
    SELECT id FROM public.integrations WHERE integration_type = 'hubspot'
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
