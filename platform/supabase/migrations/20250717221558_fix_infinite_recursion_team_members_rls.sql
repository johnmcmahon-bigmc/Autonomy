-- Fix infinite recursion in team_members RLS policy

-- Drop the problematic policy
DROP POLICY IF EXISTS "Users can view team memberships" ON public.team_members;

-- Create a simpler, non-recursive policy
CREATE POLICY "Users can view team memberships" ON public.team_members
FOR SELECT USING (user_id = auth.uid());