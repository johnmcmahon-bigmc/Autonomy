-- RPC: fetch all integrations for a product.
-- Takes p_user_id directly so we never depend on a session-local config
-- (which is lost across pooled connections).
CREATE OR REPLACE FUNCTION public.get_integrations_for_product(
  p_user_id    text,
  p_product_id uuid
)
RETURNS SETOF public.integrations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Verify user is a team member of this product
  IF NOT EXISTS (
    SELECT 1
    FROM   products    pr
    JOIN   portfolios  po ON po.id = pr.portfolio_id
    JOIN   team_members tm ON tm.team_id = po.team_id
    WHERE  pr.id        = p_product_id
      AND  tm.user_id   = p_user_id
  ) THEN
    RETURN;  -- empty set, not an error
  END IF;

  RETURN QUERY
    SELECT * FROM public.integrations
    WHERE  product_id = p_product_id;
END;
$$;

-- RPC: delete an integration (user must have access to the product)
CREATE OR REPLACE FUNCTION public.delete_integration(
  p_user_id        text,
  p_integration_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.integrations i
  WHERE i.id = p_integration_id
    AND EXISTS (
      SELECT 1
      FROM   products    pr
      JOIN   portfolios  po ON po.id = pr.portfolio_id
      JOIN   team_members tm ON tm.team_id = po.team_id
      WHERE  pr.id      = i.product_id
        AND  tm.user_id = p_user_id
    );
END;
$$;
