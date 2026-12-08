-- Outcome Agent — exact simulation-to-publication alignment.
--
-- Publication previously incremented the content version, so the published
-- contract was never the exact version that passed simulation. Lifecycle
-- transitions (publish, suspend, retire) now record an immutable release
-- event instead of creating a new content version, and publication is gated
-- on a passing simulation run for the exact current version.

CREATE TABLE IF NOT EXISTS public.agent_contract_release_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  agent_contract_id uuid NOT NULL REFERENCES public.agent_contracts(id) ON DELETE CASCADE,
  contract_version integer NOT NULL CHECK (contract_version > 0),
  event_type text NOT NULL CHECK (event_type IN ('published','suspended','retired','reinstated')),
  previous_status text,
  new_status text NOT NULL,
  simulation_run_id uuid REFERENCES public.agent_simulation_runs(id) ON DELETE SET NULL,
  validation_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  reason text,
  actor_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.agent_contract_release_events TO authenticated;
GRANT ALL ON public.agent_contract_release_events TO service_role;
ALTER TABLE public.agent_contract_release_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS agent_contract_release_events_member_read ON public.agent_contract_release_events;
CREATE POLICY agent_contract_release_events_member_read
  ON public.agent_contract_release_events
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.workspace_role_assignments wra
    WHERE wra.organization_id = agent_contract_release_events.organization_id
      AND wra.user_id = public.get_current_clerk_user_id()
  ));

DROP POLICY IF EXISTS agent_contract_release_events_service_write ON public.agent_contract_release_events;
CREATE POLICY agent_contract_release_events_service_write
  ON public.agent_contract_release_events
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_agent_contract_release_events_contract
  ON public.agent_contract_release_events (agent_contract_id, created_at DESC);

-- Release events are an immutable audit spine.
CREATE OR REPLACE FUNCTION public.reject_agent_contract_release_event_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Agent Contract release events are immutable';
END;
$$;
DROP TRIGGER IF EXISTS trg_agent_contract_release_events_immutable ON public.agent_contract_release_events;
CREATE TRIGGER trg_agent_contract_release_events_immutable
BEFORE UPDATE OR DELETE ON public.agent_contract_release_events
FOR EACH ROW EXECUTE FUNCTION public.reject_agent_contract_release_event_mutation();

-- Any change to contract content invalidates a previous simulation result.
CREATE OR REPLACE FUNCTION public.mark_agent_contract_simulation_stale()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.current_version IS DISTINCT FROM OLD.current_version
     OR NEW.contract IS DISTINCT FROM OLD.contract THEN
    IF NEW.status IS DISTINCT FROM 'published' THEN
      NEW.simulation_status := 'stale';
      NEW.last_simulation_run_id := NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Publication requires a passing simulation for the exact current version and
-- may not advance the content version or mutate the tested snapshot.
CREATE OR REPLACE FUNCTION public.require_passing_agent_simulation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE simulation record;
BEGIN
  IF NEW.status = 'published'
     AND (OLD.status IS DISTINCT FROM 'published'
          OR NEW.published_version IS DISTINCT FROM OLD.published_version) THEN

    IF NEW.published_version IS DISTINCT FROM NEW.current_version THEN
      RAISE EXCEPTION 'An Agent Contract must publish the exact current version that was tested';
    END IF;

    IF NEW.current_version IS DISTINCT FROM OLD.current_version THEN
      RAISE EXCEPTION 'Publication must not change the Agent Contract content version';
    END IF;

    IF NEW.contract IS DISTINCT FROM OLD.contract THEN
      RAISE EXCEPTION 'Publication must not mutate the Agent Contract snapshot that was tested';
    END IF;

    IF NEW.simulation_required THEN
      IF NEW.simulation_status <> 'passed' OR NEW.last_simulation_run_id IS NULL THEN
        RAISE EXCEPTION 'A passing simulation for the current Agent Contract version is required before publication';
      END IF;

      SELECT * INTO simulation
      FROM public.agent_simulation_runs
      WHERE id = NEW.last_simulation_run_id;

      IF NOT FOUND
         OR simulation.agent_contract_id <> NEW.id
         OR simulation.organization_id <> NEW.organization_id
         OR simulation.status <> 'passed'
         OR simulation.contract_version <> NEW.current_version THEN
        RAISE EXCEPTION 'The referenced simulation run did not pass for Agent Contract version %', NEW.current_version;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_require_passing_agent_simulation ON public.agent_contracts;
CREATE TRIGGER trg_require_passing_agent_simulation
BEFORE UPDATE ON public.agent_contracts
FOR EACH ROW EXECUTE FUNCTION public.require_passing_agent_simulation();
