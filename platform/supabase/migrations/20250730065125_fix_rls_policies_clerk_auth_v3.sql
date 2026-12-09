-- Fix all RLS policies to use Clerk authentication instead of Supabase auth

-- Drop all existing RLS policies that use auth.uid()
DROP POLICY IF EXISTS "Users can view portfolios for their teams" ON public.portfolios;
DROP POLICY IF EXISTS "Users can create portfolios for their teams" ON public.portfolios;
DROP POLICY IF EXISTS "Users can update portfolios for their teams" ON public.portfolios;
DROP POLICY IF EXISTS "Users can delete portfolios for their teams" ON public.portfolios;

DROP POLICY IF EXISTS "Users can view products for their portfolios" ON public.products;
DROP POLICY IF EXISTS "Users can create products for their portfolios" ON public.products;
DROP POLICY IF EXISTS "Users can update products for their portfolios" ON public.products;
DROP POLICY IF EXISTS "Users can delete products for their portfolios" ON public.products;

DROP POLICY IF EXISTS "Users can view teams they are members of" ON public.teams;
DROP POLICY IF EXISTS "Users can create teams for their organizations" ON public.teams;
DROP POLICY IF EXISTS "Users can update teams they are members of" ON public.teams;
DROP POLICY IF EXISTS "Users can delete teams they are members of" ON public.teams;

DROP POLICY IF EXISTS "Users can view their own profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert their own profiles" ON public.profiles;

DROP POLICY IF EXISTS "Users can view organizations for their teams" ON public.organizations;
DROP POLICY IF EXISTS "Users can create organizations" ON public.organizations;
DROP POLICY IF EXISTS "Users can update organizations for their teams" ON public.organizations;
DROP POLICY IF EXISTS "Users can delete organizations for their teams" ON public.organizations;

-- Create new RLS policies using get_current_clerk_user_id()

-- Portfolios policies
CREATE POLICY "Users can view portfolios for their teams" ON public.portfolios
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM team_members tm 
    WHERE tm.team_id = portfolios.team_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can create portfolios for their teams" ON public.portfolios
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM team_members tm 
    WHERE tm.team_id = portfolios.team_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can update portfolios for their teams" ON public.portfolios
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM team_members tm 
    WHERE tm.team_id = portfolios.team_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can delete portfolios for their teams" ON public.portfolios
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM team_members tm 
    WHERE tm.team_id = portfolios.team_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

-- Products policies
CREATE POLICY "Users can view products for their portfolios" ON public.products
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM portfolios p
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE p.id = products.portfolio_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can create products for their portfolios" ON public.products
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM portfolios p
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE p.id = products.portfolio_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can update products for their portfolios" ON public.products
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM portfolios p
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE p.id = products.portfolio_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can delete products for their portfolios" ON public.products
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM portfolios p
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE p.id = products.portfolio_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

-- Teams policies
CREATE POLICY "Users can view teams they are members of" ON public.teams
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM team_members tm 
    WHERE tm.team_id = teams.id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can create teams for their organizations" ON public.teams
FOR INSERT WITH CHECK (true); -- Allow creation, team membership will be handled separately

CREATE POLICY "Users can update teams they are members of" ON public.teams
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM team_members tm 
    WHERE tm.team_id = teams.id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can delete teams they are members of" ON public.teams
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM team_members tm 
    WHERE tm.team_id = teams.id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

-- Profiles policies
CREATE POLICY "Users can view their own profiles" ON public.profiles
FOR SELECT USING (id = get_current_clerk_user_id());

CREATE POLICY "Users can update their own profiles" ON public.profiles
FOR UPDATE USING (id = get_current_clerk_user_id());

CREATE POLICY "Users can insert their own profiles" ON public.profiles
FOR INSERT WITH CHECK (id = get_current_clerk_user_id());

-- Organizations policies
CREATE POLICY "Users can view organizations for their teams" ON public.organizations
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM teams t
    JOIN team_members tm ON tm.team_id = t.id
    WHERE t.organization_id = organizations.id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can create organizations" ON public.organizations
FOR INSERT WITH CHECK (true); -- Allow creation

CREATE POLICY "Users can update organizations for their teams" ON public.organizations
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM teams t
    JOIN team_members tm ON tm.team_id = t.id
    WHERE t.organization_id = organizations.id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can delete organizations for their teams" ON public.organizations
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM teams t
    JOIN team_members tm ON tm.team_id = t.id
    WHERE t.organization_id = organizations.id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);