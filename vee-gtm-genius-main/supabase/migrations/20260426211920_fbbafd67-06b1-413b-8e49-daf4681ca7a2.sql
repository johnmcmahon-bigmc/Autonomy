CREATE OR REPLACE FUNCTION public.workspace_delete_session(
  p_user_id text,
  p_session_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM set_config('app.current_user_id', p_user_id, true);

  DELETE FROM public.workspace_messages
  WHERE session_id = p_session_id
    AND EXISTS (
      SELECT 1 FROM public.workspace_sessions ws
      WHERE ws.id = p_session_id AND ws.user_id = p_user_id
    );

  DELETE FROM public.workspace_sessions
  WHERE id = p_session_id
    AND user_id = p_user_id;

  RETURN FOUND;
END;
$$;

GRANT EXECUTE ON FUNCTION public.workspace_delete_session(text, uuid) TO anon, authenticated;