-- Defence in depth for the generic case command surface.
-- Agent, system and migration actor types are accepted only from a service-role
-- request. Browser clients must act as `user` and pass organisation membership
-- checks in the command functions.

CREATE OR REPLACE FUNCTION public.is_service_role_request()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role';
$$;
REVOKE ALL ON FUNCTION public.is_service_role_request() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_service_role_request() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.enforce_trusted_case_actor()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_type text;
BEGIN
  v_actor_type := CASE TG_TABLE_NAME
    WHEN 'service_cases' THEN NEW.created_by_actor_type
    WHEN 'case_notes' THEN NEW.actor_type
    WHEN 'case_events' THEN NEW.actor_type
    WHEN 'case_evidence_links' THEN NEW.created_by_actor_type
    WHEN 'case_tasks' THEN NEW.created_by_actor_type
    ELSE 'user'
  END;

  IF v_actor_type IN ('agent','system','migration')
     AND NOT public.is_service_role_request() THEN
    RAISE EXCEPTION 'Trusted case actor type % requires a service-role request', v_actor_type;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_trusted_case_actor ON public.service_cases;
CREATE TRIGGER enforce_trusted_case_actor
  BEFORE INSERT ON public.service_cases
  FOR EACH ROW EXECUTE FUNCTION public.enforce_trusted_case_actor();
DROP TRIGGER IF EXISTS enforce_trusted_note_actor ON public.case_notes;
CREATE TRIGGER enforce_trusted_note_actor
  BEFORE INSERT ON public.case_notes
  FOR EACH ROW EXECUTE FUNCTION public.enforce_trusted_case_actor();
DROP TRIGGER IF EXISTS enforce_trusted_event_actor ON public.case_events;
CREATE TRIGGER enforce_trusted_event_actor
  BEFORE INSERT ON public.case_events
  FOR EACH ROW EXECUTE FUNCTION public.enforce_trusted_case_actor();
DROP TRIGGER IF EXISTS enforce_trusted_evidence_actor ON public.case_evidence_links;
CREATE TRIGGER enforce_trusted_evidence_actor
  BEFORE INSERT ON public.case_evidence_links
  FOR EACH ROW EXECUTE FUNCTION public.enforce_trusted_case_actor();
DROP TRIGGER IF EXISTS enforce_trusted_task_actor ON public.case_tasks;
CREATE TRIGGER enforce_trusted_task_actor
  BEFORE INSERT ON public.case_tasks
  FOR EACH ROW EXECUTE FUNCTION public.enforce_trusted_case_actor();

-- Link commands remain available to authorised staff workflows, but a browser
-- may only link a case and execution from the same organisation. Trusted
-- runtimes use the same command with the service-role claim.
CREATE OR REPLACE FUNCTION public.link_service_case_execution(
  p_case_id uuid,
  p_execution_id uuid,
  p_relationship text DEFAULT 'related'
)
RETURNS public.case_execution_links
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_link public.case_execution_links;
  v_case_org uuid;
  v_execution_org uuid;
BEGIN
  SELECT organization_id INTO v_case_org
  FROM public.service_cases
  WHERE id = p_case_id;
  IF v_case_org IS NULL THEN RAISE EXCEPTION 'Case not found'; END IF;

  SELECT sd.organization_id INTO v_execution_org
  FROM public.star_executions se
  JOIN public.star_definitions sd ON sd.id = se.star_id
  WHERE se.id = p_execution_id;
  IF v_execution_org IS NULL THEN RAISE EXCEPTION 'Execution not found'; END IF;
  IF v_case_org <> v_execution_org THEN
    RAISE EXCEPTION 'Case and execution must belong to the same organisation';
  END IF;
  IF NOT public.is_service_role_request()
     AND NOT public.is_current_user_org_member(v_case_org) THEN
    RAISE EXCEPTION 'Not authorised for organisation';
  END IF;

  INSERT INTO public.case_execution_links(case_id,execution_id,relationship)
  VALUES(p_case_id,p_execution_id,p_relationship)
  ON CONFLICT(case_id,execution_id)
  DO UPDATE SET relationship=EXCLUDED.relationship
  RETURNING * INTO v_link;
  RETURN v_link;
END;
$$;
REVOKE ALL ON FUNCTION public.link_service_case_execution(uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.link_service_case_execution(uuid,uuid,text) TO anon, service_role;
