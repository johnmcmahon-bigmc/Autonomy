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

COMMENT ON TABLE public.workflow_waits IS
  'Durable pause points linking an operational STAR execution back to the resident conversation, a human or an external callback.';
