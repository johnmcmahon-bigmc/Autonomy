-- Isolated stand-in for the tables the Outcome Agent deliverables and telemetry
-- migration alters. Mirrors the live shape of agent_runs and agent_actions,
-- including the inline CHECK constraints the migration has to widen and the
-- later columns (invocation_depth, parent_agent_run_id) that the nested
-- procedure-capability work added, so the test exercises the real starting
-- point rather than a tidier one.

-- Roles come from supabase_roles.sql, applied before this file by the workflow,
-- matching how every other fixture here is composed.

CREATE TABLE IF NOT EXISTS public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid()
);
CREATE TABLE IF NOT EXISTS public.star_executions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid()
);
CREATE TABLE IF NOT EXISTS public.agent_contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid()
);
CREATE TABLE IF NOT EXISTS public.capability_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid()
);
CREATE TABLE IF NOT EXISTS public.workspace_role_assignments (
  organization_id uuid NOT NULL,
  user_id text NOT NULL
);

CREATE OR REPLACE FUNCTION public.get_current_clerk_user_id() RETURNS text
  LANGUAGE sql STABLE AS $$ SELECT current_setting('request.clerk_user_id', true) $$;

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
  invocation_depth integer NOT NULL DEFAULT 0,
  parent_agent_run_id uuid,
  procedure_capability_invocation_id uuid,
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

-- The runtime raises one of these whenever it drafts an artefact under
-- approval_required, so the test asserts the insert it performs.
CREATE TABLE IF NOT EXISTS public.agent_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  agent_run_id uuid NOT NULL REFERENCES public.agent_runs(id) ON DELETE CASCADE,
  action_id uuid NOT NULL REFERENCES public.agent_actions(id) ON DELETE CASCADE,
  capability_definition_id uuid REFERENCES public.capability_definitions(id),
  requested_authority text NOT NULL CHECK (requested_authority IN ('perform','approval_required')),
  proposed_action jsonb NOT NULL,
  evidence_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb,
  control_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb,
  review_criteria text NOT NULL,
  review_surface text NOT NULL DEFAULT 'gatekeeper' CHECK (review_surface IN ('gatekeeper','slack','teams','email')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','expired','cancelled')),
  requested_by text NOT NULL,
  requested_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  decided_by text,
  decided_at timestamptz,
  decision_reason text,
  decision_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  resume_token_hash text,
  resumed_at timestamptz,
  UNIQUE (action_id)
);
