-- RBAC Phase G — JML (Joiner-Mover-Leaver) asset reassignment
--
-- When a user is fully removed from a workspace (no remaining team_members AND
-- no workspace_role_assignments in the org), their owned assets must roll up
-- to the workspace's primary owner so the team still "owns" them and the
-- Members-page Remove button doesn't orphan data.
--
-- Implementation:
--   1. reassign_user_assets_in_org(p_user_id, p_organization_id, p_new_owner_id)
--      — SECURITY DEFINER RPC that walks every user-owned asset table scoped
--      to the org (directly via organization_id, or via product→portfolio→team
--      hierarchy, or via launch→product hierarchy) and updates the owner col
--      to the new owner. Returns a per-table count JSONB payload.
--
--   2. handle_jml_user_removed() trigger function — fires AFTER DELETE on
--      team_members and workspace_role_assignments. If the deleted user still
--      has any other access to the org, does nothing. Otherwise calls the
--      reassign RPC with organizations.primary_owner_id as the new owner and
--      writes an audit log entry.
--
-- Canonical addendum reference: PRD Addendum 2 "asset reassignment on
-- de-provision".

-- ─────────────────────────────────────────────────────────────────────────────
-- RPC: reassign_user_assets_in_org
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.reassign_user_assets_in_org(
  p_user_id       TEXT,
  p_organization_id UUID,
  p_new_owner_id  TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_counts JSONB := '{}'::jsonb;
  v_n INTEGER;
BEGIN
  IF p_user_id IS NULL OR p_new_owner_id IS NULL OR p_organization_id IS NULL THEN
    RAISE EXCEPTION 'reassign_user_assets_in_org: user_id, organization_id, new_owner_id must all be non-null';
  END IF;

  IF p_user_id = p_new_owner_id THEN
    -- No-op — nothing to reassign.
    RETURN jsonb_build_object('skipped', 'same_user');
  END IF;

  -- 1. Tables with explicit organization_id + created_by/user_id/owner_id
  --    (Phase A already scoped star_definitions; the rest came with their
  --    feature migrations.)

  UPDATE public.star_definitions
     SET created_by = p_new_owner_id
   WHERE created_by = p_user_id
     AND organization_id = p_organization_id;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_counts := v_counts || jsonb_build_object('star_definitions', v_n);

  -- agent_conversations.user_id
  BEGIN
    EXECUTE '
      UPDATE public.agent_conversations
         SET user_id = $1
       WHERE user_id = $2
         AND organization_id = $3
    ' USING p_new_owner_id, p_user_id, p_organization_id;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_counts := v_counts || jsonb_build_object('agent_conversations', v_n);
  EXCEPTION WHEN undefined_table OR undefined_column THEN
    NULL; -- table may not exist in all envs; skip gracefully
  END;

  -- buyer_rooms.created_by
  BEGIN
    EXECUTE '
      UPDATE public.buyer_rooms
         SET created_by = $1
       WHERE created_by = $2
         AND organization_id = $3
    ' USING p_new_owner_id, p_user_id, p_organization_id;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_counts := v_counts || jsonb_build_object('buyer_rooms', v_n);
  EXCEPTION WHEN undefined_table OR undefined_column THEN
    NULL;
  END;

  -- ai_enablement_packs.created_by
  BEGIN
    EXECUTE '
      UPDATE public.ai_enablement_packs
         SET created_by = $1
       WHERE created_by = $2
         AND organization_id = $3
    ' USING p_new_owner_id, p_user_id, p_organization_id;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_counts := v_counts || jsonb_build_object('ai_enablement_packs', v_n);
  EXCEPTION WHEN undefined_table OR undefined_column THEN
    NULL;
  END;

  -- buyer_room_templates.created_by
  BEGIN
    EXECUTE '
      UPDATE public.buyer_room_templates
         SET created_by = $1
       WHERE created_by = $2
         AND organization_id = $3
    ' USING p_new_owner_id, p_user_id, p_organization_id;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_counts := v_counts || jsonb_build_object('buyer_room_templates', v_n);
  EXCEPTION WHEN undefined_table OR undefined_column THEN
    NULL;
  END;

  -- 2. Tables scoped via product → portfolio → team → organization.
  --    Shared CTE pattern: resolve product_ids in the target org.
  --    mission_elements.owner_id, knowledge_entities.created_by,
  --    positioning_canvas_versions.created_by

  BEGIN
    EXECUTE '
      UPDATE public.mission_elements m
         SET owner_id = $1
       WHERE m.owner_id = $2
         AND m.product_id IN (
           SELECT p.id FROM public.products p
           JOIN public.portfolios po ON po.id = p.portfolio_id
           JOIN public.teams t ON t.id = po.team_id
           WHERE t.organization_id = $3
         )
    ' USING p_new_owner_id, p_user_id, p_organization_id;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_counts := v_counts || jsonb_build_object('mission_elements', v_n);
  EXCEPTION WHEN undefined_table OR undefined_column THEN
    NULL;
  END;

  BEGIN
    EXECUTE '
      UPDATE public.knowledge_entities ke
         SET created_by = $1
       WHERE ke.created_by = $2
         AND ke.product_id IN (
           SELECT p.id FROM public.products p
           JOIN public.portfolios po ON po.id = p.portfolio_id
           JOIN public.teams t ON t.id = po.team_id
           WHERE t.organization_id = $3
         )
    ' USING p_new_owner_id, p_user_id, p_organization_id;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_counts := v_counts || jsonb_build_object('knowledge_entities', v_n);
  EXCEPTION WHEN undefined_table OR undefined_column THEN
    NULL;
  END;

  BEGIN
    EXECUTE '
      UPDATE public.positioning_canvas_versions pcv
         SET created_by = $1
       WHERE pcv.created_by = $2
         AND pcv.product_id IN (
           SELECT p.id FROM public.products p
           JOIN public.portfolios po ON po.id = p.portfolio_id
           JOIN public.teams t ON t.id = po.team_id
           WHERE t.organization_id = $3
         )
    ' USING p_new_owner_id, p_user_id, p_organization_id;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_counts := v_counts || jsonb_build_object('positioning_canvas_versions', v_n);
  EXCEPTION WHEN undefined_table OR undefined_column THEN
    NULL;
  END;

  -- 3. Tables scoped via launch → product → portfolio → team → organization.
  --    All launch_* ownership columns named owner_id except launch_messages
  --    (author_id).

  -- launch_tasks / launch_personas / launch_icps / launch_channels /
  -- launch_events / launch_assets / launch_risks — all owner_id
  DECLARE
    v_launch_tables TEXT[] := ARRAY[
      'launch_tasks', 'launch_personas', 'launch_icps', 'launch_channels',
      'launch_events', 'launch_assets', 'launch_risks'
    ];
    v_tbl TEXT;
  BEGIN
    FOREACH v_tbl IN ARRAY v_launch_tables LOOP
      BEGIN
        EXECUTE format('
          UPDATE public.%I x
             SET owner_id = $1
           WHERE x.owner_id = $2
             AND x.launch_id IN (
               SELECT l.id FROM public.launches l
               JOIN public.products p ON p.id = l.product_id
               JOIN public.portfolios po ON po.id = p.portfolio_id
               JOIN public.teams t ON t.id = po.team_id
               WHERE t.organization_id = $3
             )
        ', v_tbl) USING p_new_owner_id, p_user_id, p_organization_id;
        GET DIAGNOSTICS v_n = ROW_COUNT;
        v_counts := v_counts || jsonb_build_object(v_tbl, v_n);
      EXCEPTION WHEN undefined_table OR undefined_column THEN
        CONTINUE;
      END;
    END LOOP;
  END;

  -- launch_messages.author_id
  BEGIN
    EXECUTE '
      UPDATE public.launch_messages lm
         SET author_id = $1
       WHERE lm.author_id = $2
         AND lm.launch_id IN (
           SELECT l.id FROM public.launches l
           JOIN public.products p ON p.id = l.product_id
           JOIN public.portfolios po ON po.id = p.portfolio_id
           JOIN public.teams t ON t.id = po.team_id
           WHERE t.organization_id = $3
         )
    ' USING p_new_owner_id, p_user_id, p_organization_id;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_counts := v_counts || jsonb_build_object('launch_messages', v_n);
  EXCEPTION WHEN undefined_table OR undefined_column THEN
    NULL;
  END;

  RETURN v_counts;
END;
$$;

GRANT EXECUTE ON FUNCTION public.reassign_user_assets_in_org(TEXT, UUID, TEXT)
  TO authenticated, service_role;

COMMENT ON FUNCTION public.reassign_user_assets_in_org(TEXT, UUID, TEXT) IS
  'RBAC Phase G — reassigns all assets owned by p_user_id within an org to p_new_owner_id. Returns per-table count JSONB. Called by the JML trigger on full workspace de-provision.';

-- ─────────────────────────────────────────────────────────────────────────────
-- Trigger function — fires on team_members DELETE and
-- workspace_role_assignments DELETE. Reassigns only when the user has no
-- remaining access to the org.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.handle_jml_user_removed()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id TEXT;
  v_org_id UUID;
  v_primary_owner TEXT;
  v_still_member BOOLEAN;
  v_still_workspace BOOLEAN;
  v_counts JSONB;
BEGIN
  -- Resolve user_id + org_id from the row being deleted. Shapes differ
  -- between team_members (team_id → teams.organization_id) and
  -- workspace_role_assignments (organization_id direct).
  IF TG_TABLE_NAME = 'team_members' THEN
    v_user_id := OLD.user_id;
    SELECT t.organization_id INTO v_org_id
      FROM public.teams t WHERE t.id = OLD.team_id;
  ELSIF TG_TABLE_NAME = 'workspace_role_assignments' THEN
    v_user_id := OLD.user_id;
    v_org_id  := OLD.organization_id;
  ELSE
    RETURN OLD;
  END IF;

  IF v_user_id IS NULL OR v_org_id IS NULL THEN
    RETURN OLD;
  END IF;

  -- Does the user still have team membership or workspace-role access to
  -- this org? If yes, they're still in the tenant — no reassignment.
  SELECT EXISTS (
    SELECT 1 FROM public.team_members tm
    JOIN public.teams t ON t.id = tm.team_id
    WHERE tm.user_id = v_user_id
      AND t.organization_id = v_org_id
  ) INTO v_still_member;

  SELECT EXISTS (
    SELECT 1 FROM public.workspace_role_assignments wra
    WHERE wra.user_id = v_user_id
      AND wra.organization_id = v_org_id
  ) INTO v_still_workspace;

  IF v_still_member OR v_still_workspace THEN
    RETURN OLD;
  END IF;

  -- Full de-provision — reassign to the workspace primary owner.
  SELECT o.primary_owner_id INTO v_primary_owner
    FROM public.organizations o WHERE o.id = v_org_id;

  IF v_primary_owner IS NULL OR v_primary_owner = v_user_id THEN
    -- Defensive: primary owner missing or the user being removed IS the
    -- primary owner (edge function blocks this but guard anyway).
    RETURN OLD;
  END IF;

  v_counts := public.reassign_user_assets_in_org(v_user_id, v_org_id, v_primary_owner);

  -- Audit log. log_audit_event exists from Phase A.
  BEGIN
    PERFORM public.log_audit_event(
      v_primary_owner,       -- actor = workspace owner who inherits assets
      'user.assets_reassigned',
      'user',
      v_user_id,
      jsonb_build_object(
        'organization_id', v_org_id,
        'previous_owner',  v_user_id,
        'new_owner',       v_primary_owner,
        'trigger_table',   TG_TABLE_NAME,
        'counts',          v_counts
      )
    );
  EXCEPTION WHEN undefined_function THEN
    NULL; -- log_audit_event missing → don't block the cascade
  END;

  RETURN OLD;
END;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- Attach triggers
-- ─────────────────────────────────────────────────────────────────────────────
DROP TRIGGER IF EXISTS jml_reassign_on_team_member_remove ON public.team_members;
CREATE TRIGGER jml_reassign_on_team_member_remove
  AFTER DELETE ON public.team_members
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_jml_user_removed();

DROP TRIGGER IF EXISTS jml_reassign_on_workspace_role_remove ON public.workspace_role_assignments;
CREATE TRIGGER jml_reassign_on_workspace_role_remove
  AFTER DELETE ON public.workspace_role_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_jml_user_removed();
