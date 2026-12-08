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

COMMENT ON TABLE public.conversation_tasks IS
  'Independent resident goals within one conversation session. A resident can suspend one task, complete another and return.';
COMMENT ON TABLE public.conversation_events IS
  'Append-only structured events exchanged by channels, the interaction runtime and durable workflows.';
