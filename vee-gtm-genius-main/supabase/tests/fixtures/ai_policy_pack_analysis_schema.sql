CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$ BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL
);

CREATE TABLE public.service_areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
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

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TABLE public.policy_packs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id uuid NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  pack_key text NOT NULL,
  name text NOT NULL,
  description text,
  status text NOT NULL DEFAULT 'draft',
  version integer NOT NULL DEFAULT 1,
  jurisdiction text,
  owner_role text,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.knowledge_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id uuid REFERENCES public.service_areas(id) ON DELETE CASCADE,
  document_key text NOT NULL,
  title text NOT NULL,
  document_type text NOT NULL,
  authority_level smallint NOT NULL DEFAULT 50,
  binding_status text NOT NULL DEFAULT 'advisory',
  jurisdiction text,
  source_url text,
  source_publisher text,
  version_label text,
  checksum text,
  indexing_status text NOT NULL DEFAULT 'pending',
  owner_role text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.internal_knowledge_chunks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  knowledge_document_id uuid NOT NULL REFERENCES public.knowledge_documents(id) ON DELETE CASCADE,
  chunk_index integer NOT NULL,
  content text,
  title text,
  uri text
);

CREATE TABLE public.policy_pack_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_pack_id uuid NOT NULL REFERENCES public.policy_packs(id) ON DELETE CASCADE,
  knowledge_document_id uuid NOT NULL REFERENCES public.knowledge_documents(id) ON DELETE CASCADE,
  precedence integer NOT NULL DEFAULT 100,
  purpose text NOT NULL DEFAULT 'evidence',
  UNIQUE(policy_pack_id, knowledge_document_id)
);

CREATE TABLE public.policy_pack_controls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_pack_id uuid NOT NULL REFERENCES public.policy_packs(id) ON DELETE CASCADE,
  control_key text NOT NULL,
  statement_type text NOT NULL CHECK (statement_type IN ('must','must_not','requires_review')),
  statement text NOT NULL,
  target_decisions text[] NOT NULL DEFAULT '{}',
  conditions jsonb NOT NULL DEFAULT '[]'::jsonb,
  required_facts text[] NOT NULL DEFAULT '{}',
  result jsonb NOT NULL DEFAULT '{}'::jsonb,
  severity text NOT NULL DEFAULT 'blocking' CHECK (severity IN ('advisory','blocking','critical')),
  on_violation text NOT NULL DEFAULT 'human_review' CHECK (on_violation IN ('halt','human_review','redact_and_continue')),
  source_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
  rationale text,
  owner_role text,
  status text NOT NULL DEFAULT 'draft',
  origin text NOT NULL DEFAULT 'human_authored'
    CONSTRAINT policy_pack_controls_origin_check
    CHECK (origin IN ('human_authored','compiler_amendment','legacy_migration')),
  approved_by text,
  approved_at timestamptz,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(policy_pack_id, control_key)
);

CREATE OR REPLACE FUNCTION public._policy_pack_assert_member(
  p_service_area_id uuid,
  p_user_id text
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.service_areas sa
    JOIN public.teams t ON t.organization_id = sa.organization_id
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE sa.id = p_service_area_id
      AND tm.user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation' USING ERRCODE = '42501';
  END IF;
END;
$$;
