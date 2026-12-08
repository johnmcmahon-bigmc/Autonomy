CREATE OR REPLACE FUNCTION public.list_policy_pack_controls(p_policy_pack_id uuid, p_user_id text)
 RETURNS TABLE(id uuid, policy_pack_id uuid, control_key text, statement_type text, statement text, target_decisions text[], conditions jsonb, required_facts text[], result jsonb, severity text, on_violation text, source_refs jsonb, rationale text, owner_role text, effective_from date, effective_to date, status text, origin text, approved_by text, approved_at timestamp with time zone, created_by text, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_area UUID;
BEGIN
  SELECT pp.service_area_id INTO v_area FROM public.policy_packs pp WHERE pp.id = p_policy_pack_id;
  IF v_area IS NULL THEN RAISE EXCEPTION 'Policy pack not found' USING ERRCODE = '42704'; END IF;
  PERFORM public._policy_pack_assert_member(v_area, p_user_id);

  RETURN QUERY
  SELECT c.id, c.policy_pack_id, c.control_key, c.statement_type, c.statement,
         c.target_decisions, c.conditions, c.required_facts, c.result,
         c.severity, c.on_violation, c.source_refs, c.rationale, c.owner_role,
         c.effective_from, c.effective_to, c.status, c.origin,
         c.approved_by, c.approved_at, c.created_by, c.created_at, c.updated_at
  FROM public.policy_pack_controls c
  WHERE c.policy_pack_id = p_policy_pack_id
  ORDER BY
    CASE c.statement_type WHEN 'must' THEN 1 WHEN 'must_not' THEN 2 ELSE 3 END,
    c.created_at;
END;
$function$;