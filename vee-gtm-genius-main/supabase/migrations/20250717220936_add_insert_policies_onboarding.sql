-- Add missing INSERT policies for onboarding flow

-- Organizations - allow users to create organizations
CREATE POLICY "Users can create organizations" ON public.organizations
FOR INSERT WITH CHECK (true);

-- Teams - allow users to create teams  
CREATE POLICY "Users can create teams" ON public.teams
FOR INSERT WITH CHECK (true);

-- Team members - allow users to add themselves to teams
CREATE POLICY "Users can add themselves to teams" ON public.team_members
FOR INSERT WITH CHECK (user_id = auth.uid());