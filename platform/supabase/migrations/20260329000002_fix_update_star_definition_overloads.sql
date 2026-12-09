-- Fix: multiple overloaded versions of update_star_definition causing Postgres
-- "could not choose the best candidate function" error.
--
-- Root cause: CREATE OR REPLACE with different parameter types (boolean vs jsonb
-- for p_brand_voice_uk, and adding p_canvas_data) creates NEW overloads rather
-- than replacing the existing function.  Postgres now has 3 signatures and
-- cannot resolve which to call.
--
-- Fix: drop all overloads explicitly, then create the single canonical version.

-- Drop all known overloads
DROP FUNCTION IF EXISTS public.update_star_definition(
  text, uuid, text, text, boolean,
  public.star_direction, public.star_trigger_type,
  jsonb, jsonb, jsonb, public.star_autonomy_level, text[]
);

DROP FUNCTION IF EXISTS public.update_star_definition(
  text, uuid, text, text, boolean,
  public.star_direction, public.star_trigger_type,
  jsonb, jsonb, jsonb, public.star_autonomy_level, text[],
  jsonb, boolean
);

DROP FUNCTION IF EXISTS public.update_star_definition(
  text, uuid, text, text, boolean,
  public.star_direction, public.star_trigger_type,
  jsonb, jsonb, jsonb, public.star_autonomy_level, text[],
  jsonb, jsonb
);

-- Canonical single version: canvas_data (jsonb) + brand_voice_uk (boolean,
-- matching the actual column type defined in 20260315000002_star_brand_voice.sql)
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
  p_brand_voice_uk    boolean                    DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_org_id uuid;
BEGIN
  -- Resolve the star's organisation
  SELECT organization_id INTO v_org_id
  FROM public.star_definitions
  WHERE id = p_id;

  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'STAR not found';
  END IF;

  -- Verify p_user_id is a member of that org
  IF NOT EXISTS (
    SELECT 1
    FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE t.organization_id = v_org_id
      AND tm.user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  -- Partial update: NULL params leave the existing column value unchanged.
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
    updated_at        = now()
  WHERE id = p_id;
END;
$$;
