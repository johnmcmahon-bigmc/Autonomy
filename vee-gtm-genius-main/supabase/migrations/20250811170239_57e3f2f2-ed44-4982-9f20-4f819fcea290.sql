-- Enforce org/team/portfolio/product/pod rules, add portfolio archiving, and purge data for a clean start
-- 1) Remove default-creation helper
DROP FUNCTION IF EXISTS public.ensure_default_portfolio_for_team(uuid, text);

-- 2) Add archiving to portfolios
ALTER TABLE public.portfolios
  ADD COLUMN IF NOT EXISTS archived boolean NOT NULL DEFAULT false;

-- 3) RLS for portfolios/products/pods
-- Portfolios
ALTER TABLE public.portfolios ENABLE ROW LEVEL SECURITY;

-- Allow team members to view portfolios in their teams
CREATE POLICY "Portfolios select via team membership"
ON public.portfolios
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM public.team_members tm
    WHERE tm.team_id = public.portfolios.team_id
      AND tm.user_id = public.get_current_clerk_user_id()
  )
);

-- Allow team members to insert portfolios into their teams
CREATE POLICY "Portfolios insert via team membership"
ON public.portfolios
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.team_members tm
    WHERE tm.team_id = public.portfolios.team_id
      AND tm.user_id = public.get_current_clerk_user_id()
  )
);

-- Allow team members to update portfolios in their teams
CREATE POLICY "Portfolios update via team membership"
ON public.portfolios
FOR UPDATE
USING (
  EXISTS (
    SELECT 1
    FROM public.team_members tm
    WHERE tm.team_id = public.portfolios.team_id
      AND tm.user_id = public.get_current_clerk_user_id()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.team_members tm
    WHERE tm.team_id = public.portfolios.team_id
      AND tm.user_id = public.get_current_clerk_user_id()
  )
);

-- Allow team members to delete portfolios in their teams
CREATE POLICY "Portfolios delete via team membership"
ON public.portfolios
FOR DELETE
USING (
  EXISTS (
    SELECT 1
    FROM public.team_members tm
    WHERE tm.team_id = public.portfolios.team_id
      AND tm.user_id = public.get_current_clerk_user_id()
  )
);

-- Products
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Products select via portfolio membership"
ON public.products
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM public.portfolios p
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE p.id = public.products.portfolio_id
      AND tm.user_id = public.get_current_clerk_user_id()
  )
);

CREATE POLICY "Products insert via portfolio membership"
ON public.products
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.portfolios p
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE p.id = public.products.portfolio_id
      AND tm.user_id = public.get_current_clerk_user_id()
  )
);

CREATE POLICY "Products update via portfolio membership"
ON public.products
FOR UPDATE
USING (
  EXISTS (
    SELECT 1
    FROM public.portfolios p
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE p.id = public.products.portfolio_id
      AND tm.user_id = public.get_current_clerk_user_id()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.portfolios p
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE p.id = public.products.portfolio_id
      AND tm.user_id = public.get_current_clerk_user_id()
  )
);

CREATE POLICY "Products delete via portfolio membership"
ON public.products
FOR DELETE
USING (
  EXISTS (
    SELECT 1
    FROM public.portfolios p
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE p.id = public.products.portfolio_id
      AND tm.user_id = public.get_current_clerk_user_id()
  )
);

-- Pods
ALTER TABLE public.pods ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Pods select via product membership"
ON public.pods
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM public.products pr
    JOIN public.portfolios p ON p.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = public.pods.product_id
      AND tm.user_id = public.get_current_clerk_user_id()
  )
);

CREATE POLICY "Pods insert via product membership"
ON public.pods
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.products pr
    JOIN public.portfolios p ON p.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = public.pods.product_id
      AND tm.user_id = public.get_current_clerk_user_id()
  )
);

CREATE POLICY "Pods update via product membership"
ON public.pods
FOR UPDATE
USING (
  EXISTS (
    SELECT 1
    FROM public.products pr
    JOIN public.portfolios p ON p.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = public.pods.product_id
      AND tm.user_id = public.get_current_clerk_user_id()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.products pr
    JOIN public.portfolios p ON p.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = public.pods.product_id
      AND tm.user_id = public.get_current_clerk_user_id()
  )
);

CREATE POLICY "Pods delete via product membership"
ON public.pods
FOR DELETE
USING (
  EXISTS (
    SELECT 1
    FROM public.products pr
    JOIN public.portfolios p ON p.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = public.pods.product_id
      AND tm.user_id = public.get_current_clerk_user_id()
  )
);

-- 4) Enforce single organization per user across all team memberships
DROP TRIGGER IF EXISTS enforce_single_org_before_change ON public.team_members;
DROP FUNCTION IF EXISTS public.enforce_single_org_for_user();

CREATE OR REPLACE FUNCTION public.enforce_single_org_for_user()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  new_org uuid;
  existing_org uuid;
BEGIN
  SELECT organization_id INTO new_org FROM public.teams WHERE id = NEW.team_id;

  SELECT DISTINCT t.organization_id INTO existing_org
  FROM public.team_members tm
  JOIN public.teams t ON t.id = tm.team_id
  WHERE tm.user_id = NEW.user_id
  LIMIT 1;

  IF existing_org IS NOT NULL AND existing_org <> new_org THEN
    RAISE EXCEPTION 'User cannot belong to multiple organizations';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER enforce_single_org_before_change
BEFORE INSERT OR UPDATE OF team_id, user_id ON public.team_members
FOR EACH ROW
EXECUTE FUNCTION public.enforce_single_org_for_user();

-- 5) Purge data to force re-onboarding and clean associations
TRUNCATE TABLE
  public.audit_logs,
  public.cached_articles,
  public.competitors,
  public.documents,
  public.element_links,
  public.gtm_roadmap,
  public.hubspot_companies,
  public.hubspot_contacts,
  public.hubspot_deals,
  public.hubspot_sync_logs,
  public.icp_data,
  public.integration_sources,
  public.integrations,
  public.linear_issues,
  public.linear_projects,
  public.linear_releases,
  public.linear_sync_logs,
  public.linear_teams,
  public.messaging_frameworks,
  public.mission_elements,
  public.missions,
  public.narrative_updates,
  public.personas,
  public.pods,
  public.products,
  public.portfolios,
  public.team_members,
  public.teams,
  public.organizations,
  public.onboarding_progress
RESTART IDENTITY CASCADE;