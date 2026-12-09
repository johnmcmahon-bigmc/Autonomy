-- Migration: SECURITY DEFINER RPC to resolve SINGLE_SELECT option IDs to
-- human labels on existing lightfield_opportunities rows using the
-- definitions cached in lightfield_field_definitions.
--
-- Companion to 20260522000006 (which backfills typed columns from raw)
-- but specifically for the situation where the typed column already has
-- the right *value* but it's an opt_<uuid> instead of the human label.
--
-- The lightfield-sync mapper resolves these automatically for NEW rows
-- via the in-memory map built by loadOptionLabels(). This RPC patches
-- EXISTING rows after the field_definitions table has been populated by
-- a sync — useful when the previous sync used a buggy mapper or when an
-- ad-hoc UPDATE wrote raw option IDs to the column.
--
-- Returns the number of rows actually updated (cells changed) per field.

DROP FUNCTION IF EXISTS public.resolve_lightfield_option_labels(text, uuid);

CREATE OR REPLACE FUNCTION public.resolve_lightfield_option_labels(
  p_user_id        text,
  p_integration_id uuid
)
RETURNS TABLE(
  object_type   text,
  field_key     text,
  rows_resolved bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_stage_map            jsonb;
  v_forecast_map         jsonb;
  v_health_map           jsonb;
  v_lifecycle_map        jsonb;
  v_count                bigint;
BEGIN
  -- Authorise via team membership on the integration's product
  IF NOT EXISTS (
    SELECT 1
    FROM public.integrations i
    JOIN public.products p     ON p.id = i.product_id
    JOIN public.portfolios pf  ON pf.id = p.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE i.id = p_integration_id
      AND tm.user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'Not authorised to resolve labels for this integration';
  END IF;

  -- ── Opportunities · $stage ────────────────────────────────────────────
  SELECT raw->'options' INTO v_stage_map
  FROM public.lightfield_field_definitions
  WHERE integration_id = p_integration_id
    AND object_type    = '$opportunity'
    AND field_key      = '$stage';

  IF v_stage_map IS NOT NULL THEN
    UPDATE public.lightfield_opportunities
    SET stage = v_stage_map->>stage
    WHERE integration_id = p_integration_id
      AND stage IS NOT NULL
      AND stage LIKE 'opt_%'
      AND v_stage_map ? stage;
    GET DIAGNOSTICS v_count = ROW_COUNT;
    object_type := '$opportunity'; field_key := '$stage'; rows_resolved := v_count; RETURN NEXT;
  END IF;

  -- ── Opportunities · $forecastCategory ─────────────────────────────────
  SELECT raw->'options' INTO v_forecast_map
  FROM public.lightfield_field_definitions
  WHERE integration_id = p_integration_id
    AND object_type    = '$opportunity'
    AND field_key      = '$forecastCategory';

  IF v_forecast_map IS NOT NULL THEN
    UPDATE public.lightfield_opportunities
    SET forecast_category = v_forecast_map->>forecast_category
    WHERE integration_id = p_integration_id
      AND forecast_category IS NOT NULL
      AND forecast_category LIKE 'opt_%'
      AND v_forecast_map ? forecast_category;
    GET DIAGNOSTICS v_count = ROW_COUNT;
    object_type := '$opportunity'; field_key := '$forecastCategory'; rows_resolved := v_count; RETURN NEXT;
  END IF;

  -- ── Accounts · $health ────────────────────────────────────────────────
  SELECT raw->'options' INTO v_health_map
  FROM public.lightfield_field_definitions
  WHERE integration_id = p_integration_id
    AND object_type    = '$account'
    AND field_key      = '$health';

  IF v_health_map IS NOT NULL THEN
    UPDATE public.lightfield_accounts
    SET health = v_health_map->>health
    WHERE integration_id = p_integration_id
      AND health IS NOT NULL
      AND health LIKE 'opt_%'
      AND v_health_map ? health;
    GET DIAGNOSTICS v_count = ROW_COUNT;
    object_type := '$account'; field_key := '$health'; rows_resolved := v_count; RETURN NEXT;
  END IF;

  -- ── Accounts · $lifecycleStage ────────────────────────────────────────
  SELECT raw->'options' INTO v_lifecycle_map
  FROM public.lightfield_field_definitions
  WHERE integration_id = p_integration_id
    AND object_type    = '$account'
    AND field_key      = '$lifecycleStage';

  IF v_lifecycle_map IS NOT NULL THEN
    UPDATE public.lightfield_accounts
    SET lifecycle_stage = v_lifecycle_map->>lifecycle_stage
    WHERE integration_id = p_integration_id
      AND lifecycle_stage IS NOT NULL
      AND lifecycle_stage LIKE 'opt_%'
      AND v_lifecycle_map ? lifecycle_stage;
    GET DIAGNOSTICS v_count = ROW_COUNT;
    object_type := '$account'; field_key := '$lifecycleStage'; rows_resolved := v_count; RETURN NEXT;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_lightfield_option_labels(text, uuid)
  TO authenticated, anon;
