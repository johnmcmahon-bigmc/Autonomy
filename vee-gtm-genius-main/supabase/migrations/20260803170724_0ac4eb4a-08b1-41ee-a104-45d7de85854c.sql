-- Outcome Agent PR 15 — published procedures as governed agent capabilities.

CREATE TABLE IF NOT EXISTS public.procedure_capability_bindings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  capability_definition_id uuid NOT NULL REFERENCES public.capability_definitions(id) ON DELETE CASCADE,
  capability_version integer NOT NULL,
  star_definition_id uuid NOT NULL REFERENCES public.star_definitions(id) ON DELETE CASCADE,
  procedure_release_id text NOT NULL,
  procedure_version integer NOT NULL CHECK (procedure_version > 0),
  input_schema jsonb NOT NULL DEFAULT '{"type":"object","properties":{}}'::jsonb,
  output_schema jsonb NOT NULL DEFAULT '{"type":"object","properties":{}}'::jsonb,
  allowed_terminal_states text[] NOT NULL DEFAULT ARRAY['completed','awaiting_approval']::text[],
  maximum_nested_depth integer NOT NULL DEFAULT 3 CHECK (maximum_nested_depth BETWEEN 1 AND 5),
  timeout_seconds integer NOT NULL DEFAULT 900 CHECK (timeout_seconds BETWEEN 30 AND 3600),
  enabled boolean NOT NULL DEFAULT false,
  created_by text NOT NULL,
  updated_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (capability_definition_id, capability_version),
  UNIQUE (organization_id, procedure_release_id, procedure_version)
);

CREATE TABLE IF NOT EXISTS public.procedure_capability_invocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  parent_agent_run_id uuid NOT NULL REFERENCES public.agent_runs(id) ON DELETE CASCADE,
  parent_action_id uuid NOT NULL REFERENCES public.agent_actions(id) ON DELETE CASCADE,
  binding_id uuid NOT NULL REFERENCES public.procedure_capability_bindings(id),
  capability_definition_id uuid NOT NULL REFERENCES public.capability_definitions(id),
  capability_version integer NOT NULL,
  child_star_execution_id uuid REFERENCES public.star_executions(id) ON DELETE SET NULL,
  invocation_depth integer NOT NULL CHECK (invocation_depth BETWEEN 1 AND 5),
  idempotency_key text NOT NULL,
  input_snapshot jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','running','awaiting_approval','completed','blocked','failed','cancelled','timed_out')),
  output_snapshot jsonb,
  error jsonb,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, capability_definition_id, idempotency_key)
);

ALTER TABLE public.agent_runs
  ADD COLUMN IF NOT EXISTS parent_agent_run_id uuid REFERENCES public.agent_runs(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS procedure_capability_invocation_id uuid REFERENCES public.procedure_capability_invocations(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS invocation_depth integer NOT NULL DEFAULT 0 CHECK (invocation_depth BETWEEN 0 AND 5);

CREATE INDEX IF NOT EXISTS idx_procedure_capability_bindings_org
  ON public.procedure_capability_bindings (organization_id, enabled);
CREATE INDEX IF NOT EXISTS idx_procedure_capability_bindings_star
  ON public.procedure_capability_bindings (star_definition_id, procedure_version);
CREATE INDEX IF NOT EXISTS idx_procedure_capability_invocations_parent
  ON public.procedure_capability_invocations (parent_agent_run_id, created_at);
CREATE INDEX IF NOT EXISTS idx_procedure_capability_invocations_child
  ON public.procedure_capability_invocations (child_star_execution_id);
CREATE INDEX IF NOT EXISTS idx_agent_runs_parent_agent
  ON public.agent_runs (parent_agent_run_id, created_at);

CREATE OR REPLACE FUNCTION public.set_procedure_capability_binding_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;
DROP TRIGGER IF EXISTS trg_procedure_capability_binding_updated_at ON public.procedure_capability_bindings;
CREATE TRIGGER trg_procedure_capability_binding_updated_at
BEFORE UPDATE ON public.procedure_capability_bindings
FOR EACH ROW EXECUTE FUNCTION public.set_procedure_capability_binding_updated_at();

CREATE OR REPLACE FUNCTION public.validate_procedure_capability_binding()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE definition record;
BEGIN
  SELECT * INTO definition
  FROM public.capability_definitions
  WHERE id = NEW.capability_definition_id
    AND organization_id = NEW.organization_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Procedure capability definition is not available in this workspace';
  END IF;
  IF definition.provider_type <> 'procedure' THEN
    RAISE EXCEPTION 'Procedure binding requires provider_type=procedure';
  END IF;
  IF definition.current_version <> NEW.capability_version THEN
    RAISE EXCEPTION 'Procedure capability binding must use the current capability version';
  END IF;
  IF NEW.enabled AND definition.certification NOT IN ('propose_ready','autonomous_ready') THEN
    RAISE EXCEPTION 'Enabled procedure capability requires propose-ready or autonomous-ready certification';
  END IF;
  IF NEW.enabled AND NOT definition.enabled THEN
    RAISE EXCEPTION 'Disabled capability definition cannot have an enabled procedure binding';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_validate_procedure_capability_binding ON public.procedure_capability_bindings;
CREATE TRIGGER trg_validate_procedure_capability_binding
BEFORE INSERT OR UPDATE ON public.procedure_capability_bindings
FOR EACH ROW EXECUTE FUNCTION public.validate_procedure_capability_binding();

CREATE OR REPLACE FUNCTION public.procedure_capability_cycle_exists(
  p_parent_agent_run_id uuid,
  p_star_definition_id uuid
) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH RECURSIVE ancestry AS (
    SELECT r.id, r.parent_agent_run_id, i.binding_id
    FROM public.agent_runs r
    LEFT JOIN public.procedure_capability_invocations i
      ON i.id = r.procedure_capability_invocation_id
    WHERE r.id = p_parent_agent_run_id
    UNION ALL
    SELECT parent.id, parent.parent_agent_run_id, pi.binding_id
    FROM public.agent_runs parent
    JOIN ancestry child ON child.parent_agent_run_id = parent.id
    LEFT JOIN public.procedure_capability_invocations pi
      ON pi.id = parent.procedure_capability_invocation_id
  )
  SELECT EXISTS (
    SELECT 1
    FROM ancestry a
    JOIN public.procedure_capability_bindings b ON b.id = a.binding_id
    WHERE b.star_definition_id = p_star_definition_id
  );
$$;

ALTER TABLE public.procedure_capability_bindings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.procedure_capability_invocations ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.procedure_capability_bindings, public.procedure_capability_invocations TO authenticated;
GRANT ALL ON public.procedure_capability_bindings, public.procedure_capability_invocations TO service_role;

DROP POLICY IF EXISTS procedure_capability_bindings_member_read ON public.procedure_capability_bindings;
CREATE POLICY procedure_capability_bindings_member_read
ON public.procedure_capability_bindings FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.workspace_role_assignments wra
    WHERE wra.organization_id = procedure_capability_bindings.organization_id
      AND wra.user_id = public.get_current_clerk_user_id()
  )
);
DROP POLICY IF EXISTS procedure_capability_invocations_member_read ON public.procedure_capability_invocations;
CREATE POLICY procedure_capability_invocations_member_read
ON public.procedure_capability_invocations FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.workspace_role_assignments wra
    WHERE wra.organization_id = procedure_capability_invocations.organization_id
      AND wra.user_id = public.get_current_clerk_user_id()
  )
);
DROP POLICY IF EXISTS procedure_capability_bindings_service_write ON public.procedure_capability_bindings;
CREATE POLICY procedure_capability_bindings_service_write
ON public.procedure_capability_bindings FOR ALL TO service_role
USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS procedure_capability_invocations_service_write ON public.procedure_capability_invocations;
CREATE POLICY procedure_capability_invocations_service_write
ON public.procedure_capability_invocations FOR ALL TO service_role
USING (true) WITH CHECK (true);

COMMENT ON TABLE public.procedure_capability_bindings IS
  'Exact published procedure releases exposed as typed capabilities to bounded agents.';
COMMENT ON TABLE public.procedure_capability_invocations IS
  'Nested governed procedure executions initiated by an Outcome Agent capability call.';