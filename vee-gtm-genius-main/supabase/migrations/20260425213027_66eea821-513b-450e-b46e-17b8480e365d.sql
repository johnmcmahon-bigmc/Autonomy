-- Workspace chat history RPCs
-- These helpers set the Clerk user context inside the same database transaction
-- as the workspace history operation, so RLS can correctly see the user.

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
  ORDER BY ws.updated_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 20), 1), 100);
END;
$$;

CREATE OR REPLACE FUNCTION public.workspace_create_session(
  p_user_id text,
  p_title text DEFAULT 'New Chat',
  p_workspace_mode text DEFAULT 'chat',
  p_organization_id uuid DEFAULT NULL,
  p_star_id uuid DEFAULT NULL,
  p_canvas_data jsonb DEFAULT NULL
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

  INSERT INTO public.workspace_sessions (
    user_id,
    title,
    workspace_mode,
    organization_id,
    star_id,
    canvas_data
  ) VALUES (
    p_user_id,
    COALESCE(NULLIF(btrim(p_title), ''), 'New Chat'),
    COALESCE(NULLIF(btrim(p_workspace_mode), ''), 'chat'),
    p_organization_id,
    p_star_id,
    p_canvas_data
  )
  RETURNING * INTO v_session;

  RETURN v_session;
END;
$$;

CREATE OR REPLACE FUNCTION public.workspace_save_message(
  p_user_id text,
  p_session_id uuid,
  p_role text,
  p_content text,
  p_tool_calls jsonb DEFAULT NULL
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
    tool_calls
  ) VALUES (
    p_session_id,
    p_role,
    COALESCE(p_content, ''),
    p_tool_calls
  )
  RETURNING * INTO v_message;

  UPDATE public.workspace_sessions
  SET updated_at = now()
  WHERE id = p_session_id
    AND user_id = p_user_id;

  RETURN v_message;
END;
$$;

CREATE OR REPLACE FUNCTION public.workspace_load_messages(
  p_user_id text,
  p_session_id uuid
)
RETURNS SETOF public.workspace_messages
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM set_config('app.current_user_id', p_user_id, true);

  RETURN QUERY
  SELECT wm.*
  FROM public.workspace_messages wm
  WHERE wm.session_id = p_session_id
  ORDER BY wm.created_at ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.workspace_update_session_title(
  p_user_id text,
  p_session_id uuid,
  p_title text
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
  SET title = COALESCE(NULLIF(btrim(p_title), ''), title),
      updated_at = now()
  WHERE id = p_session_id
    AND user_id = p_user_id
  RETURNING * INTO v_session;

  RETURN v_session;
END;
$$;

GRANT EXECUTE ON FUNCTION public.workspace_list_sessions(text, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.workspace_create_session(text, text, text, uuid, uuid, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.workspace_save_message(text, uuid, text, text, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.workspace_load_messages(text, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.workspace_update_session_title(text, uuid, text) TO anon, authenticated;