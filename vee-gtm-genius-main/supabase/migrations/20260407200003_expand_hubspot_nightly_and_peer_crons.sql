-- Expand HubSpot nightly sync to include tickets, pipelines, notes, meetings and
-- optional custom objects. Also schedule nightly sync for every peer integration
-- (Linear, Productboard, Canny, ProdPad, Jira) on staggered schedules so they all
-- surface in the same Sync Activity timeline the next morning.

-- ── 1. Expand HubSpot nightly trigger ─────────────────────────────────────────
-- Reads connection_data.selected_custom_objects to decide whether to append
-- 'custom_objects' to the sync_types list for that integration.

CREATE OR REPLACE FUNCTION public.trigger_hubspot_nightly_sync()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row         record;
  v_url         text := 'https://yehjduqagfajkpawevta.supabase.co';
  v_key         text;
  v_sync_types  jsonb;
  v_custom_cnt  integer;
BEGIN
  SELECT value INTO v_key FROM public._app_secrets WHERE key = 'service_role_key';

  IF v_key IS NULL OR v_key = '' THEN
    RAISE WARNING 'trigger_hubspot_nightly_sync: service_role_key not set in _app_secrets';
    RETURN;
  END IF;

  FOR v_row IN
    SELECT id, connection_data FROM public.integrations WHERE integration_type = 'hubspot'
  LOOP
    v_custom_cnt := COALESCE(
      jsonb_array_length((v_row.connection_data -> 'selected_custom_objects')),
      0
    );

    v_sync_types := '["pipelines","contacts","companies","deals","tickets","notes","meetings"]'::jsonb;
    IF v_custom_cnt > 0 THEN
      v_sync_types := v_sync_types || '["custom_objects"]'::jsonb;
    END IF;

    PERFORM net.http_post(
      url     := v_url || '/functions/v1/hubspot-sync',
      headers := jsonb_build_object(
        'Content-Type',  'application/json',
        'Authorization', 'Bearer ' || v_key
      ),
      body    := jsonb_build_object(
        'integration_id', v_row.id::text,
        'sync_types',     v_sync_types,
        'sync_source',    'automated_nightly'
      )
    );
  END LOOP;
END;
$$;

-- ── 2. Peer nightly triggers ─────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.trigger_linear_nightly_sync()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_integration_id uuid;
  v_url text := 'https://yehjduqagfajkpawevta.supabase.co';
  v_key text;
BEGIN
  SELECT value INTO v_key FROM public._app_secrets WHERE key = 'service_role_key';
  IF v_key IS NULL OR v_key = '' THEN
    RAISE WARNING 'trigger_linear_nightly_sync: service_role_key not set';
    RETURN;
  END IF;

  FOR v_integration_id IN
    SELECT id FROM public.integrations WHERE integration_type = 'linear'
  LOOP
    PERFORM net.http_post(
      url     := v_url || '/functions/v1/linear-sync',
      headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || v_key),
      body    := jsonb_build_object('integration_id', v_integration_id::text, 'sync_source', 'automated_nightly')
    );
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.trigger_productboard_nightly_sync()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_integration_id uuid;
  v_url text := 'https://yehjduqagfajkpawevta.supabase.co';
  v_key text;
BEGIN
  SELECT value INTO v_key FROM public._app_secrets WHERE key = 'service_role_key';
  IF v_key IS NULL OR v_key = '' THEN
    RAISE WARNING 'trigger_productboard_nightly_sync: service_role_key not set';
    RETURN;
  END IF;

  FOR v_integration_id IN
    SELECT id FROM public.integrations WHERE integration_type = 'productboard'
  LOOP
    PERFORM net.http_post(
      url     := v_url || '/functions/v1/productboard-sync',
      headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || v_key),
      body    := jsonb_build_object('integration_id', v_integration_id::text, 'sync_source', 'automated_nightly')
    );
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.trigger_canny_nightly_sync()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_integration_id uuid;
  v_url text := 'https://yehjduqagfajkpawevta.supabase.co';
  v_key text;
BEGIN
  SELECT value INTO v_key FROM public._app_secrets WHERE key = 'service_role_key';
  IF v_key IS NULL OR v_key = '' THEN
    RAISE WARNING 'trigger_canny_nightly_sync: service_role_key not set';
    RETURN;
  END IF;

  FOR v_integration_id IN
    SELECT id FROM public.integrations WHERE integration_type = 'canny'
  LOOP
    PERFORM net.http_post(
      url     := v_url || '/functions/v1/canny-sync',
      headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || v_key),
      body    := jsonb_build_object('integration_id', v_integration_id::text, 'sync_source', 'automated_nightly')
    );
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.trigger_prodpad_nightly_sync()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_integration_id uuid;
  v_url text := 'https://yehjduqagfajkpawevta.supabase.co';
  v_key text;
BEGIN
  SELECT value INTO v_key FROM public._app_secrets WHERE key = 'service_role_key';
  IF v_key IS NULL OR v_key = '' THEN
    RAISE WARNING 'trigger_prodpad_nightly_sync: service_role_key not set';
    RETURN;
  END IF;

  FOR v_integration_id IN
    SELECT id FROM public.integrations WHERE integration_type = 'prodpad'
  LOOP
    PERFORM net.http_post(
      url     := v_url || '/functions/v1/prodpad-sync',
      headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || v_key),
      body    := jsonb_build_object('integration_id', v_integration_id::text, 'sync_source', 'automated_nightly')
    );
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.trigger_jira_nightly_sync()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_integration_id uuid;
  v_url text := 'https://yehjduqagfajkpawevta.supabase.co';
  v_key text;
BEGIN
  SELECT value INTO v_key FROM public._app_secrets WHERE key = 'service_role_key';
  IF v_key IS NULL OR v_key = '' THEN
    RAISE WARNING 'trigger_jira_nightly_sync: service_role_key not set';
    RETURN;
  END IF;

  FOR v_integration_id IN
    SELECT id FROM public.integrations WHERE integration_type = 'jira'
  LOOP
    PERFORM net.http_post(
      url     := v_url || '/functions/v1/jira-sync',
      headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || v_key),
      body    := jsonb_build_object(
        'integration_id', v_integration_id::text,
        'operation',      'sync_all',
        'sync_source',    'automated_nightly'
      )
    );
  END LOOP;
END;
$$;

-- ── 3. Schedule staggered nightly runs ───────────────────────────────────────
-- HubSpot already scheduled at 02:00 UTC via 20260330000005. Peers stagger to
-- avoid all hitting the API gateway simultaneously.

DO $$
BEGIN
  -- linear 02:15
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'linear-nightly-sync') THEN
    PERFORM cron.schedule('linear-nightly-sync', '15 2 * * *', 'SELECT public.trigger_linear_nightly_sync()');
  END IF;

  -- productboard 02:30
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'productboard-nightly-sync') THEN
    PERFORM cron.schedule('productboard-nightly-sync', '30 2 * * *', 'SELECT public.trigger_productboard_nightly_sync()');
  END IF;

  -- canny 02:45
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'canny-nightly-sync') THEN
    PERFORM cron.schedule('canny-nightly-sync', '45 2 * * *', 'SELECT public.trigger_canny_nightly_sync()');
  END IF;

  -- prodpad 03:00
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'prodpad-nightly-sync') THEN
    PERFORM cron.schedule('prodpad-nightly-sync', '0 3 * * *', 'SELECT public.trigger_prodpad_nightly_sync()');
  END IF;

  -- jira 03:15
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'jira-nightly-sync') THEN
    PERFORM cron.schedule('jira-nightly-sync', '15 3 * * *', 'SELECT public.trigger_jira_nightly_sync()');
  END IF;
END $$;
