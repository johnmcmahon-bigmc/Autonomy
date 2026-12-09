-- Add SECURITY DEFINER RPCs for update and delete on star_definitions.
--
-- The Supabase client uses the anon key (not Supabase Auth) and
-- set_clerk_user_context uses set_config(..., true) which is transaction-local.
-- That means the config is gone by the time a separate .update() / .delete()
-- HTTP request arrives. Direct table writes therefore silently match 0 rows.
--
-- The fix: SECURITY DEFINER functions that receive p_user_id as a parameter
-- and perform the auth check + DB operation in a single HTTP request,
-- identical to the pattern used by create_star_definition.

-- ── update_star_definition ────────────────────────────────────────────────────
-- Updates any subset of columns; NULL parameters mean "leave unchanged".

CREATE OR REPLACE FUNCTION public.update_star_definition(
  p_user_id          text,
  p_id               uuid,
  p_name             text                    DEFAULT NULL,
  p_description      text                    DEFAULT NULL,
  p_enabled          boolean                 DEFAULT NULL,
  p_direction        public.star_direction   DEFAULT NULL,
  p_trigger_type     public.star_trigger_type DEFAULT NULL,
  p_trigger_config   jsonb                   DEFAULT NULL,
  p_context_scope    jsonb                   DEFAULT NULL,
  p_action_chain     jsonb                   DEFAULT NULL,
  p_autonomy_level   public.star_autonomy_level DEFAULT NULL,
  p_delivery_channels text[]                 DEFAULT NULL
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
  -- description is handled with CASE so it can be set to an empty string.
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
    updated_at        = now()
  WHERE id = p_id;
END;
$$;


-- ── delete_star_definition ────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.delete_star_definition(
  p_user_id text,
  p_id      uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_org_id uuid;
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

  DELETE FROM public.star_definitions WHERE id = p_id;
END;
$$;
