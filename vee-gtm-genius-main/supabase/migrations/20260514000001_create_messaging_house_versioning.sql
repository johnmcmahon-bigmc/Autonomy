-- Messaging House — versioned canvas with suggestions, history, and locks.
--
-- Mirrors the positioning_canvas_* pattern from migration
-- 20250902125133. The pre-existing flat `messaging_frameworks` table
-- (migration 20250717235743) had no hook consuming it; this migration
-- adds the versioned schema. `messaging_frameworks` is intentionally
-- left in place to avoid breaking any external read references — it
-- carries no production data.

-- 1) Enum types -------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.messaging_status AS ENUM ('draft','active','archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- `suggestion_status` already exists from positioning canvas migration.

-- 2) Versions table ---------------------------------------------------
CREATE TABLE IF NOT EXISTS public.messaging_house_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  name TEXT,
  description TEXT,
  status public.messaging_status NOT NULL DEFAULT 'draft',
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_messaging_house_versions_product_version
  ON public.messaging_house_versions (product_id, version);

CREATE UNIQUE INDEX IF NOT EXISTS ux_messaging_house_versions_one_active
  ON public.messaging_house_versions (product_id)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS ix_messaging_house_versions_product
  ON public.messaging_house_versions (product_id);

DROP TRIGGER IF EXISTS tr_messaging_house_versions_updated_at ON public.messaging_house_versions;
CREATE TRIGGER tr_messaging_house_versions_updated_at
  BEFORE UPDATE ON public.messaging_house_versions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3) History (immutable audit log) -----------------------------------
CREATE TABLE IF NOT EXISTS public.messaging_house_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  canvas_id UUID REFERENCES public.messaging_house_versions(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  version INTEGER,
  user_id TEXT,
  action TEXT NOT NULL, -- save | snapshot | activate | apply_suggestion | dismiss_suggestion
  field_path TEXT,
  old_value JSONB,
  new_value JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_messaging_house_history_product
  ON public.messaging_house_history (product_id, created_at DESC);

-- 4) Suggestions inbox ------------------------------------------------
CREATE TABLE IF NOT EXISTS public.messaging_house_suggestions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  canvas_id UUID REFERENCES public.messaging_house_versions(id) ON DELETE SET NULL,
  target_path TEXT NOT NULL,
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

CREATE INDEX IF NOT EXISTS ix_messaging_house_suggestions_product_status
  ON public.messaging_house_suggestions (product_id, status);

-- 5) Soft edit locks --------------------------------------------------
CREATE TABLE IF NOT EXISTS public.messaging_house_locks (
  product_id UUID PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
  locked_by TEXT NOT NULL,
  locked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS tr_messaging_house_locks_updated_at ON public.messaging_house_locks;
CREATE TRIGGER tr_messaging_house_locks_updated_at
  BEFORE UPDATE ON public.messaging_house_locks
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 6) Row Level Security ----------------------------------------------
ALTER TABLE public.messaging_house_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messaging_house_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messaging_house_suggestions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messaging_house_locks ENABLE ROW LEVEL SECURITY;

-- Versions: full CRUD for team members ------------------------------
DROP POLICY IF EXISTS sel_messaging_house_versions ON public.messaging_house_versions;
CREATE POLICY sel_messaging_house_versions
  ON public.messaging_house_versions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = messaging_house_versions.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS ins_messaging_house_versions ON public.messaging_house_versions;
CREATE POLICY ins_messaging_house_versions
  ON public.messaging_house_versions
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = messaging_house_versions.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS upd_messaging_house_versions ON public.messaging_house_versions;
CREATE POLICY upd_messaging_house_versions
  ON public.messaging_house_versions
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = messaging_house_versions.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS del_messaging_house_versions ON public.messaging_house_versions;
CREATE POLICY del_messaging_house_versions
  ON public.messaging_house_versions
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = messaging_house_versions.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- History: read + insert only (immutable audit log) -----------------
DROP POLICY IF EXISTS sel_messaging_house_history ON public.messaging_house_history;
CREATE POLICY sel_messaging_house_history
  ON public.messaging_house_history
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = messaging_house_history.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS ins_messaging_house_history ON public.messaging_house_history;
CREATE POLICY ins_messaging_house_history
  ON public.messaging_house_history
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = messaging_house_history.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- Suggestions: full CRUD --------------------------------------------
DROP POLICY IF EXISTS sel_messaging_house_suggestions ON public.messaging_house_suggestions;
CREATE POLICY sel_messaging_house_suggestions
  ON public.messaging_house_suggestions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = messaging_house_suggestions.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS ins_messaging_house_suggestions ON public.messaging_house_suggestions;
CREATE POLICY ins_messaging_house_suggestions
  ON public.messaging_house_suggestions
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = messaging_house_suggestions.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS upd_messaging_house_suggestions ON public.messaging_house_suggestions;
CREATE POLICY upd_messaging_house_suggestions
  ON public.messaging_house_suggestions
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = messaging_house_suggestions.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS del_messaging_house_suggestions ON public.messaging_house_suggestions;
CREATE POLICY del_messaging_house_suggestions
  ON public.messaging_house_suggestions
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = messaging_house_suggestions.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- Locks: full CRUD --------------------------------------------------
DROP POLICY IF EXISTS sel_messaging_house_locks ON public.messaging_house_locks;
CREATE POLICY sel_messaging_house_locks
  ON public.messaging_house_locks
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = messaging_house_locks.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS ins_messaging_house_locks ON public.messaging_house_locks;
CREATE POLICY ins_messaging_house_locks
  ON public.messaging_house_locks
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = messaging_house_locks.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS upd_messaging_house_locks ON public.messaging_house_locks;
CREATE POLICY upd_messaging_house_locks
  ON public.messaging_house_locks
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = messaging_house_locks.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS del_messaging_house_locks ON public.messaging_house_locks;
CREATE POLICY del_messaging_house_locks
  ON public.messaging_house_locks
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = messaging_house_locks.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- 7) RPC: get active messaging house for a product under RLS --------
CREATE OR REPLACE FUNCTION public.get_active_messaging_house(p_user_id text, p_product_id uuid)
RETURNS SETOF public.messaging_house_versions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM set_config('app.current_user_id', p_user_id, true);

  RETURN QUERY
  SELECT *
  FROM public.messaging_house_versions
  WHERE product_id = p_product_id
    AND status = 'active'
  ORDER BY updated_at DESC
  LIMIT 1;
END;
$$;
