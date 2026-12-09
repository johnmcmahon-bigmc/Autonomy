
-- Create security definer function to get user's team IDs without triggering RLS
CREATE OR REPLACE FUNCTION public.get_user_team_ids(p_user_id text)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT team_id FROM public.team_members WHERE user_id = p_user_id;
$$;

-- Drop the recursive SELECT policy
DROP POLICY IF EXISTS "Users can view memberships of their teams" ON public.team_members;

-- Recreate it using the security definer function
CREATE POLICY "Users can view memberships of their teams"
ON public.team_members
FOR SELECT
TO public
USING (team_id IN (SELECT public.get_user_team_ids(public.get_current_clerk_user_id())));
