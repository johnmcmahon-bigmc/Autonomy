-- ─────────────────────────────────────────────────────────────────────────
-- Fix: `update_star_definition` broke after Phase C because
-- `20260420000001_rbac_node_tiers.sql` redefined the function with
-- `p_brand_voice_uk jsonb`, but `20260329000002_fix_update_star_definition_overloads.sql`
-- had it as `p_brand_voice_uk boolean`. CREATE OR REPLACE FUNCTION with a
-- different parameter TYPE creates a NEW overload rather than replacing
-- the original — so Postgres now has two overloads and PostgREST cannot
-- choose one, causing every canvas save to fail.
--
-- The actual column `star_definitions.brand_voice_uk` is BOOLEAN (see
-- 20260315000002_star_brand_voice.sql). We drop both overloads and
-- redefine the canonical version with `p_brand_voice_uk boolean`,
-- preserving Phase C's node-tier validator check.
-- ─────────────────────────────────────────────────────────────────────────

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
  v_org_id        uuid;
  v_validation    jsonb;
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

  -- Phase C: validate every node against the caller's node-tier permissions.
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
    updated_at        = now()
  WHERE id = p_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_star_definition(
  text, uuid, text, text, boolean,
  public.star_direction, public.star_trigger_type,
  jsonb, jsonb, jsonb, public.star_autonomy_level, text[],
  jsonb, boolean
) TO anon, authenticated, service_role;

-- ─────────────────────────────────────────────────────────────────────────
-- Team CRUD helpers — create / rename / delete a team inside an org.
--
-- Called by the `manage-team-members` edge function. Each RPC enforces the
-- `settings:team:manage` workspace permission (workspace Owner/Admin) as
-- the canonical authorization boundary.
-- ─────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.create_team(
  p_user_id         text,
  p_organization_id uuid,
  p_name            text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_team_id uuid;
  v_name    text := COALESCE(NULLIF(trim(p_name), ''), 'New Team');
BEGIN
  IF NOT public.has_permission(p_user_id, 'settings:team:manage', p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden: settings:team:manage required';
  END IF;

  INSERT INTO public.teams (organization_id, name)
  VALUES (p_organization_id, v_name)
  RETURNING id INTO v_team_id;

  -- The caller becomes the team owner by default so they can manage the team
  -- they just created; other workspace admins are still governed by
  -- workspace-level permissions.
  INSERT INTO public.team_members (team_id, user_id, role)
  VALUES (v_team_id, p_user_id, 'owner'::public.team_role)
  ON CONFLICT DO NOTHING;

  PERFORM public.log_audit_event(
    p_user_id,
    'team.created',
    'team',
    v_team_id::text,
    jsonb_build_object('organization_id', p_organization_id, 'name', v_name)
  );

  RETURN v_team_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_team(text, uuid, text)
  TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.rename_team(
  p_user_id text,
  p_team_id uuid,
  p_name    text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_org_id uuid;
  v_name   text := NULLIF(trim(p_name), '');
BEGIN
  IF v_name IS NULL THEN
    RAISE EXCEPTION 'Team name cannot be empty';
  END IF;

  SELECT organization_id INTO v_org_id
  FROM public.teams
  WHERE id = p_team_id;

  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'Team not found';
  END IF;

  IF NOT public.has_permission(p_user_id, 'settings:team:manage', v_org_id) THEN
    RAISE EXCEPTION 'Forbidden: settings:team:manage required';
  END IF;

  UPDATE public.teams
  SET name = v_name, updated_at = now()
  WHERE id = p_team_id;

  PERFORM public.log_audit_event(
    p_user_id,
    'team.renamed',
    'team',
    p_team_id::text,
    jsonb_build_object('organization_id', v_org_id, 'name', v_name)
  );

  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.rename_team(text, uuid, text)
  TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.delete_team(
  p_user_id text,
  p_team_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_org_id        uuid;
  v_team_count    integer;
BEGIN
  SELECT organization_id INTO v_org_id
  FROM public.teams
  WHERE id = p_team_id;

  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'Team not found';
  END IF;

  IF NOT public.has_permission(p_user_id, 'settings:team:manage', v_org_id) THEN
    RAISE EXCEPTION 'Forbidden: settings:team:manage required';
  END IF;

  -- Refuse to delete the last team in an org — every workspace needs at
  -- least one team as the anchor for portfolios / products.
  SELECT COUNT(*) INTO v_team_count
  FROM public.teams
  WHERE organization_id = v_org_id;

  IF v_team_count <= 1 THEN
    RAISE EXCEPTION 'Cannot delete the last team in a workspace. Create another team first.';
  END IF;

  DELETE FROM public.team_members WHERE team_id = p_team_id;
  DELETE FROM public.teams WHERE id = p_team_id;

  PERFORM public.log_audit_event(
    p_user_id,
    'team.deleted',
    'team',
    p_team_id::text,
    jsonb_build_object('organization_id', v_org_id)
  );

  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.delete_team(text, uuid)
  TO authenticated, service_role;
