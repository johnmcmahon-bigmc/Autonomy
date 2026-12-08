-- Workspace chat: pin sessions, multi-modal message parts, and search.
--
-- 1. `is_pinned` on workspace_sessions so users can pin chats to the top of
--    the history list / My Chats page.
-- 2. `parts` jsonb on workspace_messages so a session can round-trip the
--    full MessagePart[] (tool calls, result tables, entity cards, charts)
--    instead of dropping everything except plain text on reload.
-- 3. New RPCs: workspace_toggle_session_pin, workspace_search_chats.
-- 4. workspace_save_message gains a `p_parts jsonb` parameter (defaults to
--    NULL for back-compat with older clients).
-- 5. workspace_list_sessions now sorts pinned-first.

ALTER TABLE public.workspace_sessions
  ADD COLUMN IF NOT EXISTS is_pinned boolean NOT NULL DEFAULT false;

ALTER TABLE public.workspace_messages
  ADD COLUMN IF NOT EXISTS parts jsonb;

CREATE INDEX IF NOT EXISTS idx_workspace_sessions_user_pinned
  ON public.workspace_sessions (user_id, is_pinned DESC, updated_at DESC);

-- Pinned sessions surface ahead of the rest, ordered by recent activity.
CREATE OR REPLACE FUNCTION public.workspace_list_sessions(
  p_user_id text,
  p_limit integer DEFAULT 20
)
RETURNS SETOF public.workspace_sessions
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM set_config('app.current_user_id', p_user_id, true);

  RETURN QUERY
  SELECT ws.*
  FROM public.workspace_sessions ws
  WHERE ws.user_id = p_user_id
  ORDER BY ws.is_pinned DESC, ws.updated_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 20), 1), 200);
END;
$$;

-- Drop and recreate workspace_save_message because the parameter list changed
-- (added p_parts jsonb). Old client signatures keep working since p_parts
-- defaults to NULL.
DROP FUNCTION IF EXISTS public.workspace_save_message(text, uuid, text, text, jsonb);

CREATE OR REPLACE FUNCTION public.workspace_save_message(
  p_user_id text,
  p_session_id uuid,
  p_role text,
  p_content text,
  p_tool_calls jsonb DEFAULT NULL,
  p_parts jsonb DEFAULT NULL
)
RETURNS public.workspace_messages
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
DECLARE
  v_message public.workspace_messages;
BEGIN
  PERFORM set_config('app.current_user_id', p_user_id, true);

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

CREATE OR REPLACE FUNCTION public.workspace_toggle_session_pin(
  p_user_id text,
  p_session_id uuid,
  p_pinned boolean DEFAULT NULL
)
RETURNS public.workspace_sessions
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
DECLARE
  v_session public.workspace_sessions;
BEGIN
  PERFORM set_config('app.current_user_id', p_user_id, true);

  UPDATE public.workspace_sessions
  SET is_pinned = COALESCE(p_pinned, NOT is_pinned)
  WHERE id = p_session_id
    AND user_id = p_user_id
  RETURNING * INTO v_session;

  RETURN v_session;
END;
$$;

-- Naive ILIKE search over title + message content. Returns the matching
-- session row plus a small snippet so the palette can render preview text.
CREATE OR REPLACE FUNCTION public.workspace_search_chats(
  p_user_id text,
  p_query text,
  p_limit integer DEFAULT 20
)
RETURNS TABLE (
  id uuid,
  title text,
  workspace_mode text,
  is_pinned boolean,
  updated_at timestamptz,
  snippet text
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
DECLARE
  v_q text;
BEGIN
  PERFORM set_config('app.current_user_id', p_user_id, true);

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

GRANT EXECUTE ON FUNCTION public.workspace_save_message(text, uuid, text, text, jsonb, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.workspace_toggle_session_pin(text, uuid, boolean) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.workspace_search_chats(text, text, integer) TO anon, authenticated;
