-- Autonomy Service Builder PRD 09.
-- Durable parent/child procedure links and waiting states. Context transfer is
-- explicit and minimal: identity claims may be reused where accepted, while
-- service relationships and resource bindings remain scoped.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.procedure_execution_links (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id            uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  conversation_session_id    uuid REFERENCES public.conversation_sessions(id) ON DELETE SET NULL,
  parent_execution_id        uuid NOT NULL REFERENCES public.star_executions(id) ON DELETE CASCADE,
  child_execution_id         uuid REFERENCES public.star_executions(id) ON DELETE SET NULL,
  parent_procedure_id        uuid NOT NULL REFERENCES public.service_area_procedures(id) ON DELETE CASCADE,
  child_procedure_id         uuid NOT NULL REFERENCES public.service_area_procedures(id) ON DELETE CASCADE,
  invocation_node_id         text NOT NULL,
  parent_contract_id         uuid REFERENCES public.procedure_invocation_contracts(id) ON DELETE SET NULL,
  child_contract_id          uuid NOT NULL REFERENCES public.procedure_invocation_contracts(id) ON DELETE RESTRICT,
  child_contract_version     integer NOT NULL,
  context_transfer_contract  jsonb NOT NULL DEFAULT '{}'::jsonb,
  transferred_facts          jsonb NOT NULL DEFAULT '{}'::jsonb,
  transferred_claim_refs     uuid[] NOT NULL DEFAULT '{}',
  return_behaviour           text NOT NULL DEFAULT 'return_to_parent' CHECK (return_behaviour IN ('return_to_parent','continue_independently','replace_parent','end_conversation')),
  status                     text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','started','waiting','completed','failed','cancelled')),
  result                     jsonb NOT NULL DEFAULT '{}'::jsonb,
  error                      text,
  created_by                 text,
  created_at                 timestamptz NOT NULL DEFAULT now(),
  started_at                 timestamptz,
  completed_at               timestamptz,
  CHECK (parent_procedure_id <> child_procedure_id),
  UNIQUE (parent_execution_id, invocation_node_id)
);

CREATE INDEX IF NOT EXISTS idx_procedure_execution_links_parent
  ON public.procedure_execution_links(parent_execution_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_procedure_execution_links_child
  ON public.procedure_execution_links(child_execution_id)
  WHERE child_execution_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_procedure_execution_links_conversation
  ON public.procedure_execution_links(conversation_session_id, created_at DESC)
  WHERE conversation_session_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.procedure_wait_states (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id          uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  conversation_session_id  uuid REFERENCES public.conversation_sessions(id) ON DELETE SET NULL,
  execution_id             uuid NOT NULL REFERENCES public.star_executions(id) ON DELETE CASCADE,
  node_id                  text NOT NULL,
  wait_type                text NOT NULL CHECK (wait_type IN ('resident_answer','evidence','assurance','human_review','connector_callback','payment','appointment','scheduled_time')),
  status                   text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','satisfied','expired','cancelled','failed')),
  interaction_contract     jsonb NOT NULL DEFAULT '{}'::jsonb,
  required_claims          jsonb NOT NULL DEFAULT '[]'::jsonb,
  owner_type               text NOT NULL DEFAULT 'resident' CHECK (owner_type IN ('resident','staff','system','external_provider')),
  owner_reference          text,
  release_reference        jsonb NOT NULL DEFAULT '{}'::jsonb,
  resume_token_hash        text NOT NULL,
  fallback                 text NOT NULL DEFAULT 'fail' CHECK (fallback IN ('remind','human_review','continue_without','fail','close')),
  reminder_schedule        jsonb NOT NULL DEFAULT '[]'::jsonb,
  result                   jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at               timestamptz NOT NULL DEFAULT now(),
  expires_at               timestamptz,
  satisfied_at             timestamptz,
  UNIQUE (execution_id, node_id, status) DEFERRABLE INITIALLY IMMEDIATE
);

CREATE INDEX IF NOT EXISTS idx_procedure_wait_states_execution
  ON public.procedure_wait_states(execution_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_procedure_wait_states_conversation
  ON public.procedure_wait_states(conversation_session_id, status, created_at DESC)
  WHERE conversation_session_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_procedure_wait_states_expiry
  ON public.procedure_wait_states(expires_at)
  WHERE status = 'waiting' AND expires_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.procedure_context_transfer_events (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id            uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  procedure_execution_link_id uuid NOT NULL REFERENCES public.procedure_execution_links(id) ON DELETE CASCADE,
  event_type                 text NOT NULL CHECK (event_type IN ('planned','applied','revalidated','rejected','returned')),
  fact_keys                  text[] NOT NULL DEFAULT '{}',
  claim_refs                 uuid[] NOT NULL DEFAULT '{}',
  excluded_items             jsonb NOT NULL DEFAULT '[]'::jsonb,
  rationale                  jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by                 text,
  created_at                 timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_procedure_context_transfer_events_link
  ON public.procedure_context_transfer_events(procedure_execution_link_id, created_at);

DO $$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'procedure_execution_links',
    'procedure_wait_states',
    'procedure_context_transfer_events'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_table);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true)',
      v_table || '_service_bypass', v_table
    );
  END LOOP;
END $$;

CREATE POLICY procedure_execution_links_anon_select
  ON public.procedure_execution_links
  FOR SELECT TO anon
  USING (
    organization_id IN (
      SELECT t.organization_id
      FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY procedure_wait_states_anon_select
  ON public.procedure_wait_states
  FOR SELECT TO anon
  USING (
    organization_id IN (
      SELECT t.organization_id
      FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY procedure_context_transfer_events_anon_select
  ON public.procedure_context_transfer_events
  FOR SELECT TO anon
  USING (
    organization_id IN (
      SELECT t.organization_id
      FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

COMMENT ON TABLE public.procedure_execution_links IS
  'Durable parent/child execution relationship for Start another procedure, including explicit minimal context transfer.';
COMMENT ON TABLE public.procedure_wait_states IS
  'Resumable resident, staff, assurance and asynchronous waiting states pinned to an execution and release context.';
COMMENT ON TABLE public.procedure_context_transfer_events IS
  'Append-only evidence showing which facts and scoped assurance claims were transferred, excluded or revalidated.';
