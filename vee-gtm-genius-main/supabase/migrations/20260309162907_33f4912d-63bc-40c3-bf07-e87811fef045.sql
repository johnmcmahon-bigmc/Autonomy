
-- Fix set_clerk_user_context to use transaction-local config (true) instead of session-level (false)
-- Session-level config persists across pooled connections, causing RLS context leaks
CREATE OR REPLACE FUNCTION public.set_current_clerk_user_id(user_id text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT set_config('app.current_user_id', user_id, true);
$function$;

-- Also fix if there's a set_clerk_user_context function
CREATE OR REPLACE FUNCTION public.set_clerk_user_context(p_user_id text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM set_config('app.current_user_id', p_user_id, true);
END;
$function$;
