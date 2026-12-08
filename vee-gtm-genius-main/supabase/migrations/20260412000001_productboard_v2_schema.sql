-- Productboard v2 Schema Upgrade
-- ───────────────────────────────
-- Adds tables for Notes, Objectives, and Initiatives.
-- Adds missing UNIQUE constraints to existing tables (enables batch upsert).
-- Expands productboard_features with v2 columns (hierarchy, tags, custom fields).
-- Adds details JSONB column to sync logs for per-entity-type breakdown.
-- Follows RLS / RPC patterns from 20250726070349 + 20260409120000.

-- ══════════════════════════════════════════════════════════════════════════════
-- 1. ADD MISSING UNIQUE CONSTRAINTS TO EXISTING TABLES
-- ══════════════════════════════════════════════════════════════════════════════

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'pb_features_uniq'
  ) THEN
    ALTER TABLE public.productboard_features
      ADD CONSTRAINT pb_features_uniq UNIQUE (integration_id, productboard_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'pb_releases_uniq'
  ) THEN
    ALTER TABLE public.productboard_releases
      ADD CONSTRAINT pb_releases_uniq UNIQUE (integration_id, productboard_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'pb_components_uniq'
  ) THEN
    ALTER TABLE public.productboard_components
      ADD CONSTRAINT pb_components_uniq UNIQUE (integration_id, productboard_id);
  END IF;
END $$;

-- ══════════════════════════════════════════════════════════════════════════════
-- 2. EXPAND productboard_features WITH V2 COLUMNS
-- ══════════════════════════════════════════════════════════════════════════════

ALTER TABLE public.productboard_features
  ADD COLUMN IF NOT EXISTS feature_type       TEXT,
  ADD COLUMN IF NOT EXISTS parent_feature_id  TEXT,
  ADD COLUMN IF NOT EXISTS tags               JSONB DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS custom_fields      JSONB DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS score              NUMERIC,
  ADD COLUMN IF NOT EXISTS effort             TEXT,
  ADD COLUMN IF NOT EXISTS timeframe_start    DATE,
  ADD COLUMN IF NOT EXISTS timeframe_end      DATE;

-- ══════════════════════════════════════════════════════════════════════════════
-- 3. ADD details COLUMN TO SYNC LOGS
-- ══════════════════════════════════════════════════════════════════════════════

ALTER TABLE public.productboard_sync_logs
  ADD COLUMN IF NOT EXISTS details JSONB DEFAULT '{}';

-- ══════════════════════════════════════════════════════════════════════════════
-- 4. NEW TABLE: productboard_notes
-- ══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.productboard_notes (
  id                      UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id          UUID NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  productboard_id         TEXT NOT NULL,
  title                   TEXT,
  content                 TEXT,
  source_origin           TEXT,          -- 'intercom', 'zendesk', 'api', 'vee', etc.
  tags                    JSONB DEFAULT '[]',
  sentiment               TEXT,
  feature_id              TEXT,          -- linked feature productboard_id
  company_id              TEXT,
  user_email              TEXT,
  url                     TEXT,
  productboard_created_at TIMESTAMPTZ,
  productboard_updated_at TIMESTAMPTZ,
  created_at              TIMESTAMPTZ DEFAULT now(),
  updated_at              TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT pb_notes_uniq UNIQUE (integration_id, productboard_id)
);

-- ══════════════════════════════════════════════════════════════════════════════
-- 5. NEW TABLE: productboard_objectives
-- ══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.productboard_objectives (
  id                      UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id          UUID NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  productboard_id         TEXT NOT NULL,
  name                    TEXT NOT NULL,
  description             TEXT,
  status                  TEXT,
  owner_email             TEXT,
  owner_name              TEXT,
  progress                NUMERIC,
  timeframe_start         DATE,
  timeframe_end           DATE,
  parent_objective_id     TEXT,
  url                     TEXT,
  productboard_created_at TIMESTAMPTZ,
  productboard_updated_at TIMESTAMPTZ,
  created_at              TIMESTAMPTZ DEFAULT now(),
  updated_at              TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT pb_objectives_uniq UNIQUE (integration_id, productboard_id)
);

-- ══════════════════════════════════════════════════════════════════════════════
-- 6. NEW TABLE: productboard_initiatives
-- ══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.productboard_initiatives (
  id                       UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id           UUID NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  productboard_id          TEXT NOT NULL,
  name                     TEXT NOT NULL,
  description              TEXT,
  status                   TEXT,
  owner_email              TEXT,
  timeframe_start          DATE,
  timeframe_end            DATE,
  timeframe_granularity    TEXT,          -- 'day', 'month', 'quarter', 'year'
  objective_ids            JSONB DEFAULT '[]',
  url                      TEXT,
  productboard_created_at  TIMESTAMPTZ,
  productboard_updated_at  TIMESTAMPTZ,
  created_at               TIMESTAMPTZ DEFAULT now(),
  updated_at               TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT pb_initiatives_uniq UNIQUE (integration_id, productboard_id)
);

-- ══════════════════════════════════════════════════════════════════════════════
-- 7. ENABLE RLS ON NEW TABLES
-- ══════════════════════════════════════════════════════════════════════════════

ALTER TABLE public.productboard_notes       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.productboard_objectives  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.productboard_initiatives ENABLE ROW LEVEL SECURITY;

-- ── productboard_notes RLS ──────────────────────────────────────────────────

CREATE POLICY "Service role can manage productboard_notes"
  ON public.productboard_notes FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Users can view productboard_notes for their integrations"
  ON public.productboard_notes FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM integrations i
    JOIN products pr  ON pr.id = i.product_id
    JOIN portfolios p ON p.id  = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE i.id = productboard_notes.integration_id
      AND tm.user_id = (auth.uid())::text
  ));

-- ── productboard_objectives RLS ─────────────────────────────────────────────

CREATE POLICY "Service role can manage productboard_objectives"
  ON public.productboard_objectives FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Users can view productboard_objectives for their integrations"
  ON public.productboard_objectives FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM integrations i
    JOIN products pr  ON pr.id = i.product_id
    JOIN portfolios p ON p.id  = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE i.id = productboard_objectives.integration_id
      AND tm.user_id = (auth.uid())::text
  ));

-- ── productboard_initiatives RLS ────────────────────────────────────────────

CREATE POLICY "Service role can manage productboard_initiatives"
  ON public.productboard_initiatives FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Users can view productboard_initiatives for their integrations"
  ON public.productboard_initiatives FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM integrations i
    JOIN products pr  ON pr.id = i.product_id
    JOIN portfolios p ON p.id  = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE i.id = productboard_initiatives.integration_id
      AND tm.user_id = (auth.uid())::text
  ));

-- ══════════════════════════════════════════════════════════════════════════════
-- 8. UPDATED_AT TRIGGERS FOR NEW TABLES
-- ══════════════════════════════════════════════════════════════════════════════

CREATE TRIGGER update_productboard_notes_updated_at
  BEFORE UPDATE ON public.productboard_notes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_productboard_objectives_updated_at
  BEFORE UPDATE ON public.productboard_objectives
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_productboard_initiatives_updated_at
  BEFORE UPDATE ON public.productboard_initiatives
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ══════════════════════════════════════════════════════════════════════════════
-- 9. INDEXES FOR COMMON QUERY PATTERNS
-- ══════════════════════════════════════════════════════════════════════════════

CREATE INDEX IF NOT EXISTS idx_pb_features_status
  ON public.productboard_features (integration_id, status);

CREATE INDEX IF NOT EXISTS idx_pb_features_component
  ON public.productboard_features (integration_id, component_id);

CREATE INDEX IF NOT EXISTS idx_pb_features_release
  ON public.productboard_features (integration_id, release_id);

CREATE INDEX IF NOT EXISTS idx_pb_releases_date
  ON public.productboard_releases (integration_id, release_date);

CREATE INDEX IF NOT EXISTS idx_pb_notes_integration
  ON public.productboard_notes (integration_id);

CREATE INDEX IF NOT EXISTS idx_pb_notes_feature
  ON public.productboard_notes (integration_id, feature_id);

CREATE INDEX IF NOT EXISTS idx_pb_objectives_integration
  ON public.productboard_objectives (integration_id);

CREATE INDEX IF NOT EXISTS idx_pb_initiatives_integration
  ON public.productboard_initiatives (integration_id);

-- ══════════════════════════════════════════════════════════════════════════════
-- 10. RPC FUNCTIONS (SECURITY DEFINER, Clerk identity pattern)
-- ══════════════════════════════════════════════════════════════════════════════

-- ── get_productboard_notes ──────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_productboard_notes(
  p_user_id        text,
  p_integration_id uuid
)
RETURNS TABLE (
  id                      uuid,
  integration_id          uuid,
  productboard_id         text,
  title                   text,
  content                 text,
  source_origin           text,
  tags                    jsonb,
  sentiment               text,
  feature_id              text,
  company_id              text,
  user_email              text,
  url                     text,
  productboard_created_at timestamptz,
  productboard_updated_at timestamptz,
  created_at              timestamptz,
  updated_at              timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_user_id IS NULL OR p_user_id = '' THEN RETURN; END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM   integrations  i
    JOIN   products      pr ON pr.id      = i.product_id
    JOIN   portfolios    p  ON p.id       = pr.portfolio_id
    JOIN   team_members  tm ON tm.team_id = p.team_id
    WHERE  i.id       = p_integration_id
      AND  tm.user_id = p_user_id
  ) THEN RETURN; END IF;

  RETURN QUERY
  SELECT n.id, n.integration_id, n.productboard_id, n.title, n.content,
         n.source_origin, n.tags, n.sentiment, n.feature_id, n.company_id,
         n.user_email, n.url, n.productboard_created_at, n.productboard_updated_at,
         n.created_at, n.updated_at
  FROM   productboard_notes n
  WHERE  n.integration_id = p_integration_id
  ORDER  BY n.productboard_created_at DESC NULLS LAST
  LIMIT  500;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_productboard_notes(text, uuid) TO authenticated, anon;

-- ── get_productboard_objectives ─────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_productboard_objectives(
  p_user_id        text,
  p_integration_id uuid
)
RETURNS TABLE (
  id                      uuid,
  integration_id          uuid,
  productboard_id         text,
  name                    text,
  description             text,
  status                  text,
  owner_email             text,
  owner_name              text,
  progress                numeric,
  timeframe_start         date,
  timeframe_end           date,
  parent_objective_id     text,
  url                     text,
  productboard_created_at timestamptz,
  productboard_updated_at timestamptz,
  created_at              timestamptz,
  updated_at              timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_user_id IS NULL OR p_user_id = '' THEN RETURN; END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM   integrations  i
    JOIN   products      pr ON pr.id      = i.product_id
    JOIN   portfolios    p  ON p.id       = pr.portfolio_id
    JOIN   team_members  tm ON tm.team_id = p.team_id
    WHERE  i.id       = p_integration_id
      AND  tm.user_id = p_user_id
  ) THEN RETURN; END IF;

  RETURN QUERY
  SELECT o.id, o.integration_id, o.productboard_id, o.name, o.description,
         o.status, o.owner_email, o.owner_name, o.progress,
         o.timeframe_start, o.timeframe_end, o.parent_objective_id,
         o.url, o.productboard_created_at, o.productboard_updated_at,
         o.created_at, o.updated_at
  FROM   productboard_objectives o
  WHERE  o.integration_id = p_integration_id
  ORDER  BY o.name
  LIMIT  500;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_productboard_objectives(text, uuid) TO authenticated, anon;

-- ── get_productboard_initiatives ────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_productboard_initiatives(
  p_user_id        text,
  p_integration_id uuid
)
RETURNS TABLE (
  id                       uuid,
  integration_id           uuid,
  productboard_id          text,
  name                     text,
  description              text,
  status                   text,
  owner_email              text,
  timeframe_start          date,
  timeframe_end            date,
  timeframe_granularity    text,
  objective_ids            jsonb,
  url                      text,
  productboard_created_at  timestamptz,
  productboard_updated_at  timestamptz,
  created_at               timestamptz,
  updated_at               timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_user_id IS NULL OR p_user_id = '' THEN RETURN; END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM   integrations  i
    JOIN   products      pr ON pr.id      = i.product_id
    JOIN   portfolios    p  ON p.id       = pr.portfolio_id
    JOIN   team_members  tm ON tm.team_id = p.team_id
    WHERE  i.id       = p_integration_id
      AND  tm.user_id = p_user_id
  ) THEN RETURN; END IF;

  RETURN QUERY
  SELECT ini.id, ini.integration_id, ini.productboard_id, ini.name, ini.description,
         ini.status, ini.owner_email, ini.timeframe_start, ini.timeframe_end,
         ini.timeframe_granularity, ini.objective_ids, ini.url,
         ini.productboard_created_at, ini.productboard_updated_at,
         ini.created_at, ini.updated_at
  FROM   productboard_initiatives ini
  WHERE  ini.integration_id = p_integration_id
  ORDER  BY ini.name
  LIMIT  500;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_productboard_initiatives(text, uuid) TO authenticated, anon;

-- Notify PostgREST to pick up schema changes
NOTIFY pgrst, 'reload schema';
