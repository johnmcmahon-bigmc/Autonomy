-- ─────────────────────────────────────────────────────────────────────────────
-- Workspace chat RPCs: SECURITY DEFINER (full conversion)
-- ─────────────────────────────────────────────────────────────────────────────
-- The earlier `…20260506000001_workspace_session_security_definer.sql` only
-- converted `workspace_create_session` and `workspace_toggle_session_pin`.
-- The remaining six RPCs are still SECURITY INVOKER and rely on
-- `set_config('app.current_user_id', p_user_id, true)` to satisfy the RLS
-- policy on `workspace_sessions` / `workspace_messages`. That call is local
-- to the current transaction, but Supabase's PostgREST routes calls onto a
-- pooled connection where the setting is unreliable — when the per-request
-- config doesn't stick, RLS evaluates `user_id = current_setting(…) = NULL`
-- and silently filters every row out. End result: My Chats stays empty,
-- new messages appear to save but don't, and search returns no hits, all
-- with no error to surface in the UI.
--
-- Switching every workspace RPC to SECURITY DEFINER + an explicit
-- `WHERE user_id = p_user_id` removes the dependency on the per-connection
-- RLS setting entirely. The RPC's own argument is the authority, and we
-- guard against null/blank `p_user_id` so a missing argument can't widen
-- the visibility window.
--
-- Defense-in-depth: each function also pins `row_security = off` for its
-- transaction. Supabase functions owned by the migration role normally
-- have BYPASSRLS, but on projects where the function owner ends up as
-- a non-postgres role, RLS would still gate the SELECTs even under
-- DEFINER. Pinning `row_security` off makes the behaviour identical
-- regardless of who owns the function — and we still gate the SELECT
-- with `WHERE user_id = p_user_id` so a missing argument can't leak.
--
-- Self-heal: enumerate every existing signature of every workspace_* RPC
-- and DROP it before re-creating. The original migrations defined some
-- variants that were later replaced via `CREATE OR REPLACE` with new
-- argument lists (e.g. `workspace_save_message` gained `p_parts jsonb`).
-- A `CREATE OR REPLACE` only updates the matching signature — it leaves
-- the old signature in place as an orphan. PostgREST then has multiple
-- variants to choose from and may dispatch to the stale INVOKER copy,
-- resurrecting the silent-RLS bug. The enumerate-and-drop loop kills
-- every variant so the post-migration state is exactly the eight rows
-- this file defines, regardless of historical drift.
-- ─────────────────────────────────────────────────────────────────────────────

-- ── 0. Wipe every existing variant of every workspace_* RPC ────────────────
DO $$
DECLARE
  fn_sig text;
BEGIN
  FOR fn_sig IN
    SELECT p.oid::regprocedure::text
    FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.proname IN (
        'workspace_create_session',
        'workspace_toggle_session_pin',
        'workspace_list_sessions',
        'workspace_save_message',
        'workspace_load_messages',
        'workspace_update_session_title',
        'workspace_delete_session',
        'workspace_search_chats'
      )
  LOOP
    EXECUTE 'DROP FUNCTION ' || fn_sig || ' CASCADE';
  END LOOP;
END $$;

-- ── 1. workspace_list_sessions ──────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.workspace_list_sessions(
  p_user_id text,
  p_limit   integer DEFAULT 20
)
RETURNS SETOF public.workspace_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
BEGIN
  IF p_user_id IS NULL OR length(trim(p_user_id)) = 0 THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT ws.*
  FROM public.workspace_sessions ws
  WHERE ws.user_id = p_user_id
  ORDER BY ws.is_pinned DESC, ws.updated_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 20), 1), 200);
END;
$$;

GRANT EXECUTE ON FUNCTION public.workspace_list_sessions(text, integer)
  TO anon, authenticated, service_role;

-- ── 2. workspace_save_message ───────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.workspace_save_message(text, uuid, text, text, jsonb, jsonb);

CREATE OR REPLACE FUNCTION public.workspace_save_message(
  p_user_id    text,
  p_session_id uuid,
  p_role       text,
  p_content    text,
  p_tool_calls jsonb DEFAULT NULL,
  p_parts      jsonb DEFAULT NULL
)
RETURNS public.workspace_messages
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
DECLARE
  v_message public.workspace_messages;
  v_owns    boolean;
BEGIN
  IF p_user_id IS NULL OR length(trim(p_user_id)) = 0 THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.workspace_sessions
    WHERE id = p_session_id AND user_id = p_user_id
  ) INTO v_owns;

  IF NOT v_owns THEN
    RAISE EXCEPTION 'Session not found or not owned by caller (session=%, user=%)', p_session_id, p_user_id;
  END IF;

  INSERT INTO public.workspace_messages (
    session_id,
    role,
    content,
    tool_calls,
    parts
  ) VALUES (
    p_session_id,
    p_role,
    COALESCE(p_content, ''),
    p_tool_calls,
    p_parts
  )
  RETURNING * INTO v_message;

  UPDATE public.workspace_sessions
     SET updated_at = now()
   WHERE id = p_session_id
     AND user_id = p_user_id;

  RETURN v_message;
END;
$$;

GRANT EXECUTE ON FUNCTION public.workspace_save_message(text, uuid, text, text, jsonb, jsonb)
  TO anon, authenticated, service_role;

-- ── 3. workspace_load_messages ──────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.workspace_load_messages(text, uuid);

CREATE OR REPLACE FUNCTION public.workspace_load_messages(
  p_user_id    text,
  p_session_id uuid
)
RETURNS SETOF public.workspace_messages
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
BEGIN
  IF p_user_id IS NULL OR length(trim(p_user_id)) = 0 THEN
    RETURN;
  END IF;

  -- Confirm ownership of the session before returning messages.
  IF NOT EXISTS (
    SELECT 1 FROM public.workspace_sessions
    WHERE id = p_session_id AND user_id = p_user_id
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT wm.*
  FROM public.workspace_messages wm
  WHERE wm.session_id = p_session_id
  ORDER BY wm.created_at ASC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.workspace_load_messages(text, uuid)
  TO anon, authenticated, service_role;

-- ── 4. workspace_update_session_title ───────────────────────────────────────
DROP FUNCTION IF EXISTS public.workspace_update_session_title(text, uuid, text);

CREATE OR REPLACE FUNCTION public.workspace_update_session_title(
  p_user_id    text,
  p_session_id uuid,
  p_title      text
)
RETURNS public.workspace_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
DECLARE
  v_session public.workspace_sessions;
BEGIN
  IF p_user_id IS NULL OR length(trim(p_user_id)) = 0 THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;

  UPDATE public.workspace_sessions
     SET title = COALESCE(NULLIF(btrim(p_title), ''), title),
         updated_at = now()
   WHERE id = p_session_id
     AND user_id = p_user_id
   RETURNING * INTO v_session;

  IF v_session.id IS NULL THEN
    RAISE EXCEPTION 'Session not found or not owned by caller (session=%, user=%)', p_session_id, p_user_id;
  END IF;

  RETURN v_session;
END;
$$;

GRANT EXECUTE ON FUNCTION public.workspace_update_session_title(text, uuid, text)
  TO anon, authenticated, service_role;

-- ── 5. workspace_delete_session ─────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.workspace_delete_session(text, uuid);

CREATE OR REPLACE FUNCTION public.workspace_delete_session(
  p_user_id    text,
  p_session_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
DECLARE
  v_owns boolean;
BEGIN
  IF p_user_id IS NULL OR length(trim(p_user_id)) = 0 THEN
    RETURN false;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.workspace_sessions
    WHERE id = p_session_id AND user_id = p_user_id
  ) INTO v_owns;

  IF NOT v_owns THEN
    RETURN false;
  END IF;

  DELETE FROM public.workspace_messages
   WHERE session_id = p_session_id;

  DELETE FROM public.workspace_sessions
   WHERE id = p_session_id
     AND user_id = p_user_id;

  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.workspace_delete_session(text, uuid)
  TO anon, authenticated, service_role;

-- ── 6. workspace_search_chats ───────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.workspace_search_chats(text, text, integer);

CREATE OR REPLACE FUNCTION public.workspace_search_chats(
  p_user_id text,
  p_query   text,
  p_limit   integer DEFAULT 20
)
RETURNS TABLE (
  id             uuid,
  title          text,
  workspace_mode text,
  is_pinned      boolean,
  updated_at     timestamptz,
  snippet        text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
DECLARE
  v_q text;
BEGIN
  IF p_user_id IS NULL OR length(trim(p_user_id)) = 0 THEN
    RETURN;
  END IF;

  v_q := '%' || COALESCE(NULLIF(btrim(p_query), ''), '') || '%';

  RETURN QUERY
  WITH hits AS (
    SELECT
      ws.id,
      ws.title,
      ws.workspace_mode,
      ws.is_pinned,
      ws.updated_at,
      (
        SELECT substring(wm.content from 1 for 160)
        FROM public.workspace_messages wm
        WHERE wm.session_id = ws.id
          AND wm.content ILIKE v_q
        ORDER BY wm.created_at DESC
        LIMIT 1
      ) AS snippet
    FROM public.workspace_sessions ws
    WHERE ws.user_id = p_user_id
      AND (
        ws.title ILIKE v_q
        OR EXISTS (
          SELECT 1 FROM public.workspace_messages wm
          WHERE wm.session_id = ws.id
            AND wm.content ILIKE v_q
        )
      )
  )
  SELECT * FROM hits
  ORDER BY is_pinned DESC, updated_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 20), 1), 50);
END;
$$;

GRANT EXECUTE ON FUNCTION public.workspace_search_chats(text, text, integer)
  TO anon, authenticated, service_role;

-- ── 7. workspace_create_session ─────────────────────────────────────────────
-- Re-defined here too because the enumerate-and-drop block above dropped
-- it along with the rest. Keeping its definition in this migration makes
-- 20260507 self-contained — any project applying this single file ends
-- with the canonical 8-function set, regardless of whether 20260506 was
-- applied first.
CREATE OR REPLACE FUNCTION public.workspace_create_session(
  p_user_id         text,
  p_title           text DEFAULT 'New Chat',
  p_workspace_mode  text DEFAULT 'agent',
  p_organization_id uuid DEFAULT NULL,
  p_star_id         uuid DEFAULT NULL,
  p_canvas_data     jsonb DEFAULT NULL
)
RETURNS public.workspace_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
DECLARE
  v_session public.workspace_sessions;
BEGIN
  IF p_user_id IS NULL OR length(trim(p_user_id)) = 0 THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;

  INSERT INTO public.workspace_sessions (
    user_id,
    title,
    workspace_mode,
    organization_id,
    star_id,
    canvas_data
  ) VALUES (
    p_user_id,
    COALESCE(NULLIF(trim(p_title), ''), 'New Chat'),
    COALESCE(p_workspace_mode, 'agent'),
    p_organization_id,
    p_star_id,
    p_canvas_data
  )
  RETURNING * INTO v_session;

  RETURN v_session;
END;
$$;

GRANT EXECUTE ON FUNCTION public.workspace_create_session(text, text, text, uuid, uuid, jsonb)
  TO anon, authenticated, service_role;

-- ── 8. workspace_toggle_session_pin ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.workspace_toggle_session_pin(
  p_user_id    text,
  p_session_id uuid,
  p_pinned     boolean DEFAULT NULL
)
RETURNS public.workspace_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
DECLARE
  v_session public.workspace_sessions;
BEGIN
  UPDATE public.workspace_sessions
     SET is_pinned = CASE
       WHEN p_pinned IS NOT NULL THEN p_pinned
       ELSE NOT is_pinned
     END
   WHERE id = p_session_id
     AND user_id = p_user_id
   RETURNING * INTO v_session;

  IF v_session.id IS NULL THEN
    RAISE EXCEPTION 'Session not found or not owned by caller (session=%, user=%)', p_session_id, p_user_id;
  END IF;

  RETURN v_session;
END;
$$;

GRANT EXECUTE ON FUNCTION public.workspace_toggle_session_pin(text, uuid, boolean)
  TO anon, authenticated, service_role;
