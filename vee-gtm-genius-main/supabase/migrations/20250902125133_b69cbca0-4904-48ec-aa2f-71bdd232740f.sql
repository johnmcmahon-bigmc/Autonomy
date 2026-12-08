
-- 1) Enum types
DO $$ BEGIN
  CREATE TYPE public.positioning_status AS ENUM ('draft','active','archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.suggestion_status AS ENUM ('pending','applied','dismissed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2) Positioning canvas versions (one row per version)
CREATE TABLE IF NOT EXISTS public.positioning_canvas_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  name TEXT,
  description TEXT,
  status public.positioning_status NOT NULL DEFAULT 'draft',
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Uniqueness: one version number per product
CREATE UNIQUE INDEX IF NOT EXISTS ux_positioning_canvas_versions_product_version
  ON public.positioning_canvas_versions (product_id, version);

-- Only one active canvas per product
CREATE UNIQUE INDEX IF NOT EXISTS ux_positioning_canvas_versions_one_active
  ON public.positioning_canvas_versions (product_id)
  WHERE status = 'active';

-- Common filter
CREATE INDEX IF NOT EXISTS ix_positioning_canvas_versions_product
  ON public.positioning_canvas_versions (product_id);

-- Updated_at trigger (reusing existing helper)
DROP TRIGGER IF EXISTS tr_positioning_canvas_versions_updated_at ON public.positioning_canvas_versions;
CREATE TRIGGER tr_positioning_canvas_versions_updated_at
  BEFORE UPDATE ON public.positioning_canvas_versions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3) Immutable history of changes/actions
CREATE TABLE IF NOT EXISTS public.positioning_canvas_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  canvas_id UUID REFERENCES public.positioning_canvas_versions(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  version INTEGER,
  user_id TEXT,
  action TEXT NOT NULL,                      -- e.g., 'save','apply_suggestion','dismiss','activate'
  field_path TEXT,                           -- e.g., 'anchors.primary.category'
  old_value JSONB,
  new_value JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_positioning_canvas_history_product
  ON public.positioning_canvas_history (product_id, created_at DESC);

-- 4) Suggestions inbox
CREATE TABLE IF NOT EXISTS public.positioning_suggestions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  canvas_id UUID REFERENCES public.positioning_canvas_versions(id) ON DELETE SET NULL,
  target_path TEXT NOT NULL,                 -- JSON path (dot notation)
  proposed_value JSONB NOT NULL,
  rationale TEXT,
  sources TEXT[] NOT NULL DEFAULT '{}',
  status public.suggestion_status NOT NULL DEFAULT 'pending',
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  applied_by TEXT,
  applied_at TIMESTAMPTZ,
  dismissed_reason TEXT,
  dismissed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS ix_positioning_suggestions_product_status
  ON public.positioning_suggestions (product_id, status);

-- 5) Soft edit locks
CREATE TABLE IF NOT EXISTS public.positioning_canvas_locks (
  product_id UUID PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
  locked_by TEXT NOT NULL,
  locked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS tr_positioning_canvas_locks_updated_at ON public.positioning_canvas_locks;
CREATE TRIGGER tr_positioning_canvas_locks_updated_at
  BEFORE UPDATE ON public.positioning_canvas_locks
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 6) Row Level Security
ALTER TABLE public.positioning_canvas_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.positioning_canvas_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.positioning_suggestions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.positioning_canvas_locks ENABLE ROW LEVEL SECURITY;

-- Helper predicate: user is a member of the team that owns the product
-- Pattern used widely in this DB: products -> portfolios -> team_members
-- SELECT
DROP POLICY IF EXISTS sel_positioning_canvas_versions ON public.positioning_canvas_versions;
CREATE POLICY sel_positioning_canvas_versions
  ON public.positioning_canvas_versions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = positioning_canvas_versions.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS ins_positioning_canvas_versions ON public.positioning_canvas_versions;
CREATE POLICY ins_positioning_canvas_versions
  ON public.positioning_canvas_versions
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = positioning_canvas_versions.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS upd_positioning_canvas_versions ON public.positioning_canvas_versions;
CREATE POLICY upd_positioning_canvas_versions
  ON public.positioning_canvas_versions
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = positioning_canvas_versions.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS del_positioning_canvas_versions ON public.positioning_canvas_versions;
CREATE POLICY del_positioning_canvas_versions
  ON public.positioning_canvas_versions
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = positioning_canvas_versions.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- History (read+insert only; immutable)
DROP POLICY IF EXISTS sel_positioning_canvas_history ON public.positioning_canvas_history;
CREATE POLICY sel_positioning_canvas_history
  ON public.positioning_canvas_history
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = positioning_canvas_history.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS ins_positioning_canvas_history ON public.positioning_canvas_history;
CREATE POLICY ins_positioning_canvas_history
  ON public.positioning_canvas_history
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = positioning_canvas_history.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- Suggestions (full CRUD for team members)
DROP POLICY IF EXISTS sel_positioning_suggestions ON public.positioning_suggestions;
CREATE POLICY sel_positioning_suggestions
  ON public.positioning_suggestions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = positioning_suggestions.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS ins_positioning_suggestions ON public.positioning_suggestions;
CREATE POLICY ins_positioning_suggestions
  ON public.positioning_suggestions
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = positioning_suggestions.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS upd_positioning_suggestions ON public.positioning_suggestions;
CREATE POLICY upd_positioning_suggestions
  ON public.positioning_suggestions
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = positioning_suggestions.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS del_positioning_suggestions ON public.positioning_suggestions;
CREATE POLICY del_positioning_suggestions
  ON public.positioning_suggestions
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = positioning_suggestions.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- Locks (full CRUD for team members)
DROP POLICY IF EXISTS sel_positioning_canvas_locks ON public.positioning_canvas_locks;
CREATE POLICY sel_positioning_canvas_locks
  ON public.positioning_canvas_locks
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = positioning_canvas_locks.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS ins_positioning_canvas_locks ON public.positioning_canvas_locks;
CREATE POLICY ins_positioning_canvas_locks
  ON public.positioning_canvas_locks
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = positioning_canvas_locks.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS upd_positioning_canvas_locks ON public.positioning_canvas_locks;
CREATE POLICY upd_positioning_canvas_locks
  ON public.positioning_canvas_locks
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = positioning_canvas_locks.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS del_positioning_canvas_locks ON public.positioning_canvas_locks;
CREATE POLICY del_positioning_canvas_locks
  ON public.positioning_canvas_locks
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = positioning_canvas_locks.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- 7) RPC: get active canvas for a product under RLS
CREATE OR REPLACE FUNCTION public.get_active_positioning_canvas(p_user_id text, p_product_id uuid)
RETURNS SETOF public.positioning_canvas_versions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM set_config('app.current_user_id', p_user_id, true);

  RETURN QUERY
  SELECT *
  FROM public.positioning_canvas_versions
  WHERE product_id = p_product_id
    AND status = 'active'
  ORDER BY updated_at DESC
  LIMIT 1;
END;
$$;
