CREATE OR REPLACE FUNCTION public.is_service_role_request()
RETURNS boolean
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_role text;
BEGIN
  -- Direct database roles (service key via PostgREST, migrations, admin tooling)
  IF current_user IN ('service_role', 'postgres', 'supabase_admin') THEN
    RETURN true;
  END IF;

  -- Legacy GUC form
  v_role := coalesce(current_setting('request.jwt.claim.role', true), '');
  IF v_role = 'service_role' THEN
    RETURN true;
  END IF;

  -- Current GUC form (full claims JSON)
  BEGIN
    v_role := coalesce((current_setting('request.jwt.claims', true))::json ->> 'role', '');
  EXCEPTION WHEN others THEN
    v_role := '';
  END;

  RETURN v_role = 'service_role';
END;
$function$;