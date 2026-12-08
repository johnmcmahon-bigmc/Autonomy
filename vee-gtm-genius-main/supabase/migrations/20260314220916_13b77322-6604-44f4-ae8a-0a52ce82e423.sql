-- Restore get_current_clerk_user_id to trust app.current_user_id for all callers
-- The previous migration broke this by only trusting it for service_role,
-- but this app uses Clerk (not Supabase Auth), so auth.uid() is always NULL.
CREATE OR REPLACE FUNCTION public.get_current_clerk_user_id()
  RETURNS text
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path TO 'public'
AS $$
BEGIN
  RETURN current_setting('app.current_user_id', true);
END;
$$;

-- Re-grant execute permissions so the frontend client can set RLS context
GRANT EXECUTE ON FUNCTION public.set_current_clerk_user_id(text) TO anon, authenticated;

-- Clean up duplicate RLS policies on profiles table
DROP POLICY IF EXISTS "Users can insert their own profiles" ON profiles;
DROP POLICY IF EXISTS "Users can update their own profiles" ON profiles;
DROP POLICY IF EXISTS "Users can view their own profiles" ON profiles;