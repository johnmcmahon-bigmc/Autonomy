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

CREATE INDEX IF NOT EXISTS idx_runtime_spans_trace ON public.conversation_runtime_spans(trace_id, started_at);
CREATE INDEX IF NOT EXISTS idx_runtime_spans_task ON public.conversation_runtime_spans(task_id, started_at);
CREATE INDEX IF NOT EXISTS idx_conversation_evaluations_task ON public.conversation_evaluations(task_id, created_at);

ALTER TABLE public.conversation_runtime_spans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_evaluations ENABLE ROW LEVEL SECURITY;
CREATE POLICY runtime_spans_service_bypass ON public.conversation_runtime_spans FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY conversation_evaluations_service_bypass ON public.conversation_evaluations FOR ALL TO service_role USING (true) WITH CHECK (true);

COMMENT ON TABLE public.conversation_runtime_spans IS 'Privacy-minimised traces for routing, policy evaluation, tools and workflow handoff.';
COMMENT ON TABLE public.conversation_evaluations IS 'Automated and human evaluation outcomes for safety, routing, evidence sufficiency and resident experience.';
