-- ─────────────────────────────────────────────────────────────────────────────
-- Value Proposition write RPCs
-- ─────────────────────────────────────────────────────────────────────────────
-- The value_propositions RLS policies gate access via
-- get_current_clerk_user_id(), which reads app.current_user_id from
-- current_setting. Setting that config from the client in a separate RPC
-- (set_clerk_user_context) before a direct INSERT/UPDATE is unreliable on
-- pooled connections — the next statement may run on a different backend
-- where the config was never set, so the policy evaluates with NULL and
-- denies the row.
--
-- Mirror the personas / mission_elements pattern: bundle context-setting +
-- the write into a single SECURITY INVOKER function so both happen in one
-- transaction on one connection. Existing INSERT/UPDATE policies continue
-- to enforce product → portfolio → team membership.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.insert_value_proposition_with_rls(
  p_user_id          text,
  p_product_id       uuid,
  p_name             text,
  p_tagline          text DEFAULT NULL,
  p_description      text DEFAULT NULL,
  p_customer_pains   text[] DEFAULT '{}',
  p_customer_gains   text[] DEFAULT '{}',
  p_product_features text[] DEFAULT '{}',
  p_pain_relievers   text[] DEFAULT '{}',
  p_gain_creators    text[] DEFAULT '{}'
)
RETURNS public.value_propositions
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  inserted_row public.value_propositions;
BEGIN
  PERFORM set_config('app.current_user_id', p_user_id, true);

  INSERT INTO public.value_propositions (
    product_id, name, tagline, description,
    customer_pains, customer_gains, product_features,
    pain_relievers, gain_creators
  )
  VALUES (
    p_product_id, p_name, p_tagline, p_description,
    p_customer_pains, p_customer_gains, p_product_features,
    p_pain_relievers, p_gain_creators
  )
  RETURNING * INTO inserted_row;

  RETURN inserted_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.insert_value_proposition_with_rls(
  text, uuid, text, text, text, text[], text[], text[], text[], text[]
) TO authenticated, service_role;


CREATE OR REPLACE FUNCTION public.update_value_proposition_with_rls(
  p_user_id              text,
  p_value_proposition_id uuid,
  p_patch                jsonb
)
RETURNS public.value_propositions
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  updated_row public.value_propositions;
BEGIN
  PERFORM set_config('app.current_user_id', p_user_id, true);

  UPDATE public.value_propositions AS vp
  SET
    name             = CASE WHEN p_patch ? 'name'             THEN p_patch->>'name'                                                       ELSE vp.name END,
    tagline          = CASE WHEN p_patch ? 'tagline'          THEN p_patch->>'tagline'                                                    ELSE vp.tagline END,
    description      = CASE WHEN p_patch ? 'description'      THEN p_patch->>'description'                                                ELSE vp.description END,
    customer_pains   = CASE WHEN p_patch ? 'customer_pains'   THEN ARRAY(SELECT jsonb_array_elements_text(p_patch->'customer_pains'))    ELSE vp.customer_pains END,
    customer_gains   = CASE WHEN p_patch ? 'customer_gains'   THEN ARRAY(SELECT jsonb_array_elements_text(p_patch->'customer_gains'))    ELSE vp.customer_gains END,
    product_features = CASE WHEN p_patch ? 'product_features' THEN ARRAY(SELECT jsonb_array_elements_text(p_patch->'product_features'))  ELSE vp.product_features END,
    pain_relievers   = CASE WHEN p_patch ? 'pain_relievers'   THEN ARRAY(SELECT jsonb_array_elements_text(p_patch->'pain_relievers'))    ELSE vp.pain_relievers END,
    gain_creators    = CASE WHEN p_patch ? 'gain_creators'    THEN ARRAY(SELECT jsonb_array_elements_text(p_patch->'gain_creators'))     ELSE vp.gain_creators END,
    updated_at       = now()
  WHERE vp.id = p_value_proposition_id
  RETURNING * INTO updated_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Value proposition not found or you do not have permission to update it';
  END IF;

  RETURN updated_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_value_proposition_with_rls(text, uuid, jsonb)
  TO authenticated, service_role;
