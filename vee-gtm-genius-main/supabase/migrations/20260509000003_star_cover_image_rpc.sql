-- ─────────────────────────────────────────────────────────────────────────
-- Extend `update_star_definition` to accept p_cover_image_url so the canvas
-- can persist per-agent cover images (Phase 2 of My Agents redesign).
--
-- Adding a parameter changes the function signature, so we DROP the existing
-- 14-arg overload and CREATE the canonical 15-arg version. Same overload-
-- collision lesson from 20260429000001_fix_update_star_definition_overload.
-- ─────────────────────────────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.update_star_definition(
  text, uuid, text, text, boolean,
  public.star_direction, public.star_trigger_type,
  jsonb, jsonb, jsonb, public.star_autonomy_level, text[],
  jsonb, boolean
);

CREATE FUNCTION public.update_star_definition(
  p_user_id           text,
  p_id                uuid,
  p_name              text                       DEFAULT NULL,
  p_description       text                       DEFAULT NULL,
  p_enabled           boolean                    DEFAULT NULL,
  p_direction         public.star_direction      DEFAULT NULL,
  p_trigger_type      public.star_trigger_type   DEFAULT NULL,
  p_trigger_config    jsonb                      DEFAULT NULL,
  p_context_scope     jsonb                      DEFAULT NULL,
  p_action_chain      jsonb                      DEFAULT NULL,
  p_autonomy_level    public.star_autonomy_level DEFAULT NULL,
  p_delivery_channels text[]                     DEFAULT NULL,
  p_canvas_data       jsonb                      DEFAULT NULL,
  p_brand_voice_uk    boolean                    DEFAULT NULL,
  p_cover_image_url   text                       DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_org_id        uuid;
  v_validation    jsonb;
BEGIN
  SELECT organization_id INTO v_org_id
  FROM public.star_definitions
  WHERE id = p_id;

  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'STAR not found';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE t.organization_id = v_org_id
      AND tm.user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  IF p_canvas_data IS NOT NULL THEN
    v_validation := public.validate_star_canvas(p_user_id, v_org_id, p_canvas_data);
    IF NOT (v_validation->>'ok')::boolean THEN
      RAISE EXCEPTION 'NODE_TIER_DENIED: %', v_validation::text
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  UPDATE public.star_definitions
  SET
    name              = COALESCE(p_name,              name),
    description       = CASE WHEN p_description IS NOT NULL THEN p_description ELSE description END,
    enabled           = COALESCE(p_enabled,           enabled),
    direction         = COALESCE(p_direction,         direction),
    trigger_type      = COALESCE(p_trigger_type,      trigger_type),
    trigger_config    = COALESCE(p_trigger_config,    trigger_config),
    context_scope     = COALESCE(p_context_scope,     context_scope),
    action_chain      = COALESCE(p_action_chain,      action_chain),
    autonomy_level    = COALESCE(p_autonomy_level,    autonomy_level),
    delivery_channels = COALESCE(p_delivery_channels, delivery_channels),
    canvas_data       = COALESCE(p_canvas_data,       canvas_data),
    brand_voice_uk    = COALESCE(p_brand_voice_uk,    brand_voice_uk),
    -- cover_image_url uses CASE so callers can clear it by passing '' (empty
    -- string) — COALESCE would treat empty string as a valid set-value too,
    -- but explicit handling makes the contract obvious for future readers.
    cover_image_url   = CASE WHEN p_cover_image_url IS NOT NULL THEN NULLIF(p_cover_image_url, '') ELSE cover_image_url END,
    updated_at        = now()
  WHERE id = p_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_star_definition(
  text, uuid, text, text, boolean,
  public.star_direction, public.star_trigger_type,
  jsonb, jsonb, jsonb, public.star_autonomy_level, text[],
  jsonb, boolean, text
) TO anon, authenticated, service_role;
