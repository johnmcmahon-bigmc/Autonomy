CREATE OR REPLACE FUNCTION public.get_current_clerk_user_id()
RETURNS text
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_jwt_sub text;
BEGIN
  BEGIN
    v_jwt_sub := nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'sub', '');
  EXCEPTION WHEN others THEN
    v_jwt_sub := NULL;
  END;

  IF v_jwt_sub IS NOT NULL THEN
    RETURN v_jwt_sub;
  END IF;

  RETURN nullif(current_setting('app.current_user_id', true), '');
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_clerk_user_context(p_user_id text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_jwt_sub text;
BEGIN
  IF p_user_id IS NULL OR length(trim(p_user_id)) = 0 THEN
    RAISE EXCEPTION 'A user identifier is required';
  END IF;

  BEGIN
    v_jwt_sub := nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'sub', '');
  EXCEPTION WHEN others THEN
    v_jwt_sub := NULL;
  END;

  IF v_jwt_sub IS NOT NULL AND v_jwt_sub <> p_user_id THEN
    RAISE EXCEPTION 'User context does not match the verified session';
  END IF;

  PERFORM set_config('app.current_user_id', p_user_id, false);
END;
$function$;