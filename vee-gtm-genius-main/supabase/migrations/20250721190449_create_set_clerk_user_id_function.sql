-- Create function to set current Clerk user ID for the session
CREATE OR REPLACE FUNCTION public.set_current_clerk_user_id(user_id text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT set_config('app.current_user_id', user_id, false);
$$;