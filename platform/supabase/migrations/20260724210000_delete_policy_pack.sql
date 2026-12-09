-- Allow deleting a policy pack outright (not just retiring it). Train's
-- Policy Packs list has no way to clear out draft/retired clutter today —
-- only retire (which just flips status, the row stays forever). The active
-- pack can never be deleted (it must be retired or replaced by publishing a
-- different pack first, same guard `publish_policy_pack` already relies on),
-- protecting the live runtime it may be feeding.
--
-- policy_pack_documents and policy_pack_controls both cascade on
-- policy_pack_id; service_decision_models.policy_pack_id is ON DELETE SET
-- NULL, so a pack's compiled model history survives deletion of the pack
-- that produced it.

CREATE OR REPLACE FUNCTION public.delete_policy_pack(
  p_policy_pack_id uuid,
  p_user_id text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE v_area uuid; v_is_active boolean;
BEGIN
  SELECT service_area_id, is_active INTO v_area, v_is_active
  FROM public.policy_packs WHERE id = p_policy_pack_id;
  IF v_area IS NULL THEN RAISE EXCEPTION 'Pack not found' USING ERRCODE = '42704'; END IF;
  PERFORM public._policy_pack_assert_member(v_area, p_user_id);
  IF v_is_active THEN
    RAISE EXCEPTION 'Cannot delete the active policy pack — retire it or publish a replacement first' USING ERRCODE = '55000';
  END IF;
  DELETE FROM public.policy_packs WHERE id = p_policy_pack_id;
END;
$$;
GRANT EXECUTE ON FUNCTION public.delete_policy_pack(uuid, text) TO anon, authenticated, service_role;
