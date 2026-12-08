-- Fix all INSERT policies to use simple auth check instead of complex joins

-- 1. Fix teams table - allow any authenticated user to create teams
DROP POLICY IF EXISTS "Users can create teams" ON public.teams;
CREATE POLICY "Users can create teams" 
ON public.teams 
FOR INSERT 
TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

-- 2. Fix team_members table - policy looks correct but let's ensure it works
-- The existing policy should be fine: (user_id = auth.uid())
-- But let's recreate it to be safe
DROP POLICY IF EXISTS "Users can add themselves to teams" ON public.team_members;
CREATE POLICY "Users can add themselves to teams" 
ON public.team_members 
FOR INSERT 
TO authenticated
WITH CHECK (user_id = auth.uid());

-- 3. Fix portfolios table - currently has complex policy, simplify it
DROP POLICY IF EXISTS "Users can create portfolios" ON public.portfolios;
CREATE POLICY "Users can create portfolios" 
ON public.portfolios 
FOR INSERT 
TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

-- 4. Add missing INSERT policies for other tables that might be needed

-- products table - add INSERT policy
CREATE POLICY "Users can create products" 
ON public.products 
FOR INSERT 
TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

-- documents table - add INSERT policy
CREATE POLICY "Users can create documents" 
ON public.documents 
FOR INSERT 
TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

-- integrations table - add INSERT policy
CREATE POLICY "Users can create integrations" 
ON public.integrations 
FOR INSERT 
TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);