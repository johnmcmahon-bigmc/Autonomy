-- Outcome Agent PR 13 — certified, idempotent controlled writes.

CREATE TABLE IF NOT EXISTS public.agent_capability_bindings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  capability_definition_id uuid NOT NULL REFERENCES public.capability_definitions(id) ON DELETE CASCADE,
  capability_version integer NOT NULL,
  adapter_kind text NOT NULL CHECK (adapter_kind IN ('edge_function')),
  target text NOT NULL,
  operation text NOT NULL,
  supports_dry_run boolean NOT NULL DEFAULT false,
  enabled boolean NOT NULL DEFAULT false,
  request_template jsonb NOT NULL DEFAULT '{}'::jsonb,
  response_mapping jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by text NOT NULL,
  updated_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (capability_definition_id, capability_version)
);

CREATE TABLE IF NOT EXISTS public.agent_capability_executions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  agent_run_id uuid NOT NULL REFERENCES public.agent_runs(id) ON DELETE CASCADE,
  action_id uuid NOT NULL REFERENCES public.agent_actions(id) ON DELETE CASCADE,
  capability_definition_id uuid NOT NULL REFERENCES public.capability_definitions(id),
  capability_version integer NOT NULL,
  binding_id uuid NOT NULL REFERENCES public.agent_capability_bindings(id),
  idempotency_key text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','dry_run_failed','ready','executing','completed','failed','duplicate','cancelled')),
  requested_payload jsonb NOT NULL,
  request_hash text NOT NULL,
  dry_run_result jsonb,
  external_result jsonb,
  external_reference text,
  rollback_reference text,
  notification_result jsonb,
  error jsonb,
  requested_by text NOT NULL,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, capability_definition_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_agent_capability_bindings_org ON public.agent_capability_bindings (organization_id, enabled);
CREATE INDEX IF NOT EXISTS idx_agent_capability_executions_run ON public.agent_capability_executions (agent_run_id, created_at);
CREATE INDEX IF NOT EXISTS idx_agent_capability_executions_action ON public.agent_capability_executions (action_id);
CREATE INDEX IF NOT EXISTS idx_agent_capability_executions_status ON public.agent_capability_executions (organization_id, status, created_at DESC);

CREATE OR REPLACE FUNCTION public.set_agent_capability_binding_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at=now(); RETURN NEW; END; $$;
DROP TRIGGER IF EXISTS trg_agent_capability_binding_updated_at ON public.agent_capability_bindings;
CREATE TRIGGER trg_agent_capability_binding_updated_at BEFORE UPDATE ON public.agent_capability_bindings FOR EACH ROW EXECUTE FUNCTION public.set_agent_capability_binding_updated_at();

ALTER TABLE public.agent_capability_bindings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_capability_executions ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.agent_capability_bindings, public.agent_capability_executions TO authenticated;
GRANT ALL ON public.agent_capability_bindings, public.agent_capability_executions TO service_role;

DROP POLICY IF EXISTS agent_capability_bindings_member_read ON public.agent_capability_bindings;
CREATE POLICY agent_capability_bindings_member_read ON public.agent_capability_bindings FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.workspace_role_assignments wra WHERE wra.organization_id=agent_capability_bindings.organization_id AND wra.user_id=public.get_current_clerk_user_id()));
DROP POLICY IF EXISTS agent_capability_executions_member_read ON public.agent_capability_executions;
CREATE POLICY agent_capability_executions_member_read ON public.agent_capability_executions FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.workspace_role_assignments wra WHERE wra.organization_id=agent_capability_executions.organization_id AND wra.user_id=public.get_current_clerk_user_id()));
DROP POLICY IF EXISTS agent_capability_bindings_service_write ON public.agent_capability_bindings;
CREATE POLICY agent_capability_bindings_service_write ON public.agent_capability_bindings FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS agent_capability_executions_service_write ON public.agent_capability_executions;
CREATE POLICY agent_capability_executions_service_write ON public.agent_capability_executions FOR ALL TO service_role USING (true) WITH CHECK (true);

COMMENT ON TABLE public.agent_capability_bindings IS 'Explicit internal execution adapters. A model can never choose a target Edge Function.';
COMMENT ON TABLE public.agent_capability_executions IS 'Idempotency and external-effect ledger for Outcome Agent writes and communications.';