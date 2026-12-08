-- Outcome Agent PR 7 — invocation-level runtime audit model.

CREATE TABLE IF NOT EXISTS public.agent_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  star_execution_id uuid NOT NULL REFERENCES public.star_executions(id) ON DELETE CASCADE,
  parent_node_id text NOT NULL,
  agent_contract_id uuid NOT NULL REFERENCES public.agent_contracts(id),
  agent_contract_version integer NOT NULL,
  objective text NOT NULL,
  scope_snapshot jsonb NOT NULL,
  capability_snapshot jsonb NOT NULL,
  control_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb,
  model_profile text NOT NULL CHECK (model_profile IN ('fast','balanced','smart')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','running','awaiting_input','awaiting_approval','completed','escalated','blocked','failed','cancelled')),
  completion_result jsonb,
  action_count integer NOT NULL DEFAULT 0,
  capability_call_count integer NOT NULL DEFAULT 0,
  write_count integer NOT NULL DEFAULT 0,
  clarification_turn_count integer NOT NULL DEFAULT 0,
  consecutive_error_count integer NOT NULL DEFAULT 0,
  credits_used integer NOT NULL DEFAULT 0,
  cost_usd numeric(14,6) NOT NULL DEFAULT 0,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (star_execution_id, parent_node_id)
);

CREATE TABLE IF NOT EXISTS public.agent_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  agent_run_id uuid NOT NULL REFERENCES public.agent_runs(id) ON DELETE CASCADE,
  sequence_number integer NOT NULL CHECK (sequence_number > 0),
  action_type text NOT NULL CHECK (action_type IN ('observe','plan','capability_call','clarification','approval_request','completion_check','escalation','stop')),
  status text NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed','authorised','denied','running','completed','blocked','failed','cancelled')),
  capability_definition_id uuid REFERENCES public.capability_definitions(id),
  capability_version integer,
  authority text CHECK (authority IS NULL OR authority IN ('inspect','propose','perform','approval_required','prohibited')),
  proposed_arguments jsonb,
  redacted_argument_summary jsonb,
  permission_decision jsonb,
  control_decisions jsonb NOT NULL DEFAULT '[]'::jsonb,
  approval_id uuid,
  observation jsonb,
  rationale_summary text,
  error jsonb,
  retry_of_action_id uuid REFERENCES public.agent_actions(id),
  idempotency_key text,
  credits_used integer NOT NULL DEFAULT 0,
  cost_usd numeric(14,6) NOT NULL DEFAULT 0,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agent_run_id, sequence_number)
);

CREATE TABLE IF NOT EXISTS public.agent_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  agent_run_id uuid NOT NULL REFERENCES public.agent_runs(id) ON DELETE CASCADE,
  action_id uuid REFERENCES public.agent_actions(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  event_version integer NOT NULL DEFAULT 1,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  visibility text NOT NULL DEFAULT 'audit' CHECK (visibility IN ('service','audit','restricted')),
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.agent_facts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  agent_run_id uuid NOT NULL REFERENCES public.agent_runs(id) ON DELETE CASCADE,
  fact_key text NOT NULL,
  value jsonb NOT NULL,
  source_type text NOT NULL CHECK (source_type IN ('trigger','node_output','capability_observation','user','human_decision','system')),
  source_reference text NOT NULL,
  confidence numeric(4,3) CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 1),
  sensitivity text NOT NULL DEFAULT 'operational' CHECK (sensitivity IN ('operational','personal','special_category')),
  superseded_by uuid REFERENCES public.agent_facts(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_agent_runs_execution ON public.agent_runs (star_execution_id, created_at);
CREATE INDEX IF NOT EXISTS idx_agent_runs_contract ON public.agent_runs (agent_contract_id, agent_contract_version);
CREATE INDEX IF NOT EXISTS idx_agent_runs_status ON public.agent_runs (organization_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_agent_actions_run ON public.agent_actions (agent_run_id, sequence_number);
CREATE INDEX IF NOT EXISTS idx_agent_actions_capability ON public.agent_actions (capability_definition_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_agent_actions_idempotency ON public.agent_actions (agent_run_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_agent_events_run ON public.agent_events (agent_run_id, id);
CREATE INDEX IF NOT EXISTS idx_agent_events_type ON public.agent_events (organization_id, event_type, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_agent_facts_run ON public.agent_facts (agent_run_id, fact_key, created_at DESC);

ALTER TABLE public.agent_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_facts ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.agent_runs, public.agent_actions, public.agent_events, public.agent_facts TO authenticated;
GRANT ALL ON public.agent_runs, public.agent_actions, public.agent_events, public.agent_facts TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.agent_events_id_seq TO service_role;

DROP POLICY IF EXISTS agent_runs_member_read ON public.agent_runs;
CREATE POLICY agent_runs_member_read ON public.agent_runs FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.workspace_role_assignments wra WHERE wra.organization_id=agent_runs.organization_id AND wra.user_id=public.get_current_clerk_user_id())
);
DROP POLICY IF EXISTS agent_actions_member_read ON public.agent_actions;
CREATE POLICY agent_actions_member_read ON public.agent_actions FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.workspace_role_assignments wra WHERE wra.organization_id=agent_actions.organization_id AND wra.user_id=public.get_current_clerk_user_id())
);
DROP POLICY IF EXISTS agent_events_member_read ON public.agent_events;
CREATE POLICY agent_events_member_read ON public.agent_events FOR SELECT TO authenticated USING (
  visibility <> 'restricted' AND EXISTS (SELECT 1 FROM public.workspace_role_assignments wra WHERE wra.organization_id=agent_events.organization_id AND wra.user_id=public.get_current_clerk_user_id())
);
DROP POLICY IF EXISTS agent_facts_member_read ON public.agent_facts;
CREATE POLICY agent_facts_member_read ON public.agent_facts FOR SELECT TO authenticated USING (
  sensitivity <> 'special_category' AND EXISTS (SELECT 1 FROM public.workspace_role_assignments wra WHERE wra.organization_id=agent_facts.organization_id AND wra.user_id=public.get_current_clerk_user_id())
);

DROP POLICY IF EXISTS agent_runs_service_write ON public.agent_runs;
CREATE POLICY agent_runs_service_write ON public.agent_runs FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS agent_actions_service_write ON public.agent_actions;
CREATE POLICY agent_actions_service_write ON public.agent_actions FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS agent_events_service_write ON public.agent_events;
CREATE POLICY agent_events_service_write ON public.agent_events FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS agent_facts_service_write ON public.agent_facts;
CREATE POLICY agent_facts_service_write ON public.agent_facts FOR ALL TO service_role USING (true) WITH CHECK (true);

COMMENT ON TABLE public.agent_actions IS 'One immutable invocation-level action; repeated calls never overwrite canvas node execution rows.';
COMMENT ON TABLE public.agent_events IS 'Append-only timeline events used by XFlow, evidence export and operational analytics.';