-- Outcome Agent PR 10 — Gatekeeper approval and pause/resume persistence.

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

ALTER TABLE public.agent_actions
  DROP CONSTRAINT IF EXISTS agent_actions_approval_id_fkey;
ALTER TABLE public.agent_actions
  ADD CONSTRAINT agent_actions_approval_id_fkey FOREIGN KEY (approval_id) REFERENCES public.agent_approvals(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_agent_approvals_pending ON public.agent_approvals (organization_id, status, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_agent_approvals_run ON public.agent_approvals (agent_run_id, requested_at);
CREATE INDEX IF NOT EXISTS idx_agent_approvals_expiry ON public.agent_approvals (status, expires_at) WHERE status='pending';

ALTER TABLE public.agent_approvals ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.agent_approvals TO authenticated;
GRANT ALL ON public.agent_approvals TO service_role;

DROP POLICY IF EXISTS agent_approvals_member_read ON public.agent_approvals;
CREATE POLICY agent_approvals_member_read ON public.agent_approvals FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.workspace_role_assignments wra WHERE wra.organization_id=agent_approvals.organization_id AND wra.user_id=public.get_current_clerk_user_id())
);
DROP POLICY IF EXISTS agent_approvals_service_write ON public.agent_approvals;
CREATE POLICY agent_approvals_service_write ON public.agent_approvals FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.expire_pending_agent_approvals()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE changed integer;
BEGIN
  UPDATE public.agent_approvals SET status='expired', decided_at=now(), decision_reason='Approval timeout reached.'
  WHERE status='pending' AND expires_at IS NOT NULL AND expires_at <= now();
  GET DIAGNOSTICS changed = ROW_COUNT;

  UPDATE public.agent_runs r SET status='escalated', completion_result=jsonb_build_object('status','escalated','reason','Approval timeout reached.'), completed_at=now()
  WHERE r.status='awaiting_approval' AND EXISTS (
    SELECT 1 FROM public.agent_approvals a WHERE a.agent_run_id=r.id AND a.status='expired'
  );
  RETURN changed;
END;
$$;

COMMENT ON TABLE public.agent_approvals IS 'Time-bound, evidenced human decisions that pause and resume an Outcome Agent run.';