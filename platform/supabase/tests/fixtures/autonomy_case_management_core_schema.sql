CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$ BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL
);
CREATE TABLE public.teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE
);
CREATE TABLE public.team_members (
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  PRIMARY KEY(team_id, user_id)
);
CREATE OR REPLACE FUNCTION public.get_current_clerk_user_id()
RETURNS text LANGUAGE sql STABLE AS $$ SELECT 'test-user'::text $$;
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

CREATE TABLE public.service_areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  slug text NOT NULL,
  name text NOT NULL,
  domain text NOT NULL,
  UNIQUE(organization_id, slug)
);
CREATE TABLE public.star_executions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid()
);
CREATE TABLE public.node_executions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  execution_id uuid REFERENCES public.star_executions(id) ON DELETE CASCADE,
  node_id text
);
CREATE TABLE public.policy_packs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid()
);
CREATE TABLE public.service_decision_models (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid()
);
