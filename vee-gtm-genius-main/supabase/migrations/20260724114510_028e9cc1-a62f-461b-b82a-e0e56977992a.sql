CREATE OR REPLACE FUNCTION public.delete_policy_pack(
  p_policy_pack_id uuid,
  p_user_id text
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_service_area uuid;
  v_status text;
BEGIN
  SELECT service_area_id, status INTO v_service_area, v_status
  FROM public.policy_packs WHERE id = p_policy_pack_id;

  IF v_service_area IS NULL THEN
    RAISE EXCEPTION 'Policy pack not found';
  END IF;

  PERFORM public._policy_pack_assert_member(v_service_area, p_user_id);

  IF v_status = 'published' THEN
    RAISE EXCEPTION 'Cannot delete a published policy pack. Retire it first.';
  END IF;

  DELETE FROM public.policy_pack_documents WHERE policy_pack_id = p_policy_pack_id;
  DELETE FROM public.policy_packs WHERE id = p_policy_pack_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.delete_policy_pack(uuid, text) TO authenticated, anon, service_role;