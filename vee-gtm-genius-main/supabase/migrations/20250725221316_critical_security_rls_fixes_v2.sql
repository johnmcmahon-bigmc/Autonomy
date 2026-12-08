-- CRITICAL SECURITY FIXES: Enable RLS and add proper policies (Fixed version)

-- First, let's secure the most critical tables with proper RLS policies
-- These tables currently have overly permissive "Allow all access" policies

-- 1. Competitors table - should be restricted to team members
DROP POLICY IF EXISTS "Allow all access to competitors" ON public.competitors;
CREATE POLICY "Users can view competitors for their products" 
ON public.competitors 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = competitors.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can create competitors for their products" 
ON public.competitors 
FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = competitors.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can update competitors for their products" 
ON public.competitors 
FOR UPDATE 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = competitors.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can delete competitors for their products" 
ON public.competitors 
FOR DELETE 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = competitors.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- 2. Documents table - critical as it may contain sensitive files
DROP POLICY IF EXISTS "Allow all access to documents" ON public.documents;
CREATE POLICY "Users can view documents for their products" 
ON public.documents 
FOR SELECT 
USING (
  product_id IS NULL OR -- Allow viewing documents not tied to a product
  EXISTS (
    SELECT 1 FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = documents.product_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can create documents for their products" 
ON public.documents 
FOR INSERT 
WITH CHECK (
  product_id IS NULL OR -- Allow creating documents not tied to a product
  EXISTS (
    SELECT 1 FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = documents.product_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can update documents for their products" 
ON public.documents 
FOR UPDATE 
USING (
  product_id IS NULL OR
  EXISTS (
    SELECT 1 FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = documents.product_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can delete documents for their products" 
ON public.documents 
FOR DELETE 
USING (
  product_id IS NULL OR
  EXISTS (
    SELECT 1 FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = documents.product_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

-- 3. GTM Roadmap table
DROP POLICY IF EXISTS "Allow all access to gtm_roadmap" ON public.gtm_roadmap;
CREATE POLICY "Users can view gtm_roadmap for their products" 
ON public.gtm_roadmap 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = gtm_roadmap.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can create gtm_roadmap for their products" 
ON public.gtm_roadmap 
FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = gtm_roadmap.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can update gtm_roadmap for their products" 
ON public.gtm_roadmap 
FOR UPDATE 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = gtm_roadmap.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can delete gtm_roadmap for their products" 
ON public.gtm_roadmap 
FOR DELETE 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = gtm_roadmap.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- 4. ICP Data table - sensitive customer profile data
DROP POLICY IF EXISTS "Allow all access to icp_data" ON public.icp_data;
CREATE POLICY "Users can view icp_data for their products" 
ON public.icp_data 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = icp_data.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can create icp_data for their products" 
ON public.icp_data 
FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = icp_data.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can update icp_data for their products" 
ON public.icp_data 
FOR UPDATE 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = icp_data.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can delete icp_data for their products" 
ON public.icp_data 
FOR DELETE 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = icp_data.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- 5. Messaging Frameworks table
DROP POLICY IF EXISTS "Allow all access to messaging_frameworks" ON public.messaging_frameworks;
CREATE POLICY "Users can view messaging_frameworks for their products" 
ON public.messaging_frameworks 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = messaging_frameworks.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can create messaging_frameworks for their products" 
ON public.messaging_frameworks 
FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = messaging_frameworks.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can update messaging_frameworks for their products" 
ON public.messaging_frameworks 
FOR UPDATE 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = messaging_frameworks.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can delete messaging_frameworks for their products" 
ON public.messaging_frameworks 
FOR DELETE 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = messaging_frameworks.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- 6. Missions table
DROP POLICY IF EXISTS "Allow all access to missions" ON public.missions;
CREATE POLICY "Users can view missions for their products" 
ON public.missions 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = missions.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can create missions for their products" 
ON public.missions 
FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = missions.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can update missions for their products" 
ON public.missions 
FOR UPDATE 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = missions.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can delete missions for their products" 
ON public.missions 
FOR DELETE 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = missions.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- 7. Personas table
DROP POLICY IF EXISTS "Allow all access to personas" ON public.personas;
CREATE POLICY "Users can view personas for their products" 
ON public.personas 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = personas.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can create personas for their products" 
ON public.personas 
FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = personas.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can update personas for their products" 
ON public.personas 
FOR UPDATE 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = personas.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can delete personas for their products" 
ON public.personas 
FOR DELETE 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = personas.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- Enable RLS on tables that have policies but RLS disabled
ALTER TABLE public.pillars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prompt_logs ENABLE ROW LEVEL SECURITY;

-- Add missing policies for tables that need them
CREATE POLICY "Users can view pillars for their products" 
ON public.pillars 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = pillars.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can create pillars for their products" 
ON public.pillars 
FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = pillars.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can update pillars for their products" 
ON public.pillars 
FOR UPDATE 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = pillars.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can delete pillars for their products" 
ON public.pillars 
FOR DELETE 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = pillars.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- Add policies for integration_sources
CREATE POLICY "Users can view integration_sources for their products" 
ON public.integration_sources 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = integration_sources.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can create integration_sources for their products" 
ON public.integration_sources 
FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = integration_sources.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can update integration_sources for their products" 
ON public.integration_sources 
FOR UPDATE 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = integration_sources.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can delete integration_sources for their products" 
ON public.integration_sources 
FOR DELETE 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = integration_sources.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- Add policies for prompt_logs
CREATE POLICY "Users can view prompt_logs for their products" 
ON public.prompt_logs 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = prompt_logs.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Service role can manage prompt_logs" 
ON public.prompt_logs 
FOR ALL 
USING (auth.role() = 'service_role'::text)
WITH CHECK (auth.role() = 'service_role'::text);

-- Fix database functions security - add SET search_path to prevent search path attacks
CREATE OR REPLACE FUNCTION public.get_current_clerk_user_id()
 RETURNS text
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  -- This will be set by the application when making requests
  SELECT current_setting('app.current_user_id', true);
$function$;

CREATE OR REPLACE FUNCTION public.set_current_clerk_user_id(user_id text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT set_config('app.current_user_id', user_id, false);
$function$;

CREATE OR REPLACE FUNCTION public.create_organization_safe(org_name text)
 RETURNS TABLE(id uuid, name text, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  INSERT INTO public.organizations (name)
  VALUES (org_name)
  RETURNING *;
$function$;

CREATE OR REPLACE FUNCTION public.create_team_safe(team_name text, org_id uuid)
 RETURNS TABLE(id uuid, name text, organization_id uuid, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  INSERT INTO public.teams (name, organization_id)
  VALUES (team_name, org_id)
  RETURNING *;
$function$;

CREATE OR REPLACE FUNCTION public.create_team_member_safe(team_id_param uuid, user_id_param text, role_param text)
 RETURNS TABLE(id uuid, team_id uuid, user_id text, role text, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  INSERT INTO public.team_members (team_id, user_id, role)
  VALUES (team_id_param, user_id_param, role_param)
  RETURNING *;
$function$;