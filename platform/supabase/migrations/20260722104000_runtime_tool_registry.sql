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

COMMENT ON TABLE public.runtime_tools IS 'Normalised, governed capabilities exposed by configured organisation connectors.';
COMMENT ON TABLE public.runtime_tool_invocations IS 'Audit record for synchronous reads and durable writes invoked by the runtime.';
