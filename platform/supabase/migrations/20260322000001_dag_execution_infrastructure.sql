-- ── DAG Execution Infrastructure ─────────────────────────────────────────────
-- Phase 1: node_executions, token_usage_logs, star_executions additions
-- Enables: idempotent node caching, async suspension, token FinOps, HITL critique

-- ── node_executions ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.node_executions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  execution_id UUID REFERENCES public.star_executions(id) ON DELETE CASCADE,
  node_id TEXT NOT NULL,
  node_type TEXT NOT NULL,
  -- pending | running | completed | failed | cached | awaiting_async
  status TEXT NOT NULL DEFAULT 'pending',
  input_snapshot JSONB,
  output_snapshot JSONB,
  error_message TEXT,
  retry_count INTEGER DEFAULT 0,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(execution_id, node_id)
);

CREATE INDEX IF NOT EXISTS idx_node_executions_execution_id ON public.node_executions(execution_id);
CREATE INDEX IF NOT EXISTS idx_node_executions_status ON public.node_executions(status);

-- RLS: same pattern as star_executions — service role full access, users via org membership
ALTER TABLE public.node_executions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role can do everything on node_executions"
  ON public.node_executions FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ── token_usage_logs ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.token_usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  execution_id UUID REFERENCES public.star_executions(id) ON DELETE CASCADE,
  node_id TEXT,
  model_id TEXT,
  input_tokens INTEGER,
  output_tokens INTEGER,
  total_cost_usd DECIMAL(12, 6),
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_token_usage_logs_execution_id ON public.token_usage_logs(execution_id);
CREATE INDEX IF NOT EXISTS idx_token_usage_logs_created_at ON public.token_usage_logs(created_at);

ALTER TABLE public.token_usage_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role can do everything on token_usage_logs"
  ON public.token_usage_logs FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Users can read their own org's token logs (via star_executions → star_definitions → organization)
CREATE POLICY "Users can read token_usage_logs for their executions"
  ON public.token_usage_logs FOR SELECT
  USING (
    execution_id IN (
      SELECT se.id FROM public.star_executions se
      JOIN public.star_definitions sd ON se.star_id = sd.id
      JOIN public.teams t ON sd.organization_id = t.organization_id
      JOIN public.team_members tm ON t.id = tm.team_id
      WHERE tm.user_id = (SELECT get_current_clerk_user_id())
    )
  );

-- ── Extend star_executions ───────────────────────────────────────────────────
-- Async suspension: which node is currently waiting for an external callback
ALTER TABLE public.star_executions
  ADD COLUMN IF NOT EXISTS awaiting_async_node TEXT,
  ADD COLUMN IF NOT EXISTS total_cost_usd DECIMAL(12, 6) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS budget_usd DECIMAL(12, 6) DEFAULT 10.00,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

-- Add 'awaiting_async' as a valid status (extend the enum if it exists, else it's just a text check)
-- Note: star_executions.status is an ENUM in the original migration.
-- We add the new value gracefully:
DO $$
BEGIN
  ALTER TYPE star_execution_status ADD VALUE IF NOT EXISTS 'awaiting_async';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
