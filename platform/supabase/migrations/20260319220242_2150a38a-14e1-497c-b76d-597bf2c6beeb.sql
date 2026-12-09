CREATE OR REPLACE FUNCTION public.get_product_integrations(
  p_user_id text,
  p_product_id uuid,
  p_types text[]
)
RETURNS SETOF integrations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM set_config('app.current_user_id', p_user_id, true);
  RETURN QUERY
    SELECT * FROM public.integrations
    WHERE product_id = p_product_id
      AND integration_type = ANY(p_types);
END;
$$;