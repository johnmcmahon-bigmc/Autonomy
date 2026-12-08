-- Fix organization creation policy issue

-- First, drop the current INSERT policy
DROP POLICY IF EXISTS "Users can create organizations" ON public.organizations;

-- Create a new policy that allows any authenticated user to create an organization
CREATE POLICY "Users can create organizations" ON public.organizations
FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);