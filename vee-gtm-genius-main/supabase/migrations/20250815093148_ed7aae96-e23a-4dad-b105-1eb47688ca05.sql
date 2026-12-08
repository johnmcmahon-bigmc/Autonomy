-- Remove remaining overly permissive policies that allow unauthorized access to profiles
-- This fixes the critical security vulnerability where all users could view all profile data

-- Drop the remaining permissive policies that allow unrestricted access
DROP POLICY IF EXISTS "Allow authenticated users to select profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;

-- Also remove any duplicate restrictive policies to clean up
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view team members' profiles" ON public.profiles;

-- Recreate the correct restrictive policies
-- Users can view their own profile
CREATE POLICY "Users can view their own profile" 
ON public.profiles 
FOR SELECT 
USING (id = get_current_clerk_user_id());

-- Users can view profiles of other users who are in the same teams
CREATE POLICY "Users can view team members profiles" 
ON public.profiles 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 
    FROM public.team_members tm1 
    JOIN public.team_members tm2 ON tm1.team_id = tm2.team_id 
    WHERE tm1.user_id = get_current_clerk_user_id() 
    AND tm2.user_id = profiles.id
  )
);