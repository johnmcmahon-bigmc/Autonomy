-- 20260722100000_resident_capability_catalogue.sql
ALTER TABLE public.service_area_procedures
  ADD COLUMN IF NOT EXISTS resident_label TEXT,
  ADD COLUMN IF NOT EXISTS resident_description TEXT,
  ADD COLUMN IF NOT EXISTS icon_key TEXT,
  ADD COLUMN IF NOT EXISTS discoverable BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS supported_channels TEXT[] NOT NULL DEFAULT ARRAY['web']::TEXT[],
  ADD COLUMN IF NOT EXISTS intent_examples TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS exclusion_examples TEXT[] NOT NULL DEFAULT '{}';
CREATE INDEX IF NOT EXISTS idx_service_area_procedures_resident_catalogue
  ON public.service_area_procedures(service_area_id, status, discoverable, featured, sort_order);

-- 20260722101000_procedure_invocation_contracts.sql
CREATE TABLE IF NOT EXISTS public.procedure_invocation_contracts (
  id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id            UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_procedure_id  UUID NOT NULL REFERENCES public.service_area_procedures(id) ON DELETE CASCADE,
  version                    INTEGER NOT NULL DEFAULT 1,
  status                     TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','review','published','retired')),
  contract                   JSONB NOT NULL,
  checksum                   TEXT,
  approved_by                TEXT,
  approved_at                TIMESTAMPTZ,
  created_by                 TEXT,
  created_at                 TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                 TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (service_area_procedure_id, version)
);
GRANT SELECT ON public.procedure_invocation_contracts TO anon, authenticated;
GRANT ALL ON public.procedure_invocation_contracts TO service_role;
CREATE UNIQUE INDEX IF NOT EXISTS idx_one_published_invocation_contract
  ON public.procedure_invocation_contracts(service_area_procedure_id)
  WHERE status = 'published';
ALTER TABLE public.procedure_invocation_contracts ENABLE ROW LEVEL SECURITY;
CREATE POLICY procedure_invocation_contracts_service_bypass
  ON public.procedure_invocation_contracts FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY procedure_invocation_contracts_anon_select
  ON public.procedure_invocation_contracts FOR SELECT TO anon USING (
    service_area_procedure_id IN (
      SELECT sap.id FROM public.service_area_procedures sap
      JOIN public.service_areas sa ON sa.id = sap.service_area_id
      JOIN public.teams t ON t.organization_id = sa.organization_id
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );
CREATE TRIGGER set_procedure_invocation_contracts_updated_at
  BEFORE UPDATE ON public.procedure_invocation_contracts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 20260722102000_conversation_tasks_and_events.sql
CREATE TABLE IF NOT EXISTS public.conversation_tasks (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id            UUID NOT NULL REFERENCES public.conversation_sessions(id) ON DELETE CASCADE,
  organization_id       UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  procedure_key         TEXT NOT NULL,
  title                 TEXT NOT NULL,
  phase                 TEXT NOT NULL DEFAULT 'collecting' CHECK (phase IN (
    'routing','collecting','authenticating','executing','waiting_for_input',
    'waiting_for_external_event','awaiting_human','completed','failed','cancelled'
  )),
  facts                 JSONB NOT NULL DEFAULT '{}'::jsonb,
  decisions             JSONB NOT NULL DEFAULT '{}'::jsonb,
  evidence              JSONB NOT NULL DEFAULT '[]'::jsonb,
  star_execution_id     UUID REFERENCES public.star_executions(id) ON DELETE SET NULL,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.conversation_tasks TO anon, authenticated;
GRANT ALL ON public.conversation_tasks TO service_role;
ALTER TABLE public.conversation_sessions
  ADD COLUMN IF NOT EXISTS active_task_id UUID REFERENCES public.conversation_tasks(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assurance JSONB NOT NULL DEFAULT '{"level":"anonymous","scopes":[]}'::jsonb;
CREATE TABLE IF NOT EXISTS public.conversation_events (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id            UUID NOT NULL REFERENCES public.conversation_sessions(id) ON DELETE CASCADE,
  task_id               UUID REFERENCES public.conversation_tasks(id) ON DELETE CASCADE,
  event_type            TEXT NOT NULL,
  payload               JSONB NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key       TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (session_id, idempotency_key)
);
GRANT SELECT ON public.conversation_events TO anon, authenticated;
GRANT ALL ON public.conversation_events TO service_role;
CREATE INDEX IF NOT EXISTS idx_conversation_tasks_session ON public.conversation_tasks(session_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversation_events_session ON public.conversation_events(session_id, created_at);
ALTER TABLE public.conversation_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY conversation_tasks_service_bypass ON public.conversation_tasks FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY conversation_events_service_bypass ON public.conversation_events FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY conversation_tasks_staff_select ON public.conversation_tasks FOR SELECT TO anon USING (
  organization_id IN (
    SELECT t.organization_id FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  )
);
CREATE POLICY conversation_events_staff_select ON public.conversation_events FOR SELECT TO anon USING (
  task_id IN (SELECT id FROM public.conversation_tasks)
);
CREATE TRIGGER set_conversation_tasks_updated_at
  BEFORE UPDATE ON public.conversation_tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 20260722103000_assurance_policies_and_attempts.sql
CREATE TABLE IF NOT EXISTS public.assurance_policies (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id    UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  policy_key         TEXT NOT NULL,
  name               TEXT NOT NULL,
  level              TEXT NOT NULL CHECK (level IN ('anonymous','property_match','account_step_up','strong_identity')),
  scopes             TEXT[] NOT NULL DEFAULT '{}',
  methods            JSONB NOT NULL DEFAULT '[]'::jsonb,
  ttl_seconds        INTEGER NOT NULL DEFAULT 900,
  max_attempts       INTEGER NOT NULL DEFAULT 3,
  status             TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','retired')),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, policy_key)
);
GRANT SELECT ON public.assurance_policies TO anon, authenticated;
GRANT ALL ON public.assurance_policies TO service_role;
CREATE TABLE IF NOT EXISTS public.assurance_attempts (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id         UUID NOT NULL REFERENCES public.conversation_sessions(id) ON DELETE CASCADE,
  task_id            UUID REFERENCES public.conversation_tasks(id) ON DELETE CASCADE,
  policy_id          UUID NOT NULL REFERENCES public.assurance_policies(id) ON DELETE RESTRICT,
  method             TEXT NOT NULL,
  status             TEXT NOT NULL CHECK (status IN ('pending','verified','failed','locked')),
  verified_scopes    TEXT[] NOT NULL DEFAULT '{}',
  provider_reference TEXT,
  failure_reason     TEXT,
  expires_at         TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at       TIMESTAMPTZ
);
GRANT ALL ON public.assurance_attempts TO service_role;
ALTER TABLE public.assurance_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assurance_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY assurance_policies_service_bypass ON public.assurance_policies FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY assurance_attempts_service_bypass ON public.assurance_attempts FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY assurance_policies_staff_select ON public.assurance_policies FOR SELECT TO anon USING (
  organization_id IN (
    SELECT t.organization_id FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  )
);
CREATE TRIGGER set_assurance_policies_updated_at BEFORE UPDATE ON public.assurance_policies
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 20260722104000_runtime_tool_registry.sql
CREATE TABLE IF NOT EXISTS public.runtime_tools (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id       UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  tool_key              TEXT NOT NULL,
  name                  TEXT NOT NULL,
  description           TEXT,
  connector_key         TEXT NOT NULL,
  effect                TEXT NOT NULL CHECK (effect IN ('read','write','external_transaction')),
  input_schema          JSONB NOT NULL DEFAULT '{}'::jsonb,
  output_schema         JSONB NOT NULL DEFAULT '{}'::jsonb,
  required_assurance    TEXT NOT NULL DEFAULT 'anonymous' CHECK (required_assurance IN ('anonymous','property_match','account_step_up','strong_identity')),
  required_scopes       TEXT[] NOT NULL DEFAULT '{}',
  timeout_ms            INTEGER NOT NULL DEFAULT 5000,
  retry_policy          JSONB NOT NULL DEFAULT '{"maxAttempts":1}'::jsonb,
  cache_ttl_seconds     INTEGER NOT NULL DEFAULT 0,
  enabled               BOOLEAN NOT NULL DEFAULT true,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, tool_key)
);
GRANT SELECT ON public.runtime_tools TO anon, authenticated;
GRANT ALL ON public.runtime_tools TO service_role;
CREATE TABLE IF NOT EXISTS public.runtime_tool_invocations (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id       UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  session_id            UUID REFERENCES public.conversation_sessions(id) ON DELETE SET NULL,
  task_id               UUID REFERENCES public.conversation_tasks(id) ON DELETE SET NULL,
  tool_id               UUID NOT NULL REFERENCES public.runtime_tools(id) ON DELETE RESTRICT,
  idempotency_key       TEXT,
  request_payload       JSONB NOT NULL DEFAULT '{}'::jsonb,
  response_payload      JSONB,
  status                TEXT NOT NULL CHECK (status IN ('started','succeeded','failed','timed_out')),
  duration_ms           INTEGER,
  error_code            TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at          TIMESTAMPTZ,
  UNIQUE (tool_id, idempotency_key)
);
GRANT ALL ON public.runtime_tool_invocations TO service_role;
ALTER TABLE public.runtime_tools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.runtime_tool_invocations ENABLE ROW LEVEL SECURITY;
CREATE POLICY runtime_tools_service_bypass ON public.runtime_tools FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY runtime_tool_invocations_service_bypass ON public.runtime_tool_invocations FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY runtime_tools_staff_select ON public.runtime_tools FOR SELECT TO anon USING (
  organization_id IN (
    SELECT t.organization_id FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  )
);
CREATE TRIGGER set_runtime_tools_updated_at BEFORE UPDATE ON public.runtime_tools
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 20260722105000_workflow_waits_and_handbacks.sql
CREATE TABLE IF NOT EXISTS public.workflow_waits (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  star_execution_id     UUID NOT NULL REFERENCES public.star_executions(id) ON DELETE CASCADE,
  conversation_task_id  UUID REFERENCES public.conversation_tasks(id) ON DELETE CASCADE,
  wait_type             TEXT NOT NULL CHECK (wait_type IN (
    'resident_input','resident_evidence','resident_choice','authentication','external_event','human_approval'
  )),
  correlation_key       TEXT NOT NULL,
  request_payload       JSONB NOT NULL DEFAULT '{}'::jsonb,
  response_payload      JSONB,
  status                TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','resumed','expired','cancelled')),
  expires_at            TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  resumed_at            TIMESTAMPTZ,
  UNIQUE (star_execution_id, correlation_key)
);
GRANT SELECT ON public.workflow_waits TO anon, authenticated;
GRANT ALL ON public.workflow_waits TO service_role;
CREATE INDEX IF NOT EXISTS idx_workflow_waits_open
  ON public.workflow_waits(conversation_task_id, created_at DESC)
  WHERE status = 'waiting';
ALTER TABLE public.workflow_waits ENABLE ROW LEVEL SECURITY;
CREATE POLICY workflow_waits_service_bypass ON public.workflow_waits FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY workflow_waits_staff_select ON public.workflow_waits FOR SELECT TO anon USING (
  conversation_task_id IN (
    SELECT ct.id FROM public.conversation_tasks ct
    JOIN public.teams t ON t.organization_id = ct.organization_id
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  )
);

-- 20260722106000_conversation_runtime_telemetry.sql
CREATE TABLE IF NOT EXISTS public.conversation_runtime_spans (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id       UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  session_id            UUID REFERENCES public.conversation_sessions(id) ON DELETE CASCADE,
  task_id               UUID REFERENCES public.conversation_tasks(id) ON DELETE CASCADE,
  trace_id              TEXT NOT NULL,
  parent_span_id        UUID REFERENCES public.conversation_runtime_spans(id) ON DELETE CASCADE,
  span_type             TEXT NOT NULL CHECK (span_type IN (
    'route','extract','decision','evidence_plan','assurance','tool','workflow','render','handoff'
  )),
  name                  TEXT NOT NULL,
  status                TEXT NOT NULL CHECK (status IN ('started','succeeded','failed')),
  input_summary         JSONB NOT NULL DEFAULT '{}'::jsonb,
  output_summary        JSONB NOT NULL DEFAULT '{}'::jsonb,
  model_name            TEXT,
  prompt_tokens         INTEGER,
  completion_tokens     INTEGER,
  duration_ms           INTEGER,
  error_code            TEXT,
  started_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at          TIMESTAMPTZ
);
GRANT ALL ON public.conversation_runtime_spans TO service_role;
CREATE TABLE IF NOT EXISTS public.conversation_evaluations (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id       UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  session_id            UUID REFERENCES public.conversation_sessions(id) ON DELETE CASCADE,
  task_id               UUID REFERENCES public.conversation_tasks(id) ON DELETE CASCADE,
  evaluation_key        TEXT NOT NULL,
  score                 NUMERIC(6,4),
  passed                BOOLEAN,
  details               JSONB NOT NULL DEFAULT '{}'::jsonb,
  evaluator             TEXT NOT NULL,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.conversation_evaluations TO service_role;
CREATE INDEX IF NOT EXISTS idx_runtime_spans_trace ON public.conversation_runtime_spans(trace_id, started_at);
CREATE INDEX IF NOT EXISTS idx_runtime_spans_task ON public.conversation_runtime_spans(task_id, started_at);
CREATE INDEX IF NOT EXISTS idx_conversation_evaluations_task ON public.conversation_evaluations(task_id, created_at);
ALTER TABLE public.conversation_runtime_spans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_evaluations ENABLE ROW LEVEL SECURITY;
CREATE POLICY runtime_spans_service_bypass ON public.conversation_runtime_spans FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY conversation_evaluations_service_bypass ON public.conversation_evaluations FOR ALL TO service_role USING (true) WITH CHECK (true);

NOTIFY pgrst, 'reload schema';
