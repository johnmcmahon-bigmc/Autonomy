-- Create a security definer function to get launches by product
-- This avoids the RLS context race condition by doing everything in one call
CREATE OR REPLACE FUNCTION public.get_launches_by_product(p_user_id text, p_product_id uuid)
RETURNS TABLE(
  id uuid,
  product_id uuid,
  source_system text,
  source_id text,
  name text,
  description text,
  launch_date date,
  status text,
  metadata jsonb,
  launch_owner_id text,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Set RLS context within the function
  PERFORM set_config('app.current_user_id', p_user_id, true);
  
  -- Return launches for the product
  RETURN QUERY
  SELECT 
    l.id,
    l.product_id,
    l.source_system,
    l.source_id,
    l.name,
    l.description,
    l.launch_date,
    l.status,
    l.metadata,
    l.launch_owner_id,
    l.created_at,
    l.updated_at
  FROM public.launches l
  WHERE l.product_id = p_product_id
  ORDER BY l.created_at DESC;
END;
$function$;