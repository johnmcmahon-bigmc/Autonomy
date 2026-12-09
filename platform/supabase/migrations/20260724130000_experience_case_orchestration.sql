-- PRD 05: durable links between citizen conversations, procedure executions and cases.
-- Depends on the generic case core migration.

CREATE TABLE IF NOT EXISTS public.case_conversation_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES public.service_cases(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.conversation_sessions(id) ON DELETE CASCADE,
  task_id uuid REFERENCES public.conversation_tasks(id) ON DELETE SET NULL,
  relationship text NOT NULL DEFAULT 'originated'
    CHECK (relationship IN ('originated','updated','status_enquiry','evidence_added')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(case_id, session_id, relationship)
);
CREATE INDEX IF NOT EXISTS idx_case_conversation_links_session
  ON public.case_conversation_links(session_id, created_at DESC);

ALTER TABLE public.case_conversation_links ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS case_conversation_links_service_bypass ON public.case_conversation_links;
CREATE POLICY case_conversation_links_service_bypass ON public.case_conversation_links
  FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY case_conversation_links_anon_select ON public.case_conversation_links
  FOR SELECT TO anon
  USING (case_id IN (
    SELECT id FROM public.service_cases
    WHERE public.is_current_user_org_member(organization_id)
  ));

CREATE OR REPLACE FUNCTION public.link_case_conversation(
  p_case_id uuid,
  p_session_id uuid,
  p_task_id uuid DEFAULT NULL,
  p_relationship text DEFAULT 'originated'
)
RETURNS public.case_conversation_links
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_link public.case_conversation_links;
BEGIN
  INSERT INTO public.case_conversation_links(case_id, session_id, task_id, relationship)
  VALUES (p_case_id, p_session_id, p_task_id, p_relationship)
  ON CONFLICT(case_id, session_id, relationship)
  DO UPDATE SET task_id = coalesce(EXCLUDED.task_id, public.case_conversation_links.task_id)
  RETURNING * INTO v_link;
  RETURN v_link;
END;
$$;

CREATE OR REPLACE FUNCTION public.link_case_to_originating_conversation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_task record;
BEGIN
  SELECT id, session_id INTO v_task
  FROM public.conversation_tasks
  WHERE star_execution_id = NEW.execution_id
  ORDER BY created_at
  LIMIT 1;

  IF v_task.id IS NOT NULL THEN
    INSERT INTO public.case_conversation_links(case_id, session_id, task_id, relationship)
    VALUES (NEW.case_id, v_task.session_id, v_task.id, 'originated')
    ON CONFLICT(case_id, session_id, relationship)
    DO UPDATE SET task_id = EXCLUDED.task_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS link_case_execution_to_conversation ON public.case_execution_links;
CREATE TRIGGER link_case_execution_to_conversation
  AFTER INSERT OR UPDATE OF execution_id ON public.case_execution_links
  FOR EACH ROW EXECUTE FUNCTION public.link_case_to_originating_conversation();

CREATE OR REPLACE FUNCTION public.case_reference_for_execution(p_execution_id uuid)
RETURNS TABLE(
  case_id uuid,
  reference text,
  title text,
  status_key text,
  case_type_id uuid,
  relationship text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.id, c.reference, c.title, c.status_key, c.case_type_id, l.relationship
  FROM public.case_execution_links l
  JOIN public.service_cases c ON c.id = l.case_id
  WHERE l.execution_id = p_execution_id
  ORDER BY CASE l.relationship WHEN 'created' THEN 0 WHEN 'primary' THEN 1 ELSE 2 END, l.created_at
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.link_case_conversation(uuid,uuid,uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.case_reference_for_execution(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.link_case_conversation(uuid,uuid,uuid,text) TO anon, service_role;
GRANT EXECUTE ON FUNCTION public.case_reference_for_execution(uuid) TO anon, service_role;
