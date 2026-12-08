CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  CREATE ROLE service_role NOLOGIN;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END;
$$;

CREATE TABLE public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL
);

CREATE TABLE public.service_areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  domain TEXT NOT NULL,
  ready BOOLEAN NOT NULL DEFAULT false,
  UNIQUE (organization_id, slug)
);

CREATE TYPE public.star_direction AS ENUM (
  'product_to_sales', 'sales_to_product', 'marketing_to_product',
  'product_to_marketing', 'cross_functional'
);
CREATE TYPE public.star_trigger_type AS ENUM ('webhook', 'schedule', 'manual', 'event');
CREATE TYPE public.star_autonomy_level AS ENUM ('auto', 'notify', 'approve');
CREATE TYPE public.star_execution_status AS ENUM (
  'queued', 'running', 'awaiting_approval', 'approved', 'completed', 'failed'
);

CREATE TABLE public.star_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  direction public.star_direction NOT NULL DEFAULT 'cross_functional',
  trigger_type public.star_trigger_type NOT NULL DEFAULT 'manual',
  autonomy_level public.star_autonomy_level NOT NULL DEFAULT 'approve',
  canvas_data JSONB DEFAULT '{"nodes":[],"edges":[]}'::jsonb,
  enabled BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE public.service_area_procedures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_area_id UUID NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  star_definition_id UUID NOT NULL REFERENCES public.star_definitions(id) ON DELETE CASCADE,
  procedure_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'staged', 'live')),
  UNIQUE (service_area_id, procedure_key),
  UNIQUE (star_definition_id)
);

CREATE TABLE public.policy_packs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id UUID NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  pack_key TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'review', 'published', 'retired')),
  version INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT false,
  approved_at TIMESTAMPTZ,
  UNIQUE (organization_id, pack_key, version)
);

CREATE UNIQUE INDEX uniq_policy_packs_active_per_area
  ON public.policy_packs(service_area_id) WHERE is_active;

CREATE TABLE public.service_decision_models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id UUID NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  policy_pack_id UUID REFERENCES public.policy_packs(id) ON DELETE SET NULL,
  model_key TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'review', 'published', 'retired')),
  version INTEGER NOT NULL DEFAULT 1,
  model JSONB NOT NULL DEFAULT '{}'::jsonb,
  compilation_report JSONB NOT NULL DEFAULT '{}'::jsonb,
  validation_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (validation_status IN ('pending', 'ready', 'blocked', 'failed')),
  model_hash TEXT,
  is_active BOOLEAN NOT NULL DEFAULT false,
  published_at TIMESTAMPTZ,
  UNIQUE (organization_id, model_key, version)
);

CREATE UNIQUE INDEX uniq_service_decision_models_active_per_area
  ON public.service_decision_models(service_area_id) WHERE is_active;

CREATE TABLE public.star_executions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  star_id UUID NOT NULL REFERENCES public.star_definitions(id) ON DELETE CASCADE,
  status public.star_execution_status NOT NULL DEFAULT 'queued',
  outputs JSONB DEFAULT '{}'::jsonb,
  started_at TIMESTAMPTZ
);
