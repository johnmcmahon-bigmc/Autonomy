-- ─────────────────────────────────────────────────────────────────────────────
-- Workspace chat: apps_used + agent opportunity detection (Phase 2)
-- ─────────────────────────────────────────────────────────────────────────────
-- Two Phase-2 enhancements that share a migration because they share the
-- same parsing helper:
--
--   • apps_used text[] on workspace_sessions
--       Denormalised list of integration names this thread has touched
--       (HubSpot, Salesforce, Notion …). Sourced from workspace_messages
--       .tool_calls JSONB, but materialised on the parent so list
--       rendering doesn't need a per-row join. Drives the integration
--       icons on every chat card (Pinned, Enriched row, Featured hero).
--
--   • workspace_agent_opportunities(p_user_id)
--       Returns up to 3 sessions that look like they should become an
--       agent. Heuristic, not ML: themes that repeat across sessions
--       (same first significant word in the title), or single threads
--       with a high message count, are surfaced. The static "Turn a
--       thread into an agent" CTA on the page becomes data-driven.
-- ─────────────────────────────────────────────────────────────────────────────

-- ── 1. Helper: extract integration names from a tool_calls JSONB blob ──────
-- The chat layer stores tool calls under various shapes (Anthropic tool_use
-- blocks, OpenAI function calls, Vee internal action chains). All of them
-- expose a `name` string somewhere. We scan that name for known integration
-- prefixes / substrings and return the canonical display name. Deduplicated
-- via DISTINCT in the caller — this function returns one row per match.
DROP FUNCTION IF EXISTS public.workspace_extract_apps(jsonb);

CREATE OR REPLACE FUNCTION public.workspace_extract_apps(p_tool_calls jsonb)
RETURNS text[]
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_result text[] := ARRAY[]::text[];
  v_call jsonb;
  v_name text;
  v_lower text;
BEGIN
  IF p_tool_calls IS NULL OR jsonb_typeof(p_tool_calls) <> 'array' THEN
    RETURN v_result;
  END IF;

  FOR v_call IN SELECT * FROM jsonb_array_elements(p_tool_calls) LOOP
    -- Most shapes use top-level "name". Anthropic tool_use blocks use the
    -- same. Some Vee action chains nest under .tool.name — try both.
    v_name := COALESCE(
      v_call->>'name',
      v_call->'tool'->>'name',
      v_call->'function'->>'name'
    );
    IF v_name IS NULL THEN CONTINUE; END IF;

    v_lower := lower(v_name);

    -- Map by substring match. Order matters when one name is a prefix
    -- of another (e.g. 'hubspot_marketing' must beat 'hubspot').
    IF v_lower LIKE '%hubspot_sales%' THEN v_result := array_append(v_result, 'HubSpot Sales');
    ELSIF v_lower LIKE '%hubspot_marketing%' THEN v_result := array_append(v_result, 'HubSpot Marketing');
    ELSIF v_lower LIKE '%hubspot_service%' THEN v_result := array_append(v_result, 'HubSpot Service');
    ELSIF v_lower LIKE '%hubspot%' THEN v_result := array_append(v_result, 'HubSpot');
    ELSIF v_lower LIKE '%salesforce%' THEN v_result := array_append(v_result, 'Salesforce');
    ELSIF v_lower LIKE '%pipedrive%' THEN v_result := array_append(v_result, 'Pipedrive');
    ELSIF v_lower LIKE '%notion%' THEN v_result := array_append(v_result, 'Notion');
    ELSIF v_lower LIKE '%slack%' THEN v_result := array_append(v_result, 'Slack');
    ELSIF v_lower LIKE '%linear%' THEN v_result := array_append(v_result, 'Linear');
    ELSIF v_lower LIKE '%jira%' THEN v_result := array_append(v_result, 'Jira');
    ELSIF v_lower LIKE '%zendesk%' THEN v_result := array_append(v_result, 'Zendesk');
    ELSIF v_lower LIKE '%intercom%' THEN v_result := array_append(v_result, 'Intercom');
    ELSIF v_lower LIKE '%stripe%' THEN v_result := array_append(v_result, 'Stripe');
    ELSIF v_lower LIKE '%gong%' THEN v_result := array_append(v_result, 'Gong');
    ELSIF v_lower LIKE '%apollo%' THEN v_result := array_append(v_result, 'Apollo');
    ELSIF v_lower LIKE '%zoominfo%' THEN v_result := array_append(v_result, 'ZoomInfo');
    ELSIF v_lower LIKE '%clay%' THEN v_result := array_append(v_result, 'Clay');
    ELSIF v_lower LIKE '%productboard%' THEN v_result := array_append(v_result, 'Productboard');
    ELSIF v_lower LIKE '%confluence%' THEN v_result := array_append(v_result, 'Confluence');
    ELSIF v_lower LIKE '%github%' THEN v_result := array_append(v_result, 'GitHub');
    ELSIF v_lower LIKE '%gmail%' OR v_lower LIKE '%email_send%' THEN v_result := array_append(v_result, 'Email');
    ELSIF v_lower LIKE '%google_calendar%' OR v_lower LIKE '%gcal%' THEN v_result := array_append(v_result, 'Google Calendar');
    ELSIF v_lower LIKE '%outlook%' THEN v_result := array_append(v_result, 'Outlook');
    ELSIF v_lower LIKE '%teams%' THEN v_result := array_append(v_result, 'MS Teams');
    ELSIF v_lower LIKE '%marketo%' THEN v_result := array_append(v_result, 'Marketo');
    ELSIF v_lower LIKE '%amplitude%' THEN v_result := array_append(v_result, 'Amplitude');
    ELSIF v_lower LIKE '%pendo%' THEN v_result := array_append(v_result, 'Pendo');
    ELSIF v_lower LIKE '%gainsight%' THEN v_result := array_append(v_result, 'Gainsight');
    ELSIF v_lower LIKE '%segment%' THEN v_result := array_append(v_result, 'Segment');
    ELSIF v_lower LIKE '%heygen%' THEN v_result := array_append(v_result, 'HeyGen');
    ELSIF v_lower LIKE '%linkedin%' THEN v_result := array_append(v_result, 'LinkedIn');
    END IF;
  END LOOP;

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.workspace_extract_apps(jsonb)
  TO anon, authenticated, service_role;

-- ── 2. Schema: apps_used column + GIN index for array containment queries ──
ALTER TABLE public.workspace_sessions
  ADD COLUMN IF NOT EXISTS apps_used text[] NOT NULL DEFAULT ARRAY[]::text[];

CREATE INDEX IF NOT EXISTS idx_workspace_sessions_apps_used
  ON public.workspace_sessions USING GIN (apps_used);

-- ── 3. Backfill apps_used from existing message tool_calls ─────────────────
-- One-shot: aggregate distinct apps per session and stamp the parent.
UPDATE public.workspace_sessions ws
SET apps_used = sub.apps
FROM (
  SELECT
    wm.session_id,
    ARRAY(
      SELECT DISTINCT app
      FROM workspace_messages wm2,
           LATERAL unnest(public.workspace_extract_apps(wm2.tool_calls)) AS app
      WHERE wm2.session_id = wm.session_id
        AND wm2.tool_calls IS NOT NULL
    ) AS apps
  FROM public.workspace_messages wm
  WHERE wm.tool_calls IS NOT NULL
  GROUP BY wm.session_id
) sub
WHERE ws.id = sub.session_id
  AND array_length(sub.apps, 1) > 0;

-- ── 4. Replace workspace_save_message to maintain apps_used ────────────────
-- Builds on the previous version (which already maintains message_count
-- and latest_answer_preview). On every save, we extract integrations from
-- the new message's tool_calls and union them into the parent's apps_used
-- (no duplicates).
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
  v_new_apps text[];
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

  IF p_role = 'assistant' AND p_content IS NOT NULL AND length(trim(p_content)) > 0 THEN
    v_preview := substring(p_content from 1 for 160);
  END IF;

  -- Extract integrations from this message's tool_calls; the UPDATE below
  -- unions them into apps_used so the parent session reflects every app
  -- the thread has touched.
  v_new_apps := public.workspace_extract_apps(p_tool_calls);

  UPDATE public.workspace_sessions
     SET updated_at = now(),
         message_count = message_count + 1,
         latest_answer_preview = COALESCE(v_preview, latest_answer_preview),
         apps_used = (
           SELECT ARRAY(
             SELECT DISTINCT a
             FROM unnest(apps_used || v_new_apps) AS a
             WHERE a IS NOT NULL
           )
         )
   WHERE id = p_session_id
     AND user_id = p_user_id;

  RETURN v_message;
END;
$$;

GRANT EXECUTE ON FUNCTION public.workspace_save_message(text, uuid, text, text, jsonb, jsonb)
  TO anon, authenticated, service_role;

-- ── 5. workspace_list_sessions auto-includes apps_used ────────────────────
-- The list RPC is `RETURNS SETOF workspace_sessions`, so the new column is
-- picked up without redefining the function. No-op here, just a note for
-- future-me.

-- ── 6. workspace_agent_opportunities — repeat-detection for the CTA ───────
-- Heuristic: a thread is an "agent opportunity" if it either repeats
-- (same first significant title word ≥4 chars across multiple sessions)
-- or it's a single long-running thread (≥8 messages, touched in 14d).
-- Returns up to 3 ranked by similar_count desc, then message_count desc.
DROP FUNCTION IF EXISTS public.workspace_agent_opportunities(text);

CREATE OR REPLACE FUNCTION public.workspace_agent_opportunities(p_user_id text)
RETURNS TABLE (
  session_id            uuid,
  title                 text,
  message_count         integer,
  similar_session_count integer,
  preview               text,
  apps_used             text[],
  reason                text,
  confidence            text,
  updated_at            timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
  WITH user_sessions AS (
    -- Strip non-alpha chars then take the first word ≥4 chars as the
    -- "theme" — short common words (the/and/in/why) are excluded so
    -- "Why are deals stuck?" themes on `deals`, not `why`.
    SELECT
      ws.id,
      ws.title,
      COALESCE(ws.message_count, 0) AS msg_count,
      ws.latest_answer_preview,
      COALESCE(ws.apps_used, ARRAY[]::text[]) AS used_apps,
      ws.updated_at,
      lower((
        SELECT w
        FROM regexp_split_to_table(
          regexp_replace(ws.title, '[^a-zA-Z ]', '', 'g'),
          '\s+'
        ) AS w
        WHERE length(w) >= 4
        LIMIT 1
      )) AS theme_word
    FROM public.workspace_sessions ws
    WHERE ws.user_id = p_user_id
  ),
  themed AS (
    SELECT
      s1.id,
      s1.title,
      s1.msg_count,
      s1.latest_answer_preview,
      s1.used_apps,
      s1.updated_at,
      s1.theme_word,
      (
        SELECT COUNT(*)::int
        FROM user_sessions s2
        WHERE s2.theme_word = s1.theme_word
          AND s2.theme_word IS NOT NULL
          AND s2.id <> s1.id
      ) AS similar_count
    FROM user_sessions s1
  )
  SELECT
    id,
    title,
    msg_count,
    similar_count,
    latest_answer_preview,
    used_apps,
    CASE
      WHEN similar_count >= 2
        THEN 'Asked similar questions ' || (similar_count + 1)::text || ' times'
      WHEN similar_count = 1
        THEN 'Asked twice — automate to skip the re-ask'
      WHEN msg_count >= 12
        THEN 'Long-running thread (' || msg_count::text || ' messages)'
      ELSE 'Active thread worth automating'
    END AS reason,
    CASE
      WHEN similar_count >= 2 OR msg_count >= 15 THEN 'high'
      WHEN similar_count = 1 OR msg_count >= 8 THEN 'medium'
      ELSE 'low'
    END AS confidence,
    updated_at
  FROM themed
  WHERE similar_count >= 1 OR msg_count >= 8
  ORDER BY similar_count DESC, msg_count DESC, updated_at DESC
  LIMIT 3;
$$;

GRANT EXECUTE ON FUNCTION public.workspace_agent_opportunities(text)
  TO anon, authenticated, service_role;
