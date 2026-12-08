-- Drop existing RLS policies that use auth.uid() instead of get_current_clerk_user_id()
DROP POLICY IF EXISTS "Users can view organizations for their teams" ON public.organizations;
DROP POLICY IF EXISTS "Users can view teams they belong to" ON public.teams;
DROP POLICY IF EXISTS "Users can view all team members" ON public.team_members;

-- Create updated RLS policies using get_current_clerk_user_id() for Clerk authentication
CREATE POLICY "Users can view organizations for their teams" 
ON public.organizations 
FOR SELECT 
USING (EXISTS ( 
  SELECT 1
  FROM (team_members tm
    JOIN teams t ON ((t.id = tm.team_id)))
  WHERE ((t.organization_id = organizations.id) AND (tm.user_id = get_current_clerk_user_id()))
));

CREATE POLICY "Users can view teams they belong to" 
ON public.teams 
FOR SELECT 
USING (EXISTS ( 
  SELECT 1
  FROM team_members tm
  WHERE ((tm.team_id = teams.id) AND (tm.user_id = get_current_clerk_user_id()))
));

CREATE POLICY "Users can view their own team memberships" 
ON public.team_members 
FOR SELECT 
USING (user_id = get_current_clerk_user_id());