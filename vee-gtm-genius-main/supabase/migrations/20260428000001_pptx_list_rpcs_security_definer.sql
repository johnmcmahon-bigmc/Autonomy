-- ─────────────────────────────────────────────────────────────────────────────
-- PPTX Templates: SECURITY DEFINER list + write RPCs
-- ─────────────────────────────────────────────────────────────────────────────
-- The original migration `…20260503000001_pptx_generation.sql` ships RLS
-- policies on `pptx_templates`, `pptx_template_versions`, and
-- `pptx_layout_hints` that gate on `get_current_clerk_user_id()`, which
-- reads `current_setting('app.current_user_id')`. The client tries to
-- prime that setting via `set_clerk_user_context(user_id)` before each
-- query, but Supabase PostgREST runs reads on a pooled connection — the
-- `set_config(..., true)` call inside the priming RPC is transaction-
-- local, so the per-request setting routinely fails to survive into the
-- subsequent SELECT transaction. RLS then evaluates the join against a
-- NULL `tm.user_id` and silently filters every row out.
--
-- Concrete symptom: user uploads a .pptx → the edge function writes via
-- service-role (RLS bypassed, row exists) → "Template uploaded" toast
-- fires → React Query refetches the list → RLS returns 0 rows → the
-- optimistically-seeded row is overwritten with [] → UI flashes back to
-- "No templates yet" despite the row being in the database.
--
-- Fix mirrors `…20260507000001_workspace_rpcs_security_definer.sql`:
-- SECURITY DEFINER RPCs that take `p_user_id` as an explicit argument,
-- gate ownership on a direct team_members join, and pin
-- `row_security = off` so the function's own SELECTs aren't subject to
-- the broken policy. The RPC's argument is the authority — RLS
-- evaluation is removed from the hot path entirely.
--
-- Self-heal: enumerate-and-drop block at the top wipes any prior
-- variants of these names so future re-runs converge on exactly the
-- functions defined here, regardless of historical drift.
-- ─────────────────────────────────────────────────────────────────────────────

-- ── 0. Wipe every existing variant of every pptx_* RPC ─────────────────────
DO $$
DECLARE
  fn_sig text;
BEGIN
  FOR fn_sig IN
    SELECT p.oid::regprocedure::text
    FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.proname IN (
        'pptx_list_templates',
        'pptx_list_template_versions',
        'pptx_list_layout_hints',
        'pptx_archive_template',
        'pptx_upsert_layout_hint'
      )
  LOOP
    EXECUTE 'DROP FUNCTION ' || fn_sig || ' CASCADE';
  END LOOP;
END $$;

-- ── helper: is this user a member of any team in the given org? ────────────
-- Inlined into each RPC below rather than extracted as its own function so
-- the SECURITY DEFINER path stays self-contained — fewer pieces to keep in
-- sync if the membership model later changes.

-- ── 1. pptx_list_templates ─────────────────────────────────────────────────
-- Returns a JSON document per template with its versions array embedded so
-- the client gets the same shape it used to fetch via PostgREST's `select`
-- with `versions:pptx_template_versions(*)`. Single round-trip, no client-
-- side stitching needed.
CREATE OR REPLACE FUNCTION public.pptx_list_templates(
  p_user_id           text,
  p_organization_id   uuid,
  p_include_archived  boolean DEFAULT false
)
RETURNS SETOF jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
DECLARE
  v_member boolean;
BEGIN
  IF p_user_id IS NULL OR length(trim(p_user_id)) = 0 THEN
    RETURN;
  END IF;
  IF p_organization_id IS NULL THEN
    RETURN;
  END IF;

  -- Ownership gate: caller must belong to a team in the target org.
  SELECT EXISTS (
    SELECT 1
    FROM public.team_members tm
    JOIN public.teams t ON t.id = tm.team_id
    WHERE t.organization_id = p_organization_id
      AND tm.user_id = p_user_id
  ) INTO v_member;

  IF NOT v_member THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    to_jsonb(t.*) || jsonb_build_object(
      'versions',
      COALESCE(
        (
          SELECT jsonb_agg(to_jsonb(v.*) ORDER BY v.version_number DESC)
          FROM public.pptx_template_versions v
          WHERE v.template_id = t.id
        ),
        '[]'::jsonb
      )
    ) AS template_with_versions
  FROM public.pptx_templates t
  WHERE t.organization_id = p_organization_id
    AND (p_include_archived OR t.archived_at IS NULL)
  ORDER BY t.created_at DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.pptx_list_templates(text, uuid, boolean)
  TO anon, authenticated, service_role;

-- ── 2. pptx_list_template_versions ─────────────────────────────────────────
-- Standalone fetch for cases where the client needs versions for a known
-- set of template ids without re-fetching the full listing (e.g. a manual
-- refresh of just the versions array). Mirrors the fallback path in
-- `usePptxTemplates` for parity with the existing client.
CREATE OR REPLACE FUNCTION public.pptx_list_template_versions(
  p_user_id      text,
  p_template_ids uuid[]
)
RETURNS SETOF public.pptx_template_versions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
BEGIN
  IF p_user_id IS NULL OR length(trim(p_user_id)) = 0 THEN
    RETURN;
  END IF;
  IF p_template_ids IS NULL OR array_length(p_template_ids, 1) IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT v.*
  FROM public.pptx_template_versions v
  WHERE v.template_id = ANY(p_template_ids)
    AND EXISTS (
      SELECT 1
      FROM public.pptx_templates t
      JOIN public.team_members tm ON TRUE
      JOIN public.teams te ON te.id = tm.team_id
      WHERE t.id = v.template_id
        AND te.organization_id = t.organization_id
        AND tm.user_id = p_user_id
    )
  ORDER BY v.template_id, v.version_number DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.pptx_list_template_versions(text, uuid[])
  TO anon, authenticated, service_role;

-- ── 3. pptx_list_layout_hints ──────────────────────────────────────────────
-- Per-template-version layout hints, used by the layout-hint editor in
-- the template detail drawer.
CREATE OR REPLACE FUNCTION public.pptx_list_layout_hints(
  p_user_id            text,
  p_template_version_id uuid
)
RETURNS SETOF public.pptx_layout_hints
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
BEGIN
  IF p_user_id IS NULL OR length(trim(p_user_id)) = 0 THEN
    RETURN;
  END IF;
  IF p_template_version_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT h.*
  FROM public.pptx_layout_hints h
  WHERE h.template_version_id = p_template_version_id
    AND EXISTS (
      SELECT 1
      FROM public.pptx_template_versions v
      JOIN public.pptx_templates t ON t.id = v.template_id
      JOIN public.team_members tm ON TRUE
      JOIN public.teams te ON te.id = tm.team_id
      WHERE v.id = p_template_version_id
        AND te.organization_id = t.organization_id
        AND tm.user_id = p_user_id
    )
  ORDER BY h.layout_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.pptx_list_layout_hints(text, uuid)
  TO anon, authenticated, service_role;

-- ── 4. pptx_archive_template ───────────────────────────────────────────────
-- Soft-archive (sets archived_at = now()). Returns true on success, false
-- when the template doesn't exist or the caller isn't an org member.
CREATE OR REPLACE FUNCTION public.pptx_archive_template(
  p_user_id     text,
  p_template_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
DECLARE
  v_org uuid;
  v_member boolean;
BEGIN
  IF p_user_id IS NULL OR length(trim(p_user_id)) = 0 THEN
    RETURN false;
  END IF;

  SELECT organization_id INTO v_org
  FROM public.pptx_templates
  WHERE id = p_template_id;

  IF v_org IS NULL THEN
    RETURN false;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.team_members tm
    JOIN public.teams t ON t.id = tm.team_id
    WHERE t.organization_id = v_org
      AND tm.user_id = p_user_id
  ) INTO v_member;

  IF NOT v_member THEN
    RETURN false;
  END IF;

  UPDATE public.pptx_templates
     SET archived_at = now(),
         updated_at  = now()
   WHERE id = p_template_id;

  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.pptx_archive_template(text, uuid)
  TO anon, authenticated, service_role;

-- ── 5. pptx_upsert_layout_hint ─────────────────────────────────────────────
-- Upsert by (template_version_id, layout_id) — matches the unique
-- constraint on pptx_layout_hints. Returns the resulting row.
CREATE OR REPLACE FUNCTION public.pptx_upsert_layout_hint(
  p_user_id             text,
  p_template_version_id uuid,
  p_layout_id           text,
  p_display_label       text,
  p_usage_hint          text
)
RETURNS public.pptx_layout_hints
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
DECLARE
  v_member boolean;
  v_hint   public.pptx_layout_hints;
BEGIN
  IF p_user_id IS NULL OR length(trim(p_user_id)) = 0 THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;
  IF p_template_version_id IS NULL THEN
    RAISE EXCEPTION 'p_template_version_id is required';
  END IF;
  IF p_layout_id IS NULL OR length(trim(p_layout_id)) = 0 THEN
    RAISE EXCEPTION 'p_layout_id is required';
  END IF;

  -- Ownership gate via the parent template's org.
  SELECT EXISTS (
    SELECT 1
    FROM public.pptx_template_versions v
    JOIN public.pptx_templates t ON t.id = v.template_id
    JOIN public.team_members tm ON TRUE
    JOIN public.teams te ON te.id = tm.team_id
    WHERE v.id = p_template_version_id
      AND te.organization_id = t.organization_id
      AND tm.user_id = p_user_id
  ) INTO v_member;

  IF NOT v_member THEN
    RAISE EXCEPTION 'Not authorised — template version not in caller''s organisation';
  END IF;

  INSERT INTO public.pptx_layout_hints (
    template_version_id, layout_id, display_label, usage_hint
  ) VALUES (
    p_template_version_id, p_layout_id,
    NULLIF(btrim(COALESCE(p_display_label, '')), ''),
    NULLIF(btrim(COALESCE(p_usage_hint, '')), '')
  )
  ON CONFLICT (template_version_id, layout_id) DO UPDATE
    SET display_label = EXCLUDED.display_label,
        usage_hint    = EXCLUDED.usage_hint,
        updated_at    = now()
  RETURNING * INTO v_hint;

  RETURN v_hint;
END;
$$;

GRANT EXECUTE ON FUNCTION public.pptx_upsert_layout_hint(text, uuid, text, text, text)
  TO anon, authenticated, service_role;
