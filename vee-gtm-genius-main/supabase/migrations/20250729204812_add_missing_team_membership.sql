-- Add missing team membership for the current user
-- This fixes the RLS policy violation preventing portfolio creation

-- First, let's add the current user to the team_members table
-- We'll use the product marketing team from IEG4 organization
INSERT INTO public.team_members (team_id, user_id, role)
SELECT 
  t.id as team_id,
  'user_2m7i9tqgGOEQFkfrTlJdFqVzOLK' as user_id,
  'admin' as role
FROM public.teams t
JOIN public.organizations o ON o.id = t.organization_id
WHERE o.name = 'IEG4' 
  AND t.name = 'product marketing'
  AND NOT EXISTS (
    SELECT 1 FROM public.team_members tm 
    WHERE tm.team_id = t.id 
    AND tm.user_id = 'user_2m7i9tqgGOEQFkfrTlJdFqVzOLK'
  );

-- Also ensure we have a profile record for this user
INSERT INTO public.profiles (id, email, full_name)
VALUES ('user_2m7i9tqgGOEQFkfrTlJdFqVzOLK', 'user@example.com', 'Current User')
ON CONFLICT (id) DO NOTHING;

-- Add a function to help debug RLS context issues
CREATE OR REPLACE FUNCTION public.debug_user_access(user_id_param text)
RETURNS TABLE(
  has_profile boolean,
  team_count integer,
  team_names text[]
) 
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT 
    EXISTS(SELECT 1 FROM public.profiles WHERE id = user_id_param) as has_profile,
    COUNT(tm.team_id)::integer as team_count,
    ARRAY_AGG(t.name) as team_names
  FROM public.team_members tm
  JOIN public.teams t ON t.id = tm.team_id
  WHERE tm.user_id = user_id_param;
$$;