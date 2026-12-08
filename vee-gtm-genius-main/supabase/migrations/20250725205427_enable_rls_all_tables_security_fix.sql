-- CRITICAL SECURITY FIX: Enable RLS on all tables with existing policies
-- This fixes the "Policy Exists RLS Disabled" errors

-- Enable RLS on tables that have policies but RLS is disabled
ALTER TABLE public.onboarding_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integrations ENABLE ROW LEVEL SECURITY;

-- Add missing RLS policies for tables that have RLS enabled but no policies

-- Integration sources policies (product-based access)
CREATE POLICY "Users can view integration sources for their products" 
ON public.integration_sources 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = integration_sources.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can create integration sources for their products" 
ON public.integration_sources 
FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = integration_sources.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can update integration sources for their products" 
ON public.integration_sources 
FOR UPDATE 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = integration_sources.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can delete integration sources for their products" 
ON public.integration_sources 
FOR DELETE 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = integration_sources.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- Pillars policies (product-based access)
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

-- Prompt logs policies (product-based access)
CREATE POLICY "Users can view prompt logs for their products" 
ON public.prompt_logs 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = prompt_logs.product_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Service role can manage prompt logs" 
ON public.prompt_logs 
FOR ALL 
USING (auth.role() = 'service_role'::text)
WITH CHECK (auth.role() = 'service_role'::text);

-- Value pillars policies - first we need to check if this table exists
-- If it doesn't exist, we'll create it with proper RLS from the start
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'value_pillars') THEN
        CREATE TABLE public.value_pillars (
            id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
            product_id uuid NOT NULL,
            name text NOT NULL,
            description text,
            created_at timestamp with time zone NOT NULL DEFAULT now(),
            updated_at timestamp with time zone NOT NULL DEFAULT now()
        );
        
        ALTER TABLE public.value_pillars ENABLE ROW LEVEL SECURITY;
        
        CREATE POLICY "Users can view value pillars for their products" 
        ON public.value_pillars 
        FOR SELECT 
        USING (EXISTS (
          SELECT 1 FROM products pr
          JOIN portfolios p ON p.id = pr.portfolio_id
          JOIN team_members tm ON tm.team_id = p.team_id
          WHERE pr.id = value_pillars.product_id 
          AND tm.user_id = get_current_clerk_user_id()
        ));

        CREATE POLICY "Users can create value pillars for their products" 
        ON public.value_pillars 
        FOR INSERT 
        WITH CHECK (EXISTS (
          SELECT 1 FROM products pr
          JOIN portfolios p ON p.id = pr.portfolio_id
          JOIN team_members tm ON tm.team_id = p.team_id
          WHERE pr.id = value_pillars.product_id 
          AND tm.user_id = get_current_clerk_user_id()
        ));

        CREATE POLICY "Users can update value pillars for their products" 
        ON public.value_pillars 
        FOR UPDATE 
        USING (EXISTS (
          SELECT 1 FROM products pr
          JOIN portfolios p ON p.id = pr.portfolio_id
          JOIN team_members tm ON tm.team_id = p.team_id
          WHERE pr.id = value_pillars.product_id 
          AND tm.user_id = get_current_clerk_user_id()
        ));

        CREATE POLICY "Users can delete value pillars for their products" 
        ON public.value_pillars 
        FOR DELETE 
        USING (EXISTS (
          SELECT 1 FROM products pr
          JOIN portfolios p ON p.id = pr.portfolio_id
          JOIN team_members tm ON tm.team_id = p.team_id
          WHERE pr.id = value_pillars.product_id 
          AND tm.user_id = get_current_clerk_user_id()
        ));
    ELSE
        -- Table exists, just add policies if not already present
        DO $inner$
        BEGIN
            IF NOT EXISTS (SELECT FROM pg_policies WHERE tablename = 'value_pillars' AND policyname = 'Users can view value pillars for their products') THEN
                CREATE POLICY "Users can view value pillars for their products" 
                ON public.value_pillars 
                FOR SELECT 
                USING (EXISTS (
                  SELECT 1 FROM products pr
                  JOIN portfolios p ON p.id = pr.portfolio_id
                  JOIN team_members tm ON tm.team_id = p.team_id
                  WHERE pr.id = value_pillars.product_id 
                  AND tm.user_id = get_current_clerk_user_id()
                ));
            END IF;
        END
        $inner$;
    END IF;
END
$$;

-- Create missing team_members table if it doesn't exist and add proper RLS
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'team_members') THEN
        CREATE TABLE public.team_members (
            id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
            team_id uuid NOT NULL,
            user_id text NOT NULL,
            role text NOT NULL DEFAULT 'member',
            created_at timestamp with time zone NOT NULL DEFAULT now(),
            updated_at timestamp with time zone NOT NULL DEFAULT now(),
            UNIQUE(team_id, user_id)
        );
        
        ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
        
        CREATE POLICY "Users can view team members for their teams" 
        ON public.team_members 
        FOR SELECT 
        USING (user_id = get_current_clerk_user_id() OR EXISTS (
          SELECT 1 FROM team_members tm2 
          WHERE tm2.team_id = team_members.team_id 
          AND tm2.user_id = get_current_clerk_user_id()
        ));

        CREATE POLICY "Team members can be created by existing team members" 
        ON public.team_members 
        FOR INSERT 
        WITH CHECK (EXISTS (
          SELECT 1 FROM team_members tm 
          WHERE tm.team_id = team_members.team_id 
          AND tm.user_id = get_current_clerk_user_id()
        ));
    END IF;
END
$$;

-- Create missing teams table if it doesn't exist and add proper RLS
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'teams') THEN
        CREATE TABLE public.teams (
            id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
            name text NOT NULL,
            organization_id uuid NOT NULL,
            created_at timestamp with time zone NOT NULL DEFAULT now(),
            updated_at timestamp with time zone NOT NULL DEFAULT now()
        );
        
        ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
        
        CREATE POLICY "Users can view teams they belong to" 
        ON public.teams 
        FOR SELECT 
        USING (EXISTS (
          SELECT 1 FROM team_members tm 
          WHERE tm.team_id = teams.id 
          AND tm.user_id = get_current_clerk_user_id()
        ));

        CREATE POLICY "Users can create teams" 
        ON public.teams 
        FOR INSERT 
        WITH CHECK (true);
    END IF;
END
$$;

-- Update database functions to add SET search_path for security
CREATE OR REPLACE FUNCTION public.get_current_clerk_user_id()
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path = ''
AS $function$
  SELECT current_setting('app.current_user_id', true);
$function$;

CREATE OR REPLACE FUNCTION public.set_current_clerk_user_id(user_id text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path = ''
AS $function$
  SELECT set_config('app.current_user_id', user_id, false);
$function$;

CREATE OR REPLACE FUNCTION public.debug_auth_context()
 RETURNS TABLE(current_user_id uuid, current_role_name text, session_user_name text)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path = ''
AS $function$
  SELECT 
    auth.uid() as current_user_id,
    auth.role()::text as current_role_name,
    session_user::text as session_user_name;
$function$;

CREATE OR REPLACE FUNCTION public.create_organization_safe(org_name text)
 RETURNS TABLE(id uuid, name text, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path = ''
AS $function$
  INSERT INTO public.organizations (name)
  VALUES (org_name)
  RETURNING *;
$function$;

CREATE OR REPLACE FUNCTION public.create_team_safe(team_name text, org_id uuid)
 RETURNS TABLE(id uuid, name text, organization_id uuid, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path = ''
AS $function$
  INSERT INTO public.teams (name, organization_id)
  VALUES (team_name, org_id)
  RETURNING *;
$function$;

CREATE OR REPLACE FUNCTION public.create_team_member_safe(team_id_param uuid, user_id_param uuid, role_param text)
 RETURNS TABLE(id uuid, team_id uuid, user_id uuid, role text, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path = ''
AS $function$
  INSERT INTO public.team_members (team_id, user_id, role)
  VALUES (team_id_param, user_id_param, role_param)
  RETURNING *;
$function$;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path = ''
AS $function$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_linear_project_data()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path = ''
AS $function$
BEGIN
  NEW.linear_synced_at = now();
  RETURN NEW;
END;
$function$;