-- ─────────────────────────────────────────────────────────────────────────────
-- Workspace chat metrics: message_count + latest_answer_preview
-- ─────────────────────────────────────────────────────────────────────────────
-- The redesigned My Chats page needs richer per-session metadata than the
-- current schema exposes. The two highest-leverage additions:
--
--   • message_count           — required by every enriched card design
--                               (pinned cards, recent chat rows, hero stats)
--   • latest_answer_preview   — required by the recent-chats list to show
--                               a one-line answer summary instead of just a
--                               timestamp
--
-- Both are denormalised onto workspace_sessions and maintained by the
-- workspace_save_message RPC. This avoids per-row joins on every list
-- query and keeps the existing list/search RPCs cheap.
--
-- Also adds workspace_chat_stats for the new Chat Insights panel.
-- ─────────────────────────────────────────────────────────────────────────────

-- ── 1. Schema additions ────────────────────────────────────────────────────
ALTER TABLE public.workspace_sessions
  ADD COLUMN IF NOT EXISTS message_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS latest_answer_preview text;

-- ── 2. Backfill from existing messages ─────────────────────────────────────
-- One-shot UPDATE: count messages per session and extract the most recent
-- assistant reply (160 chars) for each session that has at least one.
UPDATE public.workspace_sessions ws
SET message_count = sub.cnt
FROM (
  SELECT session_id, COUNT(*)::int AS cnt
  FROM public.workspace_messages
  GROUP BY session_id
) sub
WHERE ws.id = sub.session_id;

UPDATE public.workspace_sessions ws
SET latest_answer_preview = sub.preview
FROM (
  SELECT DISTINCT ON (session_id)
    session_id,
    substring(content from 1 for 160) AS preview
  FROM public.workspace_messages
  WHERE role = 'assistant'
    AND content IS NOT NULL
    AND length(trim(content)) > 0
  ORDER BY session_id, created_at DESC
) sub
WHERE ws.id = sub.session_id;

-- ── 3. Replace workspace_save_message to maintain the new fields ──────────
-- The previous version only updated `updated_at` on the parent session.
-- Now also: increment message_count, and if role='assistant' update the
-- preview to the new content (truncated to 160 chars). The preview is only
-- updated for non-empty assistant content so streaming placeholder rows
-- don't blank out a real reply.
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
  v_preview text;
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

  -- Truncate preview to 160 chars; only update for non-empty assistant
  -- replies so a streaming placeholder doesn't overwrite a real answer.
  IF p_role = 'assistant' AND p_content IS NOT NULL AND length(trim(p_content)) > 0 THEN
    v_preview := substring(p_content from 1 for 160);
  END IF;

  UPDATE public.workspace_sessions
     SET updated_at = now(),
         message_count = message_count + 1,
         latest_answer_preview = COALESCE(v_preview, latest_answer_preview)
   WHERE id = p_session_id
     AND user_id = p_user_id;

  RETURN v_message;
END;
$$;

GRANT EXECUTE ON FUNCTION public.workspace_save_message(text, uuid, text, text, jsonb, jsonb)
  TO anon, authenticated, service_role;

-- ── 4. Replace workspace_delete_session to keep counts consistent ─────────
-- Hard delete already cascades messages, but no count maintenance was
-- needed before. We leave the cascade as-is — new column lives on
-- workspace_sessions which the DELETE removes outright.

-- ── 5. workspace_chat_stats — aggregate metrics for the Insights panel ────
-- Returns a single row with all metrics the insights panel needs. Computed
-- against the user's sessions and messages over the last 7 days, with
-- delta-vs-prior-week for the "this week" stats.
DROP FUNCTION IF EXISTS public.workspace_chat_stats(text);

CREATE OR REPLACE FUNCTION public.workspace_chat_stats(p_user_id text)
RETURNS TABLE (
  chats_total              integer,
  pinned_count             integer,
  chats_this_week          integer,
  chats_last_week          integer,
  messages_this_week       integer,
  messages_last_week       integer,
  most_active_session_id   uuid,
  most_active_session_msgs integer,
  hourly_messages_24h      integer[]
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
DECLARE
  v_now              timestamptz := now();
  v_week_start       timestamptz := v_now - interval '7 days';
  v_prev_week_start  timestamptz := v_now - interval '14 days';
  v_24h_start        timestamptz := v_now - interval '24 hours';
  v_hourly           integer[] := ARRAY[]::integer[];
  v_hour_idx         integer;
  v_hour_count       integer;
BEGIN
  IF p_user_id IS NULL OR length(trim(p_user_id)) = 0 THEN
    RETURN;
  END IF;

  -- Build the 24-bucket hourly array (oldest → newest) for the sparkline.
  -- Each bucket counts messages in sessions owned by p_user_id.
  FOR v_hour_idx IN 0..23 LOOP
    SELECT COUNT(*)::int INTO v_hour_count
    FROM public.workspace_messages wm
    JOIN public.workspace_sessions ws ON ws.id = wm.session_id
    WHERE ws.user_id = p_user_id
      AND wm.created_at >= v_now - ((24 - v_hour_idx) || ' hours')::interval
      AND wm.created_at <  v_now - ((23 - v_hour_idx) || ' hours')::interval;
    v_hourly := v_hourly || v_hour_count;
  END LOOP;

  RETURN QUERY
  SELECT
    -- chats_total
    (SELECT COUNT(*)::int FROM public.workspace_sessions ws
      WHERE ws.user_id = p_user_id),
    -- pinned_count
    (SELECT COUNT(*)::int FROM public.workspace_sessions ws
      WHERE ws.user_id = p_user_id AND ws.is_pinned = true),
    -- chats_this_week (sessions touched in last 7 days)
    (SELECT COUNT(*)::int FROM public.workspace_sessions ws
      WHERE ws.user_id = p_user_id AND ws.updated_at >= v_week_start),
    -- chats_last_week (sessions touched in the prior 7-day window)
    (SELECT COUNT(*)::int FROM public.workspace_sessions ws
      WHERE ws.user_id = p_user_id
        AND ws.updated_at >= v_prev_week_start
        AND ws.updated_at <  v_week_start),
    -- messages_this_week
    (SELECT COUNT(*)::int FROM public.workspace_messages wm
      JOIN public.workspace_sessions ws ON ws.id = wm.session_id
      WHERE ws.user_id = p_user_id AND wm.created_at >= v_week_start),
    -- messages_last_week
    (SELECT COUNT(*)::int FROM public.workspace_messages wm
      JOIN public.workspace_sessions ws ON ws.id = wm.session_id
      WHERE ws.user_id = p_user_id
        AND wm.created_at >= v_prev_week_start
        AND wm.created_at <  v_week_start),
    -- most_active_session_id (session with most messages in last 7 days)
    (SELECT ws.id FROM public.workspace_sessions ws
      WHERE ws.user_id = p_user_id
        AND ws.updated_at >= v_week_start
      ORDER BY ws.message_count DESC, ws.updated_at DESC
      LIMIT 1),
    -- most_active_session_msgs
    (SELECT ws.message_count FROM public.workspace_sessions ws
      WHERE ws.user_id = p_user_id
        AND ws.updated_at >= v_week_start
      ORDER BY ws.message_count DESC, ws.updated_at DESC
      LIMIT 1),
    -- hourly_messages_24h
    v_hourly;
END;
$$;

GRANT EXECUTE ON FUNCTION public.workspace_chat_stats(text)
  TO anon, authenticated, service_role;
