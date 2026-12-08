
-- Fix RLS context: fall back to auth.uid() when app.current_user_id is not set
CREATE OR REPLACE FUNCTION public.get_current_clerk_user_id()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    current_setting('app.current_user_id', true),
    (auth.uid())::text
  );
$function$;
