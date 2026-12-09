-- Outcome Agent — deliverables, step-level telemetry and live XFlow streaming.
--
-- Three things this adds:
--   1. Deliverables. An agent that investigates a complaint has to hand back
--      artefacts (a timeline, a determination, a draft Stage 1 response), not
--      just a status. They are first-class, versioned per run, and addressable
--      by downstream nodes.
--   2. Telemetry the XFlow header can total honestly: tokens, cost, systems
--      touched, records disclosed, and the run's resolved objective.
--   3. Realtime publication so XFlow can render the trail as it happens rather
--      than polling for it.

-- ── New action and run states ────────────────────────────────────────────────
-- 'deliverable'       — the agent drafted a declared artefact.
-- 'control_evaluation'— a governed decision area was evaluated before acting.
ALTER TABLE public.agent_actions DROP CONSTRAINT IF EXISTS agent_actions_action_type_check;
ALTER TABLE public.agent_actions ADD CONSTRAINT agent_actions_action_type_check
  CHECK (action_type IN (
    'observe','plan','capability_call','clarification','approval_request',
    'completion_check','escalation','stop','deliverable','control_evaluation'
  ));

-- 'continuing' — the run exhausted its wall-clock slice with budget remaining
-- and is waiting to be re-invoked. Every hosted function invocation has a hard
-- ceiling well below an agent's useful lifetime, so a long run is executed as a
-- series of slices against the same durable run row.
ALTER TABLE public.agent_runs DROP CONSTRAINT IF EXISTS agent_runs_status_check;
ALTER TABLE public.agent_runs ADD CONSTRAINT agent_runs_status_check
  CHECK (status IN (
    'pending','running','continuing','awaiting_input','awaiting_approval',
    'completed','escalated','blocked','failed','cancelled'
  ));

-- ── Run-level telemetry ──────────────────────────────────────────────────────
ALTER TABLE public.agent_runs
  ADD COLUMN IF NOT EXISTS resolved_objective text,
  ADD COLUMN IF NOT EXISTS prompt_tokens integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS completion_tokens integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS model_calls integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS systems_accessed text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS records_read integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS deliverable_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS next_sequence integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS slice_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS capability_drift jsonb NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.agent_runs.resolved_objective IS
  'The objective after upstream token interpolation — what the agent was actually asked, for audit.';
COMMENT ON COLUMN public.agent_runs.capability_drift IS
  'Capabilities granted by the published contract that were unavailable at run time. The run degrades and escalates rather than failing the Procedure.';
COMMENT ON COLUMN public.agent_runs.next_sequence IS
  'Next action sequence number, so a resumed slice never collides with the previous one.';

-- ── Deliverables ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.agent_run_deliverables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  agent_run_id uuid NOT NULL REFERENCES public.agent_runs(id) ON DELETE CASCADE,
  action_id uuid REFERENCES public.agent_actions(id) ON DELETE SET NULL,
  deliverable_key text NOT NULL,
  label text NOT NULL,
  format text NOT NULL DEFAULT 'markdown'
    CHECK (format IN ('text','markdown','timeline','determination','json')),
  content jsonb NOT NULL,
  evidence_action_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
  -- A deliverable is a proposal until a person accepts it. Nothing downstream
  -- may treat generated content as an approved decision.
  status text NOT NULL DEFAULT 'proposed'
    CHECK (status IN ('proposed','accepted','rejected','superseded')),
  sensitivity text NOT NULL DEFAULT 'personal'
    CHECK (sensitivity IN ('operational','personal','special_category')),
  revision integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agent_run_id, deliverable_key, revision)
);

CREATE INDEX IF NOT EXISTS idx_agent_run_deliverables_run
  ON public.agent_run_deliverables (agent_run_id, created_at);

COMMENT ON TABLE public.agent_run_deliverables IS
  'Artefacts an Outcome Agent produced (timeline, determination, draft response). Always proposed until a person accepts them.';

ALTER TABLE public.agent_run_deliverables ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS agent_run_deliverables_member_read ON public.agent_run_deliverables;
CREATE POLICY agent_run_deliverables_member_read ON public.agent_run_deliverables
  FOR SELECT TO authenticated USING (
    sensitivity <> 'special_category' AND EXISTS (
      SELECT 1 FROM public.workspace_role_assignments wra
      WHERE wra.organization_id = agent_run_deliverables.organization_id
        AND wra.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS agent_run_deliverables_service_write ON public.agent_run_deliverables;
CREATE POLICY agent_run_deliverables_service_write ON public.agent_run_deliverables
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- ── Live streaming into XFlow ────────────────────────────────────────────────
-- Realtime replication needs full row identity for updates, otherwise a status
-- change arrives without the columns the timeline header reads.
ALTER TABLE public.agent_runs REPLICA IDENTITY FULL;
ALTER TABLE public.agent_actions REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='agent_runs') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.agent_runs;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='agent_actions') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.agent_actions;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='agent_events') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.agent_events;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='agent_run_deliverables') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.agent_run_deliverables;
  END IF;
EXCEPTION WHEN undefined_object THEN
  -- Isolated test databases do not define the Supabase Realtime publication.
  NULL;
END $$;
