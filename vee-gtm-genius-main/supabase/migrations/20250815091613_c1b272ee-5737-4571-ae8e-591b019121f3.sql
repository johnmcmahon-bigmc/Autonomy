-- Fix security issue: Restrict profiles table access to prevent data theft
-- Users should only be able to view their own profile and profiles of users in their teams

-- First, drop the existing overly permissive policy
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;

-- Create new restrictive policies for profiles table
-- Users can view their own profile
CREATE POLICY "Users can view their own profile" 
ON public.profiles 
FOR SELECT 
USING (id = get_current_clerk_user_id());

-- Users can view profiles of other users who are in the same teams
CREATE POLICY "Users can view team members' profiles" 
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

-- Users can update their own profile
CREATE POLICY "Users can update their own profile" 
ON public.profiles 
FOR UPDATE 
USING (id = get_current_clerk_user_id())
WITH CHECK (id = get_current_clerk_user_id());

-- Users can insert their own profile (for initial creation)
CREATE POLICY "Users can insert their own profile" 
ON public.profiles 
FOR INSERT 
WITH CHECK (id = get_current_clerk_user_id());