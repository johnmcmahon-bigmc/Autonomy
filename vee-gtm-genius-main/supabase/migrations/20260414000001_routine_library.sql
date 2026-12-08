-- ============================================================================
-- Routine Library & Versioning
-- ============================================================================
-- Phase 5: routine_library — shared reusable workflow fragments
-- Phase 6: routine_versions — immutable version snapshots
-- ============================================================================

-- ── routine_library ─────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.routine_library (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  description     TEXT DEFAULT '',
  category        TEXT DEFAULT 'general',
  tags            TEXT[] DEFAULT '{}',
  routine_data    JSONB NOT NULL DEFAULT '{}',
  visibility      TEXT NOT NULL DEFAULT 'team' CHECK (visibility IN ('private', 'team', 'public')),
  created_by      UUID NOT NULL,
  latest_version  INTEGER NOT NULL DEFAULT 1,
  is_locked       BOOLEAN NOT NULL DEFAULT false,
  published_at    TIMESTAMPTZ DEFAULT now(),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_routine_library_org
  ON public.routine_library(organization_id);

CREATE INDEX IF NOT EXISTS idx_routine_library_created_by
  ON public.routine_library(created_by);

CREATE INDEX IF NOT EXISTS idx_routine_library_visibility
  ON public.routine_library(visibility);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION public.update_routine_library_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_routine_library_updated_at
  BEFORE UPDATE ON public.routine_library
  FOR EACH ROW
  EXECUTE FUNCTION public.update_routine_library_updated_at();

-- RLS
ALTER TABLE public.routine_library ENABLE ROW LEVEL SECURITY;

-- Service role bypass
CREATE POLICY routine_library_service_bypass ON public.routine_library
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Team members can read team/public routines in their org
CREATE POLICY routine_library_select ON public.routine_library
  FOR SELECT
  TO authenticated
  USING (
    (visibility = 'public')
    OR
    (
      visibility IN ('team', 'private')
      AND organization_id IN (
        SELECT t.organization_id
        FROM public.team_members tm
        JOIN public.teams t ON t.id = tm.team_id
        WHERE tm.user_id = auth.uid()
      )
      AND (visibility = 'team' OR created_by = auth.uid())
    )
  );

-- Only creator can insert
CREATE POLICY routine_library_insert ON public.routine_library
  FOR INSERT
  TO authenticated
  WITH CHECK (created_by = auth.uid());

-- Only creator can update
CREATE POLICY routine_library_update ON public.routine_library
  FOR UPDATE
  TO authenticated
  USING (created_by = auth.uid())
  WITH CHECK (created_by = auth.uid());

-- Only creator can delete
CREATE POLICY routine_library_delete ON public.routine_library
  FOR DELETE
  TO authenticated
  USING (created_by = auth.uid());


-- ── routine_versions ────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.routine_versions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  routine_id   UUID NOT NULL REFERENCES public.routine_library(id) ON DELETE CASCADE,
  version      INTEGER NOT NULL,
  routine_data JSONB NOT NULL DEFAULT '{}',
  changelog    TEXT DEFAULT '',
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_by UUID NOT NULL,
  UNIQUE(routine_id, version)
);

CREATE INDEX IF NOT EXISTS idx_routine_versions_routine
  ON public.routine_versions(routine_id);

-- RLS
ALTER TABLE public.routine_versions ENABLE ROW LEVEL SECURITY;

-- Service role bypass
CREATE POLICY routine_versions_service_bypass ON public.routine_versions
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Readable if the parent routine is readable (inherit from routine_library)
CREATE POLICY routine_versions_select ON public.routine_versions
  FOR SELECT
  TO authenticated
  USING (
    routine_id IN (SELECT id FROM public.routine_library)
  );

-- Only routine creator can insert versions
CREATE POLICY routine_versions_insert ON public.routine_versions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    routine_id IN (
      SELECT id FROM public.routine_library WHERE created_by = auth.uid()
    )
  );
