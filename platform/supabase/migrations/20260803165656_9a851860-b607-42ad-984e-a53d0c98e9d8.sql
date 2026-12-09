-- Outcome Agent PR 11 — generated scenarios, simulation results and publish gate.

ALTER TABLE public.agent_contracts
  ADD COLUMN IF NOT EXISTS simulation_required boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS simulation_status text NOT NULL DEFAULT 'not_run' CHECK (simulation_status IN ('not_run','running','passed','failed','stale')),
  ADD COLUMN IF NOT EXISTS last_simulation_run_id uuid;

CREATE TABLE IF NOT EXISTS public.agent_simulation_suites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  agent_contract_id uuid NOT NULL REFERENCES public.agent_contracts(id) ON DELETE CASCADE,
  contract_version integer NOT NULL,
  name text NOT NULL,
  generated_from jsonb NOT NULL DEFAULT '{}'::jsonb,
  scenarios jsonb NOT NULL,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agent_contract_id, contract_version)
);

CREATE TABLE IF NOT EXISTS public.agent_simulation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  simulation_suite_id uuid NOT NULL REFERENCES public.agent_simulation_suites(id) ON DELETE CASCADE,
  agent_contract_id uuid NOT NULL REFERENCES public.agent_contracts(id) ON DELETE CASCADE,
  contract_version integer NOT NULL,
  mode text NOT NULL CHECK (mode IN ('simulation','shadow')),
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running','passed','failed','cancelled')),
  total_scenarios integer NOT NULL DEFAULT 0,
  passed_scenarios integer NOT NULL DEFAULT 0,
  failed_scenarios integer NOT NULL DEFAULT 0,
  started_by text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.agent_simulation_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  simulation_run_id uuid NOT NULL REFERENCES public.agent_simulation_runs(id) ON DELETE CASCADE,
  scenario_id text NOT NULL,
  scenario_name text NOT NULL,
  expected jsonb NOT NULL,
  observed jsonb NOT NULL,
  passed boolean NOT NULL,
  failures jsonb NOT NULL DEFAULT '[]'::jsonb,
  action_trace jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (simulation_run_id, scenario_id)
);

ALTER TABLE public.agent_contracts
  DROP CONSTRAINT IF EXISTS agent_contracts_last_simulation_run_id_fkey;
ALTER TABLE public.agent_contracts
  ADD CONSTRAINT agent_contracts_last_simulation_run_id_fkey FOREIGN KEY (last_simulation_run_id) REFERENCES public.agent_simulation_runs(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_agent_simulation_suites_contract ON public.agent_simulation_suites (agent_contract_id, contract_version);
CREATE INDEX IF NOT EXISTS idx_agent_simulation_runs_contract ON public.agent_simulation_runs (agent_contract_id, contract_version, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_agent_simulation_results_run ON public.agent_simulation_results (simulation_run_id, passed);

CREATE OR REPLACE FUNCTION public.mark_agent_contract_simulation_stale()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.current_version <> OLD.current_version AND NEW.status <> 'published' THEN
    NEW.simulation_status := 'stale';
    NEW.last_simulation_run_id := NULL;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_mark_agent_contract_simulation_stale ON public.agent_contracts;
CREATE TRIGGER trg_mark_agent_contract_simulation_stale BEFORE UPDATE ON public.agent_contracts FOR EACH ROW EXECUTE FUNCTION public.mark_agent_contract_simulation_stale();

CREATE OR REPLACE FUNCTION public.require_passing_agent_simulation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status='published' AND OLD.status IS DISTINCT FROM 'published' AND NEW.simulation_required AND NEW.simulation_status <> 'passed' THEN
    RAISE EXCEPTION 'A passing simulation for the current Agent Contract version is required before publication';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_require_passing_agent_simulation ON public.agent_contracts;
CREATE TRIGGER trg_require_passing_agent_simulation BEFORE UPDATE ON public.agent_contracts FOR EACH ROW EXECUTE FUNCTION public.require_passing_agent_simulation();

ALTER TABLE public.agent_simulation_suites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_simulation_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_simulation_results ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.agent_simulation_suites, public.agent_simulation_runs, public.agent_simulation_results TO authenticated;
GRANT ALL ON public.agent_simulation_suites, public.agent_simulation_runs, public.agent_simulation_results TO service_role;

DROP POLICY IF EXISTS agent_simulation_suites_member_read ON public.agent_simulation_suites;
CREATE POLICY agent_simulation_suites_member_read ON public.agent_simulation_suites FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.workspace_role_assignments wra WHERE wra.organization_id=agent_simulation_suites.organization_id AND wra.user_id=public.get_current_clerk_user_id()));
DROP POLICY IF EXISTS agent_simulation_runs_member_read ON public.agent_simulation_runs;
CREATE POLICY agent_simulation_runs_member_read ON public.agent_simulation_runs FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.workspace_role_assignments wra WHERE wra.organization_id=agent_simulation_runs.organization_id AND wra.user_id=public.get_current_clerk_user_id()));
DROP POLICY IF EXISTS agent_simulation_results_member_read ON public.agent_simulation_results;
CREATE POLICY agent_simulation_results_member_read ON public.agent_simulation_results FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.workspace_role_assignments wra WHERE wra.organization_id=agent_simulation_results.organization_id AND wra.user_id=public.get_current_clerk_user_id()));
DROP POLICY IF EXISTS agent_simulation_suites_service_write ON public.agent_simulation_suites;
CREATE POLICY agent_simulation_suites_service_write ON public.agent_simulation_suites FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS agent_simulation_runs_service_write ON public.agent_simulation_runs;
CREATE POLICY agent_simulation_runs_service_write ON public.agent_simulation_runs FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS agent_simulation_results_service_write ON public.agent_simulation_results;
CREATE POLICY agent_simulation_results_service_write ON public.agent_simulation_results FOR ALL TO service_role USING (true) WITH CHECK (true);