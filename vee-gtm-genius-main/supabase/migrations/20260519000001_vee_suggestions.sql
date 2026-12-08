-- ─────────────────────────────────────────────────────────────────────────────
-- vee_suggestions — generic suggestion inbox for GTM HQ artefacts.
--
-- For versioned artefacts (positioning, messaging) we have purpose-built
-- `_suggestions` tables already; this table covers the flat-upsert and
-- parent-with-children artefacts (icp, personas, value_proposition,
-- battlecards, launch_plans, enablement) where no native inbox exists.
--
-- Schema is intentionally a superset of positioning_suggestions so a future
-- consolidation is easy.
-- ─────────────────────────────────────────────────────────────────────────────

-- `suggestion_status` already exists (positioning canvas migration 20250902125133).

CREATE TABLE IF NOT EXISTS public.vee_suggestions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  object_key TEXT NOT NULL,                  -- VeeObjectKey: 'icp' | 'personas' | …
  record_selector JSONB NOT NULL DEFAULT '{}'::jsonb,  -- SelectorSpec (singleton | by_id | by_field)
  target_path TEXT,                          -- dot-path into the record, e.g. 'firmographics.industries'
  proposed_value JSONB NOT NULL,
  current_value JSONB,                       -- snapshot at suggestion time
  rationale TEXT,
  sources JSONB DEFAULT '[]'::jsonb,         -- [{type, ref, url, ...}]
  confidence DOUBLE PRECISION,               -- 0-1
  status public.suggestion_status NOT NULL DEFAULT 'pending',
  created_by TEXT NOT NULL,                  -- 'agent:<star_id>' or user_id
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  applied_by TEXT,
  applied_at TIMESTAMPTZ,
  dismissed_reason TEXT,
  dismissed_at TIMESTAMPTZ,
  execution_id UUID,                         -- back-ref to star_executions
  node_id TEXT,                              -- back-ref to writing node
  brief_snapshot TEXT                        -- the action brief that produced this suggestion
);

CREATE INDEX IF NOT EXISTS ix_vee_suggestions_product_object_status
  ON public.vee_suggestions (product_id, object_key, status);

CREATE INDEX IF NOT EXISTS ix_vee_suggestions_execution
  ON public.vee_suggestions (execution_id, node_id);

CREATE INDEX IF NOT EXISTS ix_vee_suggestions_org
  ON public.vee_suggestions (organization_id, status);

ALTER TABLE public.vee_suggestions ENABLE ROW LEVEL SECURITY;

-- SELECT — team members of the product owner can read
DROP POLICY IF EXISTS sel_vee_suggestions ON public.vee_suggestions;
CREATE POLICY sel_vee_suggestions
  ON public.vee_suggestions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p  ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = vee_suggestions.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- INSERT — same membership check; service_role bypasses
DROP POLICY IF EXISTS ins_vee_suggestions ON public.vee_suggestions;
CREATE POLICY ins_vee_suggestions
  ON public.vee_suggestions
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p  ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = vee_suggestions.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- UPDATE — accept/reject/apply
DROP POLICY IF EXISTS upd_vee_suggestions ON public.vee_suggestions;
CREATE POLICY upd_vee_suggestions
  ON public.vee_suggestions
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p  ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = vee_suggestions.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- DELETE — also team-scoped
DROP POLICY IF EXISTS del_vee_suggestions ON public.vee_suggestions;
CREATE POLICY del_vee_suggestions
  ON public.vee_suggestions
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p  ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = vee_suggestions.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

COMMENT ON TABLE public.vee_suggestions IS
  'Agent-flow generated suggestions for GTM HQ artefacts that lack a native suggestions table.';
