CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL
);

CREATE TABLE public.service_areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  slug text NOT NULL,
  name text NOT NULL,
  description text,
  domain text,
  channels text[] NOT NULL DEFAULT ARRAY['web']::text[],
  connected_systems jsonb NOT NULL DEFAULT '[]'::jsonb,
  guidance jsonb NOT NULL DEFAULT '{}'::jsonb,
  escalation_routes jsonb NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE public.teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id)
);

CREATE TABLE public.team_members (
  team_id uuid NOT NULL REFERENCES public.teams(id),
  user_id text NOT NULL,
  PRIMARY KEY(team_id, user_id)
);

CREATE TABLE public.star_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  canvas_data jsonb NOT NULL DEFAULT '{"nodes":[],"edges":[]}'::jsonb,
  latest_version integer NOT NULL DEFAULT 1
);

CREATE TABLE public.service_area_procedures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_area_id uuid NOT NULL REFERENCES public.service_areas(id),
  star_definition_id uuid NOT NULL REFERENCES public.star_definitions(id),
  procedure_key text NOT NULL,
  intent text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft',
  owner_role text NOT NULL DEFAULT 'Service owner',
  sla_hours integer,
  resident_label text,
  resident_description text,
  discoverable boolean NOT NULL DEFAULT true,
  featured boolean NOT NULL DEFAULT false,
  supported_channels text[] NOT NULL DEFAULT ARRAY['web']::text[],
  sort_order integer NOT NULL DEFAULT 100,
  intent_examples text[] NOT NULL DEFAULT '{}',
  exclusion_examples text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.policy_packs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  service_area_id uuid NOT NULL REFERENCES public.service_areas(id),
  pack_key text NOT NULL,
  name text NOT NULL,
  description text,
  owner_role text,
  status text NOT NULL DEFAULT 'draft',
  version integer NOT NULL DEFAULT 1,
  is_active boolean NOT NULL DEFAULT false,
  approved_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.service_decision_models (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_pack_id uuid NOT NULL REFERENCES public.policy_packs(id),
  model_key text NOT NULL,
  name text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  model_hash text,
  schema_version text NOT NULL DEFAULT '1',
  model jsonb NOT NULL DEFAULT '{}'::jsonb,
  validation_report jsonb NOT NULL DEFAULT '{}'::jsonb,
  validation_status text NOT NULL DEFAULT 'ready',
  status text NOT NULL DEFAULT 'published',
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE public.policy_pack_analysis_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  service_area_id uuid NOT NULL REFERENCES public.service_areas(id),
  policy_pack_id uuid NOT NULL REFERENCES public.policy_packs(id),
  source_manifest_hash text NOT NULL DEFAULT 'manifest',
  status text NOT NULL DEFAULT 'completed',
  model text,
  prompt_version text NOT NULL DEFAULT 'service-blueprint-v2',
  progress jsonb NOT NULL DEFAULT '{}'::jsonb,
  blueprint jsonb NOT NULL DEFAULT '{}'::jsonb,
  source_count integer NOT NULL DEFAULT 1,
  proposal_count integer NOT NULL DEFAULT 0,
  conflict_count integer NOT NULL DEFAULT 0,
  error_message text,
  created_by text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.policy_control_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_run_id uuid NOT NULL REFERENCES public.policy_pack_analysis_runs(id),
  policy_pack_id uuid NOT NULL REFERENCES public.policy_packs(id),
  proposal_key text NOT NULL,
  confidence numeric NOT NULL DEFAULT 0.9,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.policy_pack_controls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_pack_id uuid NOT NULL REFERENCES public.policy_packs(id),
  control_key text NOT NULL,
  statement_type text NOT NULL DEFAULT 'must',
  statement text NOT NULL,
  target_decisions text[] NOT NULL DEFAULT '{}',
  conditions jsonb NOT NULL DEFAULT '[]'::jsonb,
  required_facts text[] NOT NULL DEFAULT '{}',
  result jsonb NOT NULL DEFAULT '{}'::jsonb,
  severity text NOT NULL DEFAULT 'blocking',
  on_violation text NOT NULL DEFAULT 'human_review',
  source_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
  rationale text,
  owner_role text,
  status text NOT NULL DEFAULT 'approved',
  origin text NOT NULL DEFAULT 'human_authored',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.case_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  service_area_id uuid NOT NULL REFERENCES public.service_areas(id),
  case_type_key text NOT NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  is_enabled boolean NOT NULL DEFAULT true
);

CREATE TABLE public.case_type_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_type_id uuid NOT NULL REFERENCES public.case_types(id),
  version integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'published',
  schema jsonb NOT NULL DEFAULT '{"properties":[]}'::jsonb,
  layout jsonb NOT NULL DEFAULT '{}'::jsonb,
  status_model jsonb NOT NULL DEFAULT '{}'::jsonb,
  sla_model jsonb NOT NULL DEFAULT '{}'::jsonb,
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  schema_hash text,
  published_at timestamptz
);

CREATE TABLE public.procedure_invocation_contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  service_area_procedure_id uuid NOT NULL REFERENCES public.service_area_procedures(id),
  version integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'draft',
  contract jsonb NOT NULL,
  checksum text,
  approved_by text,
  approved_at timestamptz,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(service_area_procedure_id, version)
);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;
