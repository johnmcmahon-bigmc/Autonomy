-- ─────────────────────────────────────────────────────────────────────────────
-- vee_write_log — idempotent audit log for agent-flow writes to GTM HQ.
--
-- Every successful invocation of gtm-hq-writer (and direct vee writes from
-- star-executor) inserts one row keyed by (execution_id, node_id, object_key,
-- payload_hash). On retry, the unique constraint short-circuits and we return
-- the cached result so star-executor-resume is safe to fire repeatedly.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.vee_write_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key TEXT NOT NULL UNIQUE,      -- hash(execution_id + node_id + object_key + payload_hash)
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  execution_id UUID NOT NULL,                -- back-ref to star_executions (no FK so logs survive star deletion)
  node_id TEXT NOT NULL,
  star_id UUID,                              -- back-ref for reverse lookups
  object_key TEXT NOT NULL,                  -- VeeObjectKey
  write_mode TEXT NOT NULL,                  -- 'suggest' | 'draft_version' | 'patch_active'
  record_selector JSONB NOT NULL DEFAULT '{}'::jsonb,
  intent_contract TEXT,
  brief TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,   -- normalized patches that were applied
  result JSONB NOT NULL DEFAULT '{}'::jsonb,    -- { suggestion_ids?, record_ids?, updated_paths?, dryRun? }
  validation_report JSONB,                    -- LLM validation output (Phase 3)
  status TEXT NOT NULL DEFAULT 'completed',   -- 'completed' | 'rejected' | 'dry_run'
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_vee_write_log_execution
  ON public.vee_write_log (execution_id, node_id);

CREATE INDEX IF NOT EXISTS ix_vee_write_log_product_object
  ON public.vee_write_log (product_id, object_key, created_at DESC);

CREATE INDEX IF NOT EXISTS ix_vee_write_log_star
  ON public.vee_write_log (star_id, created_at DESC);

ALTER TABLE public.vee_write_log ENABLE ROW LEVEL SECURITY;

-- SELECT — team members can audit
DROP POLICY IF EXISTS sel_vee_write_log ON public.vee_write_log;
CREATE POLICY sel_vee_write_log
  ON public.vee_write_log
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.products pr
      JOIN public.portfolios p  ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = vee_write_log.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- INSERT is service-role-only; no policy needed beyond default deny.
-- No UPDATE/DELETE policies — the log is append-only and immutable.

COMMENT ON TABLE public.vee_write_log IS
  'Append-only audit log of agent-flow writes to GTM HQ. Idempotency keyed via idempotency_key.';
