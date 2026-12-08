CREATE OR REPLACE FUNCTION public.get_launch_by_id(p_user_id text, p_launch_id uuid)
RETURNS SETOF launches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM set_config('app.current_user_id', p_user_id, true);
  RETURN QUERY
    SELECT * FROM public.launches WHERE id = p_launch_id LIMIT 1;
END;
$$;