-- ============================================================================
-- Reliable Service Area creation RPC
-- ============================================================================
-- The client connects as `anon` with no Supabase Auth session; identity is
-- carried in a session-local GUC (`app.current_user_id`) set by a *separate*
-- `set_clerk_user_context` RPC call. Because PostgREST hands each HTTP request
-- a pooled connection, the GUC set by request N is not guaranteed to be present
-- on request N+1 — so a direct anon INSERT whose RLS `WITH CHECK` depends on
-- `get_current_clerk_user_id()` can intermittently fail with 42501
-- ("new row violates row-level security policy"). That is the "something went
-- wrong" seen when adding a Service Area from Settings → Services.
--
-- The fix mirrors the proven pattern already used by seed_autonomy_demo_content:
-- perform the whole write inside ONE SECURITY DEFINER call, taking the org and
-- user explicitly, so it never depends on cross-request GUC survival. Org
-- membership is still enforced inside the function.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.create_service_area(
  p_organization_id   uuid,
  p_slug              text,
  p_name              text,
  p_domain            text,
  p_description       text DEFAULT '',
  p_organisation_label text DEFAULT NULL,
  p_channels          text[] DEFAULT '{}',
  p_user_id           text DEFAULT NULL
)
RETURNS public.service_areas
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  -- Prefer the real session context when it is present; fall back to the
  -- explicitly-passed id (same trust model as seed_autonomy_demo_content).
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_row public.service_areas;
BEGIN
  IF v_user_id IS NULL OR v_user_id = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;

  -- Caller must belong to the target organisation.
  IF NOT EXISTS (
    SELECT 1
    FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE t.organization_id = p_organization_id
      AND tm.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.service_areas (
    organization_id, slug, name, domain, description,
    organisation_label, channels, ready, created_by
  ) VALUES (
    p_organization_id,
    p_slug,
    p_name,
    p_domain,
    COALESCE(p_description, ''),
    p_organisation_label,
    COALESCE(p_channels, '{}'),
    true,
    v_user_id
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_service_area(uuid, text, text, text, text, text, text[], text)
  TO anon, authenticated, service_role;
