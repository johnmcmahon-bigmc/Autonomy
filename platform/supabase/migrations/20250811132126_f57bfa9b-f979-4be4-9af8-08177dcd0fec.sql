
-- 1) Add organization_id to profiles (Clerk user IDs)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL;

-- Allow users to update their own profile organization_id (if not already present)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='profiles' AND policyname='Users can view their own profile'
  ) THEN
    CREATE POLICY "Users can view their own profile"
      ON public.profiles
      FOR SELECT
      USING (id = public.get_current_clerk_user_id());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='profiles' AND policyname='Users can update their own profile'
  ) THEN
    CREATE POLICY "Users can update their own profile"
      ON public.profiles
      FOR UPDATE
      USING (id = public.get_current_clerk_user_id())
      WITH CHECK (id = public.get_current_clerk_user_id());
  END IF;
END$$;

-- 2) Trigger: enforce single-organization membership
CREATE OR REPLACE FUNCTION public.enforce_single_org_membership()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_team_org uuid;
  v_user_org uuid;
BEGIN
  SELECT organization_id INTO v_team_org FROM public.teams WHERE id = NEW.team_id;
  SELECT organization_id INTO v_user_org FROM public.profiles WHERE id = NEW.user_id;

  IF v_team_org IS NULL THEN
    RAISE EXCEPTION 'Team % has no organization_id', NEW.team_id;
  END IF;

  -- First team membership: assign org to profile
  IF v_user_org IS NULL THEN
    UPDATE public.profiles SET organization_id = v_team_org WHERE id = NEW.user_id;
  ELSIF v_user_org <> v_team_org THEN
    RAISE EXCEPTION 'User % already belongs to a different organization', NEW.user_id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_single_org_membership_ins ON public.team_members;
DROP TRIGGER IF EXISTS trg_enforce_single_org_membership_upd ON public.team_members;

CREATE TRIGGER trg_enforce_single_org_membership_ins
BEFORE INSERT ON public.team_members
FOR EACH ROW EXECUTE FUNCTION public.enforce_single_org_membership();

CREATE TRIGGER trg_enforce_single_org_membership_upd
BEFORE UPDATE OF team_id ON public.team_members
FOR EACH ROW EXECUTE FUNCTION public.enforce_single_org_membership();

-- 3) Standardize RLS policies

-- Organizations
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  -- Drop old policies to avoid duplicates/insecure ones
  PERFORM 1 FROM pg_policies WHERE schemaname='public' AND tablename='organizations';
  IF FOUND THEN
    -- Drop all existing policies for a clean slate
    FOR SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='organizations'
    LOOP
    END LOOP;
  END IF;
END$$;

-- Explicitly drop by name if exists
DROP POLICY IF EXISTS "Users can view organizations for their teams" ON public.organizations;
DROP POLICY IF EXISTS "Users can view organizations they belong to" ON public.organizations;
DROP POLICY IF EXISTS "Users can update organizations for their teams" ON public.organizations;
DROP POLICY IF EXISTS "Users can delete organizations for their teams" ON public.organizations;
DROP POLICY IF EXISTS "Users can create organizations" ON public.organizations;

-- Recreate precise policies
CREATE POLICY "Users view their org via profile"
  ON public.organizations
  FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = public.get_current_clerk_user_id()
      AND p.organization_id = organizations.id
  ));

CREATE POLICY "Users insert organizations"
  ON public.organizations
  FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Users update organizations if member"
  ON public.organizations
  FOR UPDATE
  USING (EXISTS (
    SELECT 1
    FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE t.organization_id = organizations.id
      AND tm.user_id = public.get_current_clerk_user_id()
  ));

CREATE POLICY "Users delete organizations if member"
  ON public.organizations
  FOR DELETE
  USING (EXISTS (
    SELECT 1
    FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE t.organization_id = organizations.id
      AND tm.user_id = public.get_current_clerk_user_id()
  ));

-- Teams
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;

-- Drop insecure/duplicate policies
DROP POLICY IF EXISTS "Users can create teams" ON public.teams;
DROP POLICY IF EXISTS "Users can create teams for their organizations" ON public.teams;
DROP POLICY IF EXISTS "Users can view teams they belong to" ON public.teams;
DROP POLICY IF EXISTS "Users can view teams they are members of" ON public.teams;
DROP POLICY IF EXISTS "Users can update teams they are members of" ON public.teams;
DROP POLICY IF EXISTS "Users can delete teams they are members of" ON public.teams;

-- Recreate
CREATE POLICY "Users view teams they are members of"
  ON public.teams
  FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.team_members tm
    WHERE tm.team_id = teams.id AND tm.user_id = public.get_current_clerk_user_id()
  ));

CREATE POLICY "Users create teams in their org"
  ON public.teams
  FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = public.get_current_clerk_user_id()
      AND p.organization_id = teams.organization_id
  ));

CREATE POLICY "Users update teams they are members of"
  ON public.teams
  FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM public.team_members tm
    WHERE tm.team_id = teams.id AND tm.user_id = public.get_current_clerk_user_id()
  ));

CREATE POLICY "Users delete teams they are members of"
  ON public.teams
  FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM public.team_members tm
    WHERE tm.team_id = teams.id AND tm.user_id = public.get_current_clerk_user_id()
  ));

-- Team members
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;

-- Drop permissive policies
DROP POLICY IF EXISTS "Users can view team memberships" ON public.team_members;
DROP POLICY IF EXISTS "Users can insert team memberships" ON public.team_members;
DROP POLICY IF EXISTS "Users can update team memberships" ON public.team_members;
DROP POLICY IF EXISTS "Users can delete team memberships" ON public.team_members;
DROP POLICY IF EXISTS "Users can view their own team memberships" ON public.team_members;

-- Recreate precise policies
CREATE POLICY "Users view their own team memberships"
  ON public.team_members
  FOR SELECT
  USING (user_id = public.get_current_clerk_user_id());

CREATE POLICY "Users insert their own team memberships within their org"
  ON public.team_members
  FOR INSERT
  WITH CHECK (
    user_id = public.get_current_clerk_user_id()
    AND EXISTS (
      SELECT 1
      FROM public.teams t
      JOIN public.profiles p ON p.id = public.get_current_clerk_user_id()
      WHERE t.id = team_members.team_id
        AND p.organization_id = t.organization_id
    )
  );

CREATE POLICY "Users update their own team memberships"
  ON public.team_members
  FOR UPDATE
  USING (user_id = public.get_current_clerk_user_id());

CREATE POLICY "Users delete their own team memberships"
  ON public.team_members
  FOR DELETE
  USING (user_id = public.get_current_clerk_user_id());

-- Portfolios
ALTER TABLE public.portfolios ENABLE ROW LEVEL SECURITY;

-- Archiving column
ALTER TABLE public.portfolios
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

-- Drop DELETE policy (we only allow archive)
DROP POLICY IF EXISTS "Users can delete portfolios for their teams" ON public.portfolios;

-- Ensure other policies use Clerk id
DROP POLICY IF EXISTS "Users can view portfolios for their teams" ON public.portfolios;
DROP POLICY IF EXISTS "Users can create portfolios for their teams" ON public.portfolios;
DROP POLICY IF EXISTS "Users can update portfolios for their teams" ON public.portfolios;

CREATE POLICY "Users view portfolios for their teams"
  ON public.portfolios
  FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.team_members tm
    WHERE tm.team_id = portfolios.team_id AND tm.user_id = public.get_current_clerk_user_id()
  ));

CREATE POLICY "Users create portfolios for their teams"
  ON public.portfolios
  FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.team_members tm
    WHERE tm.team_id = portfolios.team_id AND tm.user_id = public.get_current_clerk_user_id()
  ));

CREATE POLICY "Users update portfolios for their teams"
  ON public.portfolios
  FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM public.team_members tm
    WHERE tm.team_id = portfolios.team_id AND tm.user_id = public.get_current_clerk_user_id()
  ));

-- Products
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- Refresh to ensure Clerk id usage
DROP POLICY IF EXISTS "Users can view products for their portfolios" ON public.products;
DROP POLICY IF EXISTS "Users can create products for their portfolios" ON public.products;
DROP POLICY IF EXISTS "Users can update products for their portfolios" ON public.products;
DROP POLICY IF EXISTS "Users can delete products for their portfolios" ON public.products;

CREATE POLICY "Users view products for their portfolios"
  ON public.products
  FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.portfolios p
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE p.id = products.portfolio_id
      AND tm.user_id = public.get_current_clerk_user_id()
  ));

CREATE POLICY "Users create products for their portfolios"
  ON public.products
  FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.portfolios p
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE p.id = products.portfolio_id
      AND tm.user_id = public.get_current_clerk_user_id()
  ));

CREATE POLICY "Users update products for their portfolios"
  ON public.products
  FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM public.portfolios p
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE p.id = products.portfolio_id
      AND tm.user_id = public.get_current_clerk_user_id()
  ));

CREATE POLICY "Users delete products for their portfolios"
  ON public.products
  FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM public.portfolios p
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE p.id = products.portfolio_id
      AND tm.user_id = public.get_current_clerk_user_id()
  ));

-- Pods (fix the Clerk id and add update/delete)
ALTER TABLE public.pods ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view pods for their products" ON public.pods;
DROP POLICY IF EXISTS "Users can create pods for their products" ON public.pods;
DROP POLICY IF EXISTS "Users can update pods for their products" ON public.pods;
DROP POLICY IF EXISTS "Users can delete pods for their products" ON public.pods;

CREATE POLICY "Users view pods for their products"
  ON public.pods
  FOR SELECT
  USING (EXISTS (
    SELECT 1
    FROM public.products pr
    JOIN public.portfolios p ON p.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = pods.product_id
      AND tm.user_id = public.get_current_clerk_user_id()
  ));

CREATE POLICY "Users create pods for their products"
  ON public.pods
  FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1
    FROM public.products pr
    JOIN public.portfolios p ON p.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = pods.product_id
      AND tm.user_id = public.get_current_clerk_user_id()
  ));

CREATE POLICY "Users update pods for their products"
  ON public.pods
  FOR UPDATE
  USING (EXISTS (
    SELECT 1
    FROM public.products pr
    JOIN public.portfolios p ON p.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = pods.product_id
      AND tm.user_id = public.get_current_clerk_user_id()
  ));

CREATE POLICY "Users delete pods for their products"
  ON public.pods
  FOR DELETE
  USING (EXISTS (
    SELECT 1
    FROM public.products pr
    JOIN public.portfolios p ON p.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = pods.product_id
      AND tm.user_id = public.get_current_clerk_user_id()
  ));

-- 4) Data reset: clear down GTM + integrations + derived content
-- Reset the org link on profiles
UPDATE public.profiles SET organization_id = NULL;

-- Delete dependent content first to avoid FK cascades where not needed
DELETE FROM public.narrative_updates;
DELETE FROM public.element_links;
DELETE FROM public.mission_elements;
DELETE FROM public.missions;
DELETE FROM public.messaging_frameworks;
DELETE FROM public.competitors;
DELETE FROM public.icp_data;
DELETE FROM public.cached_articles;
DELETE FROM public.linear_issues;
DELETE FROM public.linear_projects;
DELETE FROM public.linear_releases;
DELETE FROM public.linear_sync_logs;
DELETE FROM public.hubspot_contacts;
DELETE FROM public.hubspot_companies;
DELETE FROM public.hubspot_deals;
DELETE FROM public.hubspot_sync_logs;
DELETE FROM public.integration_sources;
DELETE FROM public.gtm_roadmap;
DELETE FROM public.documents;
DELETE FROM public.integrations_public;
DELETE FROM public.integrations;

-- Core hierarchy
DELETE FROM public.pods;
DELETE FROM public.products;
DELETE FROM public.portfolios;
DELETE FROM public.team_members;
DELETE FROM public.teams;
DELETE FROM public.organizations;

-- Optional: clear audit logs as part of reset
DELETE FROM public.audit_logs;
