-- Outcome Agent PR 6 — immutable Agent Contract versions and publication controls.

INSERT INTO public.permissions (key, description, category, scope) VALUES
  ('agent:contract:view', 'View Agent Contracts and version history', 'agents', 'workspace'),
  ('agent:contract:manage', 'Create and edit draft Agent Contracts', 'agents', 'workspace'),
  ('agent:contract:publish', 'Publish, suspend and retire Agent Contracts', 'agents', 'workspace')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.role_permissions (role, scope, permission_key) VALUES
  ('owner','workspace','agent:contract:view'),('owner','workspace','agent:contract:manage'),('owner','workspace','agent:contract:publish'),
  ('admin','workspace','agent:contract:view'),('admin','workspace','agent:contract:manage'),('admin','workspace','agent:contract:publish'),
  ('member','workspace','agent:contract:view'),('member','workspace','agent:contract:manage'),
  ('guest','workspace','agent:contract:view')
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS public.agent_contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id text NOT NULL,
  procedure_release_id text NOT NULL,
  canvas_node_id text NOT NULL,
  label text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','testing','published','suspended','retired')),
  current_version integer NOT NULL DEFAULT 1 CHECK (current_version > 0),
  published_version integer,
  contract jsonb NOT NULL,
  validation_summary jsonb NOT NULL DEFAULT '{"valid":false,"issues":[]}'::jsonb,
  compiled_from jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by text NOT NULL,
  updated_by text NOT NULL,
  published_by text,
  published_at timestamptz,
  suspended_by text,
  suspended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, procedure_release_id, canvas_node_id)
);

CREATE TABLE IF NOT EXISTS public.agent_contract_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_contract_id uuid NOT NULL REFERENCES public.agent_contracts(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  version integer NOT NULL CHECK (version > 0),
  status text NOT NULL CHECK (status IN ('draft','testing','published','suspended','retired')),
  contract jsonb NOT NULL,
  validation_summary jsonb NOT NULL,
  change_type text NOT NULL CHECK (change_type IN ('created','updated','validated','published','suspended','retired')),
  changed_by text NOT NULL,
  change_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agent_contract_id, version)
);

CREATE INDEX IF NOT EXISTS idx_agent_contracts_org ON public.agent_contracts (organization_id, status);
CREATE INDEX IF NOT EXISTS idx_agent_contracts_procedure ON public.agent_contracts (organization_id, procedure_release_id);
CREATE INDEX IF NOT EXISTS idx_agent_contract_versions_contract ON public.agent_contract_versions (agent_contract_id, version DESC);

CREATE OR REPLACE FUNCTION public.validate_agent_contract_shape(p_contract jsonb)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE issues jsonb := '[]'::jsonb;
BEGIN
  IF jsonb_typeof(p_contract) <> 'object' THEN
    RETURN jsonb_build_object('valid', false, 'issues', jsonb_build_array(jsonb_build_object('path','$','message','Contract must be an object')));
  END IF;
  IF length(trim(COALESCE(p_contract->>'objective',''))) = 0 THEN
    issues := issues || jsonb_build_array(jsonb_build_object('path','objective','message','Objective is required'));
  END IF;
  IF jsonb_typeof(p_contract->'scope') <> 'object' THEN
    issues := issues || jsonb_build_array(jsonb_build_object('path','scope','message','Scope is required'));
  END IF;
  IF jsonb_typeof(p_contract->'capabilities') <> 'array' THEN
    issues := issues || jsonb_build_array(jsonb_build_object('path','capabilities','message','Capabilities must be an array'));
  END IF;
  IF jsonb_typeof(p_contract->'limits') <> 'object' THEN
    issues := issues || jsonb_build_array(jsonb_build_object('path','limits','message','Limits are required'));
  END IF;
  IF jsonb_typeof(p_contract->'completion') <> 'object' THEN
    issues := issues || jsonb_build_array(jsonb_build_object('path','completion','message','Completion definition is required'));
  END IF;
  RETURN jsonb_build_object('valid', jsonb_array_length(issues) = 0, 'issues', issues);
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_agent_contract_capabilities(p_organization_id uuid, p_contract jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE issues jsonb := '[]'::jsonb; grant_item jsonb; definition record;
BEGIN
  FOR grant_item IN SELECT value FROM jsonb_array_elements(COALESCE(p_contract->'capabilities','[]'::jsonb)) LOOP
    SELECT * INTO definition FROM public.capability_definitions
    WHERE organization_id = p_organization_id AND id::text = grant_item->>'capabilityId' AND enabled = true;
    IF NOT FOUND THEN
      issues := issues || jsonb_build_array(jsonb_build_object('path','capabilities','message','Capability is missing, disabled or outside the workspace','capabilityId',grant_item->>'capabilityId'));
    ELSIF grant_item->>'capabilityVersion' <> definition.current_version::text THEN
      issues := issues || jsonb_build_array(jsonb_build_object('path','capabilities','message','Capability version is not current','capabilityId',grant_item->>'capabilityId'));
    ELSIF grant_item->>'authority' = 'perform' AND definition.certification <> 'autonomous_ready' THEN
      issues := issues || jsonb_build_array(jsonb_build_object('path','capabilities','message','Perform requires autonomous-ready certification','capabilityId',grant_item->>'capabilityId'));
    ELSIF grant_item->>'authority' = 'propose' AND definition.certification NOT IN ('propose_ready','autonomous_ready') THEN
      issues := issues || jsonb_build_array(jsonb_build_object('path','capabilities','message','Propose requires propose-ready certification','capabilityId',grant_item->>'capabilityId'));
    ELSIF grant_item->>'authority' = 'inspect' AND definition.certification NOT IN ('read_ready','propose_ready','autonomous_ready') THEN
      issues := issues || jsonb_build_array(jsonb_build_object('path','capabilities','message','Inspect requires read-ready certification','capabilityId',grant_item->>'capabilityId'));
    END IF;
  END LOOP;
  RETURN jsonb_build_object('valid', jsonb_array_length(issues)=0, 'issues', issues);
END;
$$;

CREATE OR REPLACE FUNCTION public.set_agent_contract_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
DROP TRIGGER IF EXISTS trg_agent_contract_updated_at ON public.agent_contracts;
CREATE TRIGGER trg_agent_contract_updated_at BEFORE UPDATE ON public.agent_contracts FOR EACH ROW EXECUTE FUNCTION public.set_agent_contract_updated_at();

ALTER TABLE public.agent_contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_contract_versions ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.agent_contracts, public.agent_contract_versions TO authenticated;
GRANT ALL ON public.agent_contracts, public.agent_contract_versions TO service_role;

DROP POLICY IF EXISTS agent_contracts_member_read ON public.agent_contracts;
CREATE POLICY agent_contracts_member_read ON public.agent_contracts FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.workspace_role_assignments wra WHERE wra.organization_id=agent_contracts.organization_id AND wra.user_id=public.get_current_clerk_user_id())
);
DROP POLICY IF EXISTS agent_contract_versions_member_read ON public.agent_contract_versions;
CREATE POLICY agent_contract_versions_member_read ON public.agent_contract_versions FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.workspace_role_assignments wra WHERE wra.organization_id=agent_contract_versions.organization_id AND wra.user_id=public.get_current_clerk_user_id())
);
DROP POLICY IF EXISTS agent_contracts_service_write ON public.agent_contracts;
CREATE POLICY agent_contracts_service_write ON public.agent_contracts FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS agent_contract_versions_service_write ON public.agent_contract_versions;
CREATE POLICY agent_contract_versions_service_write ON public.agent_contract_versions FOR ALL TO service_role USING (true) WITH CHECK (true);