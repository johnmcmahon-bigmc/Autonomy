CREATE OR REPLACE FUNCTION public.enforce_trusted_case_actor()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_type text;
BEGIN
  IF TG_TABLE_NAME = 'service_cases' THEN
    v_actor_type := NEW.created_by_actor_type;
  ELSIF TG_TABLE_NAME = 'case_notes' THEN
    v_actor_type := NEW.actor_type;
  ELSIF TG_TABLE_NAME = 'case_events' THEN
    v_actor_type := NEW.actor_type;
  ELSIF TG_TABLE_NAME = 'case_evidence_links' THEN
    v_actor_type := NEW.created_by_actor_type;
  ELSIF TG_TABLE_NAME = 'case_tasks' THEN
    v_actor_type := NEW.created_by_actor_type;
  ELSE
    v_actor_type := 'user';
  END IF;

  IF v_actor_type IN ('agent','system','migration')
     AND NOT public.is_service_role_request() THEN
    RAISE EXCEPTION 'Trusted case actor type % requires a service-role request', v_actor_type;
  END IF;
  RETURN NEW;
END;
$$;