-- create_product_for_team: change p_owner_id from uuid to text.
--
-- Pairs with 20260516000006_products_owner_id_text.sql. The frontend passes
-- a Clerk user id (text), which used to fail PostgREST's uuid cast with
-- "invalid input syntax for type uuid" before reaching the function body.
--
-- DROP first because parameter types changed and CREATE OR REPLACE doesn't
-- allow type changes on the parameter list.

DROP FUNCTION IF EXISTS public.create_product_for_team(
  text, uuid, text, text, text, text, uuid, text, boolean
);

CREATE OR REPLACE FUNCTION public.create_product_for_team(
  p_user_id          text,
  p_team_id          uuid,
  p_name             text,
  p_description      text DEFAULT NULL,
  p_type             text DEFAULT 'product',
  p_category         text DEFAULT NULL,
  p_owner_id         text DEFAULT NULL,
  p_status           text DEFAULT 'active',
  p_gtm_hq_enabled   boolean DEFAULT true
)
RETURNS public.products
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_portfolio_id uuid;
  v_row          public.products;
BEGIN
  IF p_user_id IS NULL OR p_user_id = '' THEN
    RAISE EXCEPTION 'Authentication required: p_user_id must be provided';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.team_members
    WHERE team_id = p_team_id AND user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'Forbidden: user is not a member of team %', p_team_id;
  END IF;

  SELECT id INTO v_portfolio_id
    FROM public.portfolios
   WHERE team_id = p_team_id
   ORDER BY created_at ASC
   LIMIT 1;

  IF v_portfolio_id IS NULL THEN
    RAISE EXCEPTION 'No portfolio found for team %', p_team_id;
  END IF;

  INSERT INTO public.products (
    portfolio_id, name, description, type, category,
    owner_id, status, gtm_hq_enabled
  )
  VALUES (
    v_portfolio_id, p_name, p_description, p_type, p_category,
    p_owner_id, p_status, p_gtm_hq_enabled
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_product_for_team(
  text, uuid, text, text, text, text, text, text, boolean
) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
