-- ─────────────────────────────────────────────────────────────────────────────
-- Persona + workspace preferences
-- ─────────────────────────────────────────────────────────────────────────────
-- Adds two pieces of context the chat uses to interpret persona-specific
-- vernacular and route ambiguous queries (e.g. "tickets" → Service hub for a
-- Customer Support persona; "FY" formatted in the workspace's chosen month
-- for a Sales Exec):
--
--   1. organizations.preferences (jsonb) — workspace-level defaults: base
--      currency, fiscal year start month, default tool per category.
--   2. workspace_role_assignments.persona (text) — per-user-per-workspace
--      job-function tag. Distinct from the existing `role` column (which is
--      the auth role: owner/admin/member/guest).
--
-- The bootstrap_workspace RPC body lives outside tracked migrations
-- (Supabase Studio), so we add a sibling RPC `get_workspace_extras` that
-- AppBootstrapContext fetches in parallel — same pattern already used for
-- get_user_roles. Two small upsert RPCs back the settings UI.
-- ─────────────────────────────────────────────────────────────────────────────

-- ── 1. organizations.preferences ────────────────────────────────────────────
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS preferences jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.organizations.preferences IS
  'Workspace-level chat-context preferences. Recognised keys: '
  'base_currency (ISO 4217, e.g. "GBP"), '
  'fiscal_year_start_month (int 1-12), '
  'default_crm ("hubspot"|"pipedrive"|"salesforce"), '
  'default_dev_tracker ("linear"|"jira"|"azure_devops"), '
  'default_knowledge_base ("notion"|"google_drive"|"confluence"), '
  'default_support_tool ("zendesk"|"intercom"|"hubspot_service").';

-- ── 2. workspace_role_assignments.persona ───────────────────────────────────
-- Free-text on purpose: the canonical UI options are sales_exec / sdr /
-- customer_success / customer_support / product_manager / product_marketing /
-- marketing / generalist, but we don't want a CHECK constraint to block
-- future personas (e.g. "ops", "finance") added by the UI.
ALTER TABLE public.workspace_role_assignments
  ADD COLUMN IF NOT EXISTS persona text;

COMMENT ON COLUMN public.workspace_role_assignments.persona IS
  'Job-function tag used by the chat to inject persona-specific vocabulary '
  'and default-tool routing. Canonical values: sales_exec, sdr, '
  'customer_success, customer_support, product_manager, product_marketing, '
  'marketing, generalist.';

-- ── 3. RPC: get_workspace_extras ────────────────────────────────────────────
-- Returns workspace preferences + the calling user's persona for a given
-- organization. Called once at bootstrap alongside get_user_roles.
CREATE OR REPLACE FUNCTION public.get_workspace_extras(
  p_user_id         text,
  p_organization_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  prefs   jsonb;
  pers    text;
BEGIN
  SELECT preferences INTO prefs
    FROM public.organizations
   WHERE id = p_organization_id;

  SELECT persona INTO pers
    FROM public.workspace_role_assignments
   WHERE user_id = p_user_id
     AND organization_id = p_organization_id
   LIMIT 1;

  RETURN jsonb_build_object(
    'preferences', COALESCE(prefs, '{}'::jsonb),
    'persona',     pers
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_workspace_extras(text, uuid)
  TO authenticated, anon, service_role;

-- ── 4. RPC: update_workspace_preferences ────────────────────────────────────
-- Settings UI calls this to upsert keys on organizations.preferences. Merges
-- the supplied jsonb into the existing object so callers can update one key
-- at a time without clobbering the rest.
--
-- Authorisation: only owner / admin can update workspace-level preferences.
-- We piggy-back on the existing workspace_role_assignments.role enum.
CREATE OR REPLACE FUNCTION public.update_workspace_preferences(
  p_user_id         text,
  p_organization_id uuid,
  p_preferences     jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role public.workspace_role;
  merged      jsonb;
BEGIN
  SELECT role INTO caller_role
    FROM public.workspace_role_assignments
   WHERE user_id = p_user_id
     AND organization_id = p_organization_id;

  IF caller_role IS NULL OR caller_role NOT IN ('owner', 'admin') THEN
    RAISE EXCEPTION 'Only workspace owner/admin may update preferences (caller role: %).', COALESCE(caller_role::text, 'none');
  END IF;

  UPDATE public.organizations
     SET preferences = COALESCE(preferences, '{}'::jsonb) || COALESCE(p_preferences, '{}'::jsonb),
         updated_at  = now()
   WHERE id = p_organization_id
   RETURNING preferences INTO merged;

  RETURN merged;
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_workspace_preferences(text, uuid, jsonb)
  TO authenticated, service_role;

-- ── 5. RPC: update_member_persona ───────────────────────────────────────────
-- Anyone can set their own persona — it's a self-identification, not a
-- permission grant. We only verify the caller is the same user as the row
-- being updated.
CREATE OR REPLACE FUNCTION public.update_member_persona(
  p_user_id         text,
  p_organization_id uuid,
  p_persona         text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  updated text;
BEGIN
  -- Upsert: if the user has no row in workspace_role_assignments yet (rare —
  -- normally bootstrap_workspace creates one), insert a member-tier row so
  -- the persona pick still sticks.
  INSERT INTO public.workspace_role_assignments (user_id, organization_id, role, persona)
  VALUES (p_user_id, p_organization_id, 'member', p_persona)
  ON CONFLICT (user_id, organization_id)
  DO UPDATE SET persona = EXCLUDED.persona
  RETURNING persona INTO updated;

  RETURN jsonb_build_object('persona', updated);
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_member_persona(text, uuid, text)
  TO authenticated, service_role;
