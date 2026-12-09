-- Fix RLS policies to allow organization setup during onboarding

-- Allow users to update organizations they belong to
CREATE POLICY "Users can update organizations" ON public.organizations
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM teams t
    JOIN team_members tm ON t.id = tm.team_id
    WHERE t.organization_id = organizations.id 
    AND tm.user_id = auth.uid()
  )
);

-- Allow users to update teams they belong to
CREATE POLICY "Users can update teams" ON public.teams
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM team_members
    WHERE team_members.team_id = teams.id 
    AND team_members.user_id = auth.uid()
  )
);

-- Allow users to create portfolios for their teams
CREATE POLICY "Users can create portfolios" ON public.portfolios
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM team_members
    WHERE team_members.team_id = portfolios.team_id 
    AND team_members.user_id = auth.uid()
  )
);

-- Allow users to update portfolios for their teams
CREATE POLICY "Users can update portfolios" ON public.portfolios
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM team_members
    WHERE team_members.team_id = portfolios.team_id 
    AND team_members.user_id = auth.uid()
  )
);

-- Allow users to update their team memberships
CREATE POLICY "Users can update team memberships" ON public.team_members
FOR UPDATE USING (user_id = auth.uid());

-- Allow users to delete their team memberships
CREATE POLICY "Users can delete team memberships" ON public.team_members
FOR DELETE USING (user_id = auth.uid());