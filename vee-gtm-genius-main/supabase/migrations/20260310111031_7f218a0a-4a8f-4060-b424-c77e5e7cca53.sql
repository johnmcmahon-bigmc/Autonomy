
-- Fix privilege escalation: only trust app.current_user_id when the caller is service_role.
-- For anon/authenticated callers, the session variable cannot be trusted because
-- any user can call set_config('app.current_user_id', 'victim_id', false).
-- Service-role callers (edge functions) are trusted because they use the secret service role key.

CREATE OR REPLACE FUNCTION public.get_current_clerk_user_id()
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
DECLARE
  jwt_role text;
BEGIN
  -- Extract the role from the JWT claims set by Supabase on the request
  BEGIN
    jwt_role := (current_setting('request.jwt.claims', true)::jsonb ->> 'role');
  EXCEPTION WHEN OTHERS THEN
    jwt_role := NULL;
  END;

  -- Only trust the session variable when the caller is service_role
  -- (i.e., edge functions using SUPABASE_SERVICE_ROLE_KEY)
  IF jwt_role = 'service_role' THEN
    RETURN current_setting('app.current_user_id', true);
  END IF;

  -- For anon/authenticated callers, fall back to Supabase Auth identity only
  RETURN (auth.uid())::text;
END;
$$;

-- Also revoke direct execution of set_current_clerk_user_id from anon/authenticated
-- so they can't even attempt to set the session variable via this wrapper
REVOKE EXECUTE ON FUNCTION public.set_current_clerk_user_id(text) FROM anon, authenticated;
