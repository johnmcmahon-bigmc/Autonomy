-- ============================================================================
-- Website synchronisation for Add Source (PRD Phase 3 / FR3)
-- ============================================================================
-- A website source keeps a page, section or curated list of URLs current. Each
-- crawled page is inventoried in website_source_pages with a content hash so an
-- unchanged page is not reprocessed, and a substantive change produces a new
-- version of its governed knowledge_document (indexed via ingest-knowledge).
-- The crawler runs as a service-role edge function; the config is created from
-- the UI via a SECURITY DEFINER RPC (same model as create_knowledge_source).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.website_sources (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id    UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id    UUID REFERENCES public.service_areas(id) ON DELETE CASCADE,
  name               TEXT NOT NULL,
  start_url          TEXT NOT NULL,
  scope_type         TEXT NOT NULL DEFAULT 'section' CHECK (scope_type IN ('single_page','section','domain','sitemap')),
  allowed_domains    TEXT[] NOT NULL DEFAULT '{}',
  include_patterns   TEXT[] NOT NULL DEFAULT '{}',
  exclude_patterns   TEXT[] NOT NULL DEFAULT '{}',
  crawl_depth        INTEGER NOT NULL DEFAULT 1 CHECK (crawl_depth BETWEEN 0 AND 4),
  max_pages          INTEGER NOT NULL DEFAULT 25 CHECK (max_pages BETWEEN 1 AND 200),
  schedule           TEXT NOT NULL DEFAULT 'manual' CHECK (schedule IN ('manual','daily','weekly','monthly')),
  on_change          TEXT NOT NULL DEFAULT 'draft' CHECK (on_change IN ('draft','reindex','demo')),
  default_governance JSONB NOT NULL DEFAULT '{}'::jsonb,
  sync_status        TEXT NOT NULL DEFAULT 'idle' CHECK (sync_status IN ('idle','syncing','ok','failed')),
  last_sync_at       TIMESTAMPTZ,
  next_sync_at       TIMESTAMPTZ,
  last_success_at    TIMESTAMPTZ,
  last_error         TEXT,
  page_count         INTEGER NOT NULL DEFAULT 0,
  created_by         TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_website_sources_org ON public.website_sources(organization_id);
CREATE INDEX IF NOT EXISTS idx_website_sources_service ON public.website_sources(service_area_id);

CREATE TABLE IF NOT EXISTS public.website_source_pages (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  website_source_id     UUID NOT NULL REFERENCES public.website_sources(id) ON DELETE CASCADE,
  url                   TEXT NOT NULL,
  canonical_url         TEXT,
  title                 TEXT,
  etag                  TEXT,
  last_modified         TEXT,
  content_hash          TEXT,
  status                TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','changed','removed','error')),
  error_message         TEXT,
  last_seen_at          TIMESTAMPTZ,
  removed_at            TIMESTAMPTZ,
  knowledge_document_id UUID REFERENCES public.knowledge_documents(id) ON DELETE SET NULL,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (website_source_id, url)
);
CREATE INDEX IF NOT EXISTS idx_website_source_pages_source ON public.website_source_pages(website_source_id);

ALTER TABLE public.website_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_source_pages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS website_sources_service_bypass ON public.website_sources;
CREATE POLICY website_sources_service_bypass ON public.website_sources FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS website_source_pages_service_bypass ON public.website_source_pages;
CREATE POLICY website_source_pages_service_bypass ON public.website_source_pages FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Read follows org membership; writes are performed by the crawler (service role)
-- and the create RPC below. Staff may also delete a sync config they can see.
DROP POLICY IF EXISTS website_sources_anon_select ON public.website_sources;
CREATE POLICY website_sources_anon_select ON public.website_sources FOR SELECT TO anon USING (
  organization_id IN (
    SELECT t.organization_id FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  )
);
DROP POLICY IF EXISTS website_sources_anon_delete ON public.website_sources;
CREATE POLICY website_sources_anon_delete ON public.website_sources FOR DELETE TO anon USING (
  organization_id IN (
    SELECT t.organization_id FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  )
);
DROP POLICY IF EXISTS website_source_pages_anon_select ON public.website_source_pages;
CREATE POLICY website_source_pages_anon_select ON public.website_source_pages FOR SELECT TO anon USING (
  website_source_id IN (SELECT id FROM public.website_sources)
);

DROP TRIGGER IF EXISTS set_website_sources_updated_at ON public.website_sources;
CREATE TRIGGER set_website_sources_updated_at BEFORE UPDATE ON public.website_sources
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS set_website_source_pages_updated_at ON public.website_source_pages;
CREATE TRIGGER set_website_source_pages_updated_at BEFORE UPDATE ON public.website_source_pages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Create a website sync config in one SECURITY DEFINER call (org membership
-- enforced), mirroring create_knowledge_source / create_service_area.
CREATE OR REPLACE FUNCTION public.create_website_source(
  p_organization_id    uuid,
  p_service_area_id    uuid,
  p_name               text,
  p_start_url          text,
  p_scope_type         text DEFAULT 'section',
  p_allowed_domains    text[] DEFAULT '{}',
  p_include_patterns   text[] DEFAULT '{}',
  p_exclude_patterns   text[] DEFAULT '{}',
  p_crawl_depth        integer DEFAULT 1,
  p_max_pages          integer DEFAULT 25,
  p_schedule           text DEFAULT 'manual',
  p_on_change          text DEFAULT 'draft',
  p_default_governance jsonb DEFAULT '{}'::jsonb,
  p_user_id            text DEFAULT NULL
)
RETURNS public.website_sources
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_row     public.website_sources;
BEGIN
  IF v_user_id IS NULL OR v_user_id = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE t.organization_id = p_organization_id AND tm.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.website_sources (
    organization_id, service_area_id, name, start_url, scope_type,
    allowed_domains, include_patterns, exclude_patterns, crawl_depth, max_pages,
    schedule, on_change, default_governance, created_by
  ) VALUES (
    p_organization_id, p_service_area_id, p_name, p_start_url, COALESCE(p_scope_type, 'section'),
    COALESCE(p_allowed_domains, '{}'), COALESCE(p_include_patterns, '{}'), COALESCE(p_exclude_patterns, '{}'),
    COALESCE(p_crawl_depth, 1), COALESCE(p_max_pages, 25),
    COALESCE(p_schedule, 'manual'), COALESCE(p_on_change, 'draft'),
    COALESCE(p_default_governance, '{}'::jsonb), v_user_id
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_website_source(
  uuid, uuid, text, text, text, text[], text[], text[], integer, integer, text, text, jsonb, text
) TO anon, authenticated, service_role;

COMMENT ON TABLE public.website_sources IS 'Recurring website syncs — a page, section, domain or sitemap kept current.';
COMMENT ON TABLE public.website_source_pages IS 'Per-URL inventory with content hashes for change detection and version creation.';
