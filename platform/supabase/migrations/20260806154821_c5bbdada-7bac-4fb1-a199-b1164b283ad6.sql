CREATE OR REPLACE FUNCTION public.delete_autonomy_service(p_service_id uuid, p_user_id text DEFAULT NULL::text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_existing public.autonomy_services;
BEGIN
  SELECT * INTO v_existing FROM public.autonomy_services WHERE id = p_service_id;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF NOT public.is_autonomy_service_member(v_existing.organization_id, v_user_id) THEN
    RAISE EXCEPTION 'User is not permitted to delete this service' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.autonomy_services WHERE id = p_service_id;
  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.delete_autonomy_service(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_autonomy_service(uuid, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.delete_autonomy_service(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_autonomy_service(uuid, text) TO service_role;