-- First, let's check what auth.uid() actually returns in context
-- Create a test function to debug auth context
CREATE OR REPLACE FUNCTION public.debug_auth_context()
RETURNS TABLE(
  current_user_id uuid,
  current_role text,
  session_user text
) 
LANGUAGE sql 
SECURITY DEFINER
AS $$
  SELECT 
    auth.uid() as current_user_id,
    auth.role() as current_role,
    session_user as session_user;
$$;

-- Also create a function to insert organizations safely
CREATE OR REPLACE FUNCTION public.create_organization_safe(org_name text)
RETURNS TABLE(
  id uuid,
  name text,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
AS $$
  INSERT INTO public.organizations (name)
  VALUES (org_name)
  RETURNING *;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.debug_auth_context() TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_organization_safe(text) TO authenticated;