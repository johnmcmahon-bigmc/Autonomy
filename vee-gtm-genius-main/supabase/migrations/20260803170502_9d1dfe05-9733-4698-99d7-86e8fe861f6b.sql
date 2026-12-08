-- Outcome Agent PR 14 — kill switches, operations metrics and evidence exports.

INSERT INTO public.permissions (key, description, category, scope) VALUES
  ('agent:operations:view','View Outcome Agent operational controls and metrics','agents','workspace'),
  ('agent:operations:manage','Suspend agents, cancel runs and manage operational controls','agents','workspace'),
  ('agent:evidence:export','Export an Outcome Agent evidence pack','agents','workspace')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.role_permissions (role, scope, permission_key) VALUES
  ('owner','workspace','agent:operations:view'),('owner','workspace','agent:operations:manage'),('owner','workspace','agent:evidence:export'),
  ('admin','workspace','agent:operations:view'),('admin','workspace','agent:operations:manage'),('admin','workspace','agent:evidence:export'),
  ('member','workspace','agent:operations:view'),('member','workspace','agent:evidence:export')
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS public.agent_runtime_controls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  scope_type text NOT NULL CHECK (scope_type IN ('workspace','contract','capability')),
  scope_id text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  block_new_runs boolean NOT NULL DEFAULT false,
  block_capability_execution boolean NOT NULL DEFAULT false,
  cancel_active_runs boolean NOT NULL DEFAULT false,
  reason text NOT NULL DEFAULT '',
  changed_by text NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  UNIQUE (organization_id, scope_type, scope_id)
);

CREATE TABLE IF NOT EXISTS public.agent_evidence_exports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  agent_run_id uuid NOT NULL REFERENCES public.agent_runs(id) ON DELETE CASCADE,
  format text NOT NULL CHECK (format IN ('json','case_evidence')),
  evidence_snapshot jsonb NOT NULL,
  snapshot_hash text NOT NULL,
  redaction_profile text NOT NULL DEFAULT 'standard' CHECK (redaction_profile IN ('standard','restricted','full_audit')),
  generated_by text NOT NULL,
  generated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agent_run_id, format, redaction_profile, snapshot_hash)
);

CREATE INDEX IF NOT EXISTS idx_agent_runtime_controls_effective ON public.agent_runtime_controls (organization_id, scope_type, scope_id, enabled);
CREATE INDEX IF NOT EXISTS idx_agent_evidence_exports_run ON public.agent_evidence_exports (agent_run_id, generated_at DESC);

CREATE OR REPLACE FUNCTION public.agent_runtime_block_reason(
  p_organization_id uuid,
  p_agent_contract_id uuid DEFAULT NULL,
  p_capability_definition_id uuid DEFAULT NULL,
  p_for_capability boolean DEFAULT false
) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT c.reason FROM public.agent_runtime_controls c
  WHERE c.organization_id=p_organization_id
    AND c.enabled
    AND (c.expires_at IS NULL OR c.expires_at>now())
    AND (
      (c.scope_type='workspace' AND c.scope_id=p_organization_id::text)
      OR (p_agent_contract_id IS NOT NULL AND c.scope_type='contract' AND c.scope_id=p_agent_contract_id::text)
      OR (p_capability_definition_id IS NOT NULL AND c.scope_type='capability' AND c.scope_id=p_capability_definition_id::text)
    )
    AND (CASE WHEN p_for_capability THEN c.block_capability_execution ELSE c.block_new_runs END)
  ORDER BY CASE c.scope_type WHEN 'capability' THEN 1 WHEN 'contract' THEN 2 ELSE 3 END
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.enforce_agent_run_controls()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE reason text;
BEGIN
  IF NEW.status IN ('pending','running') AND (TG_OP='INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN
    reason := public.agent_runtime_block_reason(NEW.organization_id,NEW.agent_contract_id,NULL,false);
    IF reason IS NOT NULL THEN RAISE EXCEPTION 'Agent runtime suspended: %',reason; END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_enforce_agent_run_controls ON public.agent_runs;
CREATE TRIGGER trg_enforce_agent_run_controls BEFORE INSERT OR UPDATE ON public.agent_runs FOR EACH ROW EXECUTE FUNCTION public.enforce_agent_run_controls();

CREATE OR REPLACE FUNCTION public.enforce_agent_capability_controls()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE contract_id uuid; reason text;
BEGIN
  IF NEW.status IN ('pending','ready','executing') AND (TG_OP='INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN
    SELECT agent_contract_id INTO contract_id FROM public.agent_runs WHERE id=NEW.agent_run_id;
    reason := public.agent_runtime_block_reason(NEW.organization_id,contract_id,NEW.capability_definition_id,true);
    IF reason IS NOT NULL THEN RAISE EXCEPTION 'Agent capability suspended: %',reason; END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_enforce_agent_capability_controls ON public.agent_capability_executions;
CREATE TRIGGER trg_enforce_agent_capability_controls BEFORE INSERT OR UPDATE ON public.agent_capability_executions FOR EACH ROW EXECUTE FUNCTION public.enforce_agent_capability_controls();

CREATE OR REPLACE FUNCTION public.apply_agent_runtime_cancellations()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NEW.enabled AND NEW.cancel_active_runs THEN
    UPDATE public.agent_runs SET status='cancelled',completion_result=jsonb_build_object('status','cancelled','reason',NEW.reason),completed_at=now()
    WHERE organization_id=NEW.organization_id AND status IN ('pending','running','awaiting_input','awaiting_approval')
      AND (NEW.scope_type='workspace' OR (NEW.scope_type='contract' AND agent_contract_id::text=NEW.scope_id));
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_apply_agent_runtime_cancellations ON public.agent_runtime_controls;
CREATE TRIGGER trg_apply_agent_runtime_cancellations AFTER INSERT OR UPDATE ON public.agent_runtime_controls FOR EACH ROW EXECUTE FUNCTION public.apply_agent_runtime_cancellations();

CREATE OR REPLACE VIEW public.agent_operational_metrics WITH (security_invoker=true) AS
SELECT r.organization_id,date_trunc('day',r.created_at) metric_day,r.agent_contract_id,r.status,
  count(*) run_count,sum(r.action_count) action_count,sum(r.capability_call_count) capability_call_count,
  sum(r.write_count) write_count,sum(r.credits_used) credits_used,sum(r.cost_usd) cost_usd,
  avg(EXTRACT(EPOCH FROM (COALESCE(r.completed_at,now())-COALESCE(r.started_at,r.created_at)))) average_duration_seconds
FROM public.agent_runs r
GROUP BY r.organization_id,date_trunc('day',r.created_at),r.agent_contract_id,r.status;
GRANT SELECT ON public.agent_operational_metrics TO authenticated;

ALTER TABLE public.agent_runtime_controls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_evidence_exports ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.agent_runtime_controls, public.agent_evidence_exports TO authenticated;
GRANT ALL ON public.agent_runtime_controls, public.agent_evidence_exports TO service_role;
DROP POLICY IF EXISTS agent_runtime_controls_member_read ON public.agent_runtime_controls;
CREATE POLICY agent_runtime_controls_member_read ON public.agent_runtime_controls FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.workspace_role_assignments wra WHERE wra.organization_id=agent_runtime_controls.organization_id AND wra.user_id=public.get_current_clerk_user_id()));
DROP POLICY IF EXISTS agent_evidence_exports_member_read ON public.agent_evidence_exports;
CREATE POLICY agent_evidence_exports_member_read ON public.agent_evidence_exports FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.workspace_role_assignments wra WHERE wra.organization_id=agent_evidence_exports.organization_id AND wra.user_id=public.get_current_clerk_user_id()));
DROP POLICY IF EXISTS agent_runtime_controls_service_write ON public.agent_runtime_controls;
CREATE POLICY agent_runtime_controls_service_write ON public.agent_runtime_controls FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS agent_evidence_exports_service_write ON public.agent_evidence_exports;
CREATE POLICY agent_evidence_exports_service_write ON public.agent_evidence_exports FOR ALL TO service_role USING (true) WITH CHECK (true);