DROP FUNCTION IF EXISTS public.get_case_workspace_bundle(uuid);

CREATE OR REPLACE FUNCTION public.get_case_workspace_bundle(p_case_id uuid, p_user_id text DEFAULT NULL::text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_case public.service_cases;
  v_actor text;
BEGIN
  BEGIN
    v_actor := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), NULLIF(p_user_id, ''));
  EXCEPTION WHEN OTHERS THEN
    v_actor := NULLIF(p_user_id, '');
  END;

  SELECT * INTO v_case FROM public.service_cases WHERE id = p_case_id;

  IF v_case.id IS NULL THEN
    RAISE EXCEPTION 'Case not found';
  END IF;

  IF v_actor IS NULL OR NOT public.autonomy_user_is_org_member(v_actor, v_case.organization_id) THEN
    RAISE EXCEPTION 'Not authorised to view this case';
  END IF;

  RETURN jsonb_build_object(
    'case', to_jsonb(v_case),
    'caseType', (SELECT to_jsonb(ct) FROM public.case_types ct WHERE ct.id = v_case.case_type_id),
    'caseTypeVersion', (SELECT to_jsonb(ctv) FROM public.case_type_versions ctv WHERE ctv.id = v_case.case_type_version_id),
    'notes', coalesce((SELECT jsonb_agg(to_jsonb(n) ORDER BY n.created_at DESC) FROM public.case_notes n WHERE n.case_id = v_case.id), '[]'::jsonb),
    'events', coalesce((SELECT jsonb_agg(to_jsonb(e) ORDER BY e.created_at DESC) FROM public.case_events e WHERE e.case_id = v_case.id), '[]'::jsonb),
    'tasks', coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY CASE WHEN t.status IN ('open','assigned','in_review') THEN 0 ELSE 1 END, t.created_at DESC) FROM public.case_tasks t WHERE t.case_id = v_case.id), '[]'::jsonb),
    'deadlines', coalesce((SELECT jsonb_agg(to_jsonb(d) ORDER BY d.due_at) FROM public.case_deadlines d WHERE d.case_id = v_case.id), '[]'::jsonb),
    'evidence', coalesce((SELECT jsonb_agg(to_jsonb(ev) ORDER BY ev.created_at DESC) FROM public.case_evidence_links ev WHERE ev.case_id = v_case.id), '[]'::jsonb),
    'executions', coalesce((SELECT jsonb_agg(jsonb_build_object('link', to_jsonb(l), 'execution', to_jsonb(se), 'starName', sd.name) ORDER BY l.created_at DESC)
      FROM public.case_execution_links l
      JOIN public.star_executions se ON se.id = l.execution_id
      LEFT JOIN public.star_definitions sd ON sd.id = se.star_id
      WHERE l.case_id = v_case.id), '[]'::jsonb),
    'conversations', coalesce((SELECT jsonb_agg(to_jsonb(cl) ORDER BY cl.created_at DESC) FROM public.case_conversation_links cl WHERE cl.case_id = v_case.id), '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_case_workspace_bundle(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_case_workspace_bundle(uuid, text) TO anon, authenticated, service_role;