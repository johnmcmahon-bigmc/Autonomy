-- Outcome Agent PR 2 — workspace-scoped capability registry
-- Design-time registry only. No capability execution is enabled by this migration.

INSERT INTO public.permissions (key, description, category, scope) VALUES
  ('agent:capability:view', 'View certified and draft agent capabilities', 'agents', 'workspace'),
  ('agent:capability:manage', 'Create, edit, certify, suspend and deprecate agent capabilities', 'agents', 'workspace')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.role_permissions (role, scope, permission_key) VALUES
  ('owner', 'workspace', 'agent:capability:view'),
  ('owner', 'workspace', 'agent:capability:manage'),
  ('admin', 'workspace', 'agent:capability:view'),
  ('admin', 'workspace', 'agent:capability:manage'),
  ('member', 'workspace', 'agent:capability:view'),
  ('guest', 'workspace', 'agent:capability:view')
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS public.capability_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  capability_key text NOT NULL,
  current_version integer NOT NULL DEFAULT 1 CHECK (current_version > 0),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  provider_type text NOT NULL CHECK (provider_type IN ('connector', 'node', 'platform', 'procedure')),
  provider_id text NOT NULL,
  source_reference jsonb NOT NULL DEFAULT '{}'::jsonb,
  effect text NOT NULL CHECK (effect IN ('read', 'transform', 'communicate', 'write', 'financial', 'human_request')),
  risk text NOT NULL CHECK (risk IN ('low', 'medium', 'high', 'critical')),
  data_sensitivity text NOT NULL CHECK (data_sensitivity IN ('operational', 'personal', 'special_category')),
  minimum_authentication text CHECK (minimum_authentication IS NULL OR minimum_authentication IN ('A0', 'A1', 'A2', 'A3', 'A4')),
  default_authority text CHECK (default_authority IS NULL OR default_authority IN ('inspect', 'propose', 'perform', 'approval_required', 'prohibited')),
  input_schema jsonb NOT NULL DEFAULT '{"type":"object","properties":{}}'::jsonb,
  output_schema jsonb NOT NULL DEFAULT '{"type":"object","properties":{}}'::jsonb,
  dry_run_supported boolean NOT NULL DEFAULT false,
  dry_run_required boolean NOT NULL DEFAULT false,
  idempotent boolean NOT NULL DEFAULT false,
  reversible boolean NOT NULL DEFAULT false,
  rate_limit text,
  timeout_seconds integer NOT NULL DEFAULT 30 CHECK (timeout_seconds BETWEEN 1 AND 900),
  recoverable_errors text[] NOT NULL DEFAULT '{}'::text[],
  certification text NOT NULL DEFAULT 'declared' CHECK (certification IN ('declared', 'connected', 'executable', 'read_ready', 'propose_ready', 'autonomous_ready', 'suspended', 'deprecated')),
  enabled boolean NOT NULL DEFAULT true,
  scope_template jsonb NOT NULL DEFAULT '{}'::jsonb,
  approval_defaults jsonb NOT NULL DEFAULT '{}'::jsonb,
  error_policy jsonb NOT NULL DEFAULT '{}'::jsonb,
  audit_behaviour text NOT NULL DEFAULT '',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by text NOT NULL,
  updated_by text NOT NULL,
  certified_by text,
  certified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, capability_key)
);

CREATE TABLE IF NOT EXISTS public.capability_definition_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capability_definition_id uuid NOT NULL REFERENCES public.capability_definitions(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  version integer NOT NULL CHECK (version > 0),
  snapshot jsonb NOT NULL,
  change_type text NOT NULL CHECK (change_type IN ('created', 'updated', 'certified', 'disabled', 'suspended', 'deprecated')),
  change_reason text,
  changed_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (capability_definition_id, version)
);

CREATE INDEX IF NOT EXISTS idx_capability_definitions_org ON public.capability_definitions (organization_id);
CREATE INDEX IF NOT EXISTS idx_capability_definitions_certification ON public.capability_definitions (organization_id, certification, enabled);
CREATE INDEX IF NOT EXISTS idx_capability_definitions_provider ON public.capability_definitions (organization_id, provider_type, provider_id);
CREATE INDEX IF NOT EXISTS idx_capability_definition_versions_definition ON public.capability_definition_versions (capability_definition_id, version DESC);
CREATE INDEX IF NOT EXISTS idx_capability_definition_versions_org ON public.capability_definition_versions (organization_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.validate_capability_definition_safety()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.dry_run_required AND NOT NEW.dry_run_supported THEN
    RAISE EXCEPTION 'dry_run_required requires dry_run_supported';
  END IF;

  IF NEW.certification IN ('read_ready', 'propose_ready', 'autonomous_ready') THEN
    IF jsonb_typeof(NEW.input_schema) <> 'object' OR jsonb_typeof(NEW.output_schema) <> 'object' THEN
      RAISE EXCEPTION 'ready capabilities require object input and output schemas';
    END IF;
    IF length(trim(NEW.audit_behaviour)) = 0 THEN
      RAISE EXCEPTION 'ready capabilities require audit_behaviour';
    END IF;
  END IF;

  IF NEW.certification = 'autonomous_ready' THEN
    IF NEW.risk IN ('high', 'critical') THEN
      RAISE EXCEPTION 'high and critical risk capabilities cannot be autonomous_ready';
    END IF;
    IF NEW.effect IN ('write', 'financial') AND NOT NEW.idempotent THEN
      RAISE EXCEPTION 'autonomous writes and financial actions must be idempotent';
    END IF;
    IF NEW.effect = 'financial' THEN
      RAISE EXCEPTION 'financial capabilities require approval and cannot be autonomous_ready';
    END IF;
    IF NEW.default_authority NOT IN ('inspect', 'propose', 'perform') THEN
      RAISE EXCEPTION 'autonomous_ready capability requires a usable default authority';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_capability_definition_safety ON public.capability_definitions;
CREATE TRIGGER trg_validate_capability_definition_safety
BEFORE INSERT OR UPDATE ON public.capability_definitions
FOR EACH ROW EXECUTE FUNCTION public.validate_capability_definition_safety();

CREATE OR REPLACE FUNCTION public.set_capability_definition_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_capability_definition_updated_at ON public.capability_definitions;
CREATE TRIGGER trg_set_capability_definition_updated_at
BEFORE UPDATE ON public.capability_definitions
FOR EACH ROW EXECUTE FUNCTION public.set_capability_definition_updated_at();

ALTER TABLE public.capability_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capability_definition_versions ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.capability_definitions TO authenticated;
GRANT SELECT ON public.capability_definition_versions TO authenticated;
GRANT ALL ON public.capability_definitions TO service_role;
GRANT ALL ON public.capability_definition_versions TO service_role;

DROP POLICY IF EXISTS capability_definitions_member_read ON public.capability_definitions;
CREATE POLICY capability_definitions_member_read
ON public.capability_definitions FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.workspace_role_assignments wra
    WHERE wra.organization_id = capability_definitions.organization_id
      AND wra.user_id = public.get_current_clerk_user_id()
  )
);

DROP POLICY IF EXISTS capability_definition_versions_member_read ON public.capability_definition_versions;
CREATE POLICY capability_definition_versions_member_read
ON public.capability_definition_versions FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.workspace_role_assignments wra
    WHERE wra.organization_id = capability_definition_versions.organization_id
      AND wra.user_id = public.get_current_clerk_user_id()
  )
);

DROP POLICY IF EXISTS capability_definitions_service_write ON public.capability_definitions;
CREATE POLICY capability_definitions_service_write
ON public.capability_definitions FOR ALL TO service_role
USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS capability_definition_versions_service_write ON public.capability_definition_versions;
CREATE POLICY capability_definition_versions_service_write
ON public.capability_definition_versions FOR ALL TO service_role
USING (true) WITH CHECK (true);

COMMENT ON TABLE public.capability_definitions IS 'Workspace-scoped, certified business capabilities available to bounded Outcome Agents.';
COMMENT ON TABLE public.capability_definition_versions IS 'Immutable snapshots for capability definition changes and certification decisions.';