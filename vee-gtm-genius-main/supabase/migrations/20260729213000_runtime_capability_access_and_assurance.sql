-- Autonomy Service Builder PRDs 06 and 07.
-- Separates connector capability, runtime permission, person assurance and
-- resource-specific entitlement. No secret authentication material belongs in
-- these tables; provider credentials remain in the existing encrypted
-- connection/secrets boundary.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Versioned logical operations implemented by a connector adapter.
CREATE TABLE IF NOT EXISTS public.connector_capability_versions (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id            uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  connector_key              text NOT NULL,
  capability_key             text NOT NULL,
  version                    integer NOT NULL CHECK (version > 0),
  status                     text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','review','published','superseded','retired')),
  label                      text NOT NULL,
  description                text NOT NULL DEFAULT '',
  dataset_key                text NOT NULL,
  operation                  text NOT NULL CHECK (operation IN ('read','write','invoke')),
  canonical_inputs           jsonb NOT NULL DEFAULT '[]'::jsonb,
  canonical_outputs          jsonb NOT NULL DEFAULT '[]'::jsonb,
  supported_runtime_scopes   text[] NOT NULL DEFAULT '{}',
  default_exposure           text NOT NULL DEFAULT 'internal' CHECK (default_exposure IN ('internal','confirm_only','resident_visible','never_expose')),
  adapter_operation          text NOT NULL,
  manifest_hash              text,
  created_by                 text,
  published_by               text,
  published_at               timestamptz,
  created_at                 timestamptz NOT NULL DEFAULT now(),
  updated_at                 timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, connector_key, capability_key, version)
);

CREATE INDEX IF NOT EXISTS idx_connector_capability_versions_lookup
  ON public.connector_capability_versions(organization_id, capability_key, status, version DESC);
CREATE INDEX IF NOT EXISTS idx_connector_capability_versions_dataset
  ON public.connector_capability_versions(organization_id, connector_key, dataset_key);

CREATE TRIGGER set_connector_capability_versions_updated_at
  BEFORE UPDATE ON public.connector_capability_versions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Versioned organisation, service, dataset, capability or field-level policy.
CREATE TABLE IF NOT EXISTS public.runtime_capability_access_policies (
  id                           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id              uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id              uuid REFERENCES public.service_areas(id) ON DELETE CASCADE,
  connector_key                text,
  dataset_key                  text,
  capability_key               text,
  version                      integer NOT NULL CHECK (version > 0),
  status                       text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','review','published','superseded','retired')),
  runtime_scopes               text[] NOT NULL DEFAULT '{}',
  effect                       text NOT NULL DEFAULT 'deny' CHECK (effect IN ('allow','deny','allow_filtered','human_only')),
  minimum_identity_assurance   text NOT NULL DEFAULT 'I0',
  required_relationships       text[] NOT NULL DEFAULT '{}',
  required_resource_bindings   jsonb NOT NULL DEFAULT '[]'::jsonb,
  accepted_proof_methods       text[] NOT NULL DEFAULT '{}',
  permitted_input_fields       text[] NOT NULL DEFAULT '{}',
  permitted_output_fields      text[] NOT NULL DEFAULT '{}',
  prohibited_output_fields     text[] NOT NULL DEFAULT '{}',
  fallback                     text NOT NULL DEFAULT 'deny' CHECK (fallback IN ('ask','step_up','human_review','continue_without','deny')),
  purpose                      text NOT NULL DEFAULT '',
  owner_role                   text NOT NULL,
  policy_hash                  text,
  created_by                   text,
  published_by                 text,
  published_at                 timestamptz,
  created_at                   timestamptz NOT NULL DEFAULT now(),
  updated_at                   timestamptz NOT NULL DEFAULT now(),
  CHECK (connector_key IS NOT NULL OR dataset_key IS NOT NULL OR capability_key IS NOT NULL OR service_area_id IS NULL),
  UNIQUE (organization_id, service_area_id, connector_key, dataset_key, capability_key, version)
);

CREATE INDEX IF NOT EXISTS idx_runtime_access_policy_resolution
  ON public.runtime_capability_access_policies(
    organization_id,
    service_area_id,
    capability_key,
    status,
    version DESC
  );

CREATE TRIGGER set_runtime_capability_access_policies_updated_at
  BEFORE UPDATE ON public.runtime_capability_access_policies
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- The methods the organisation can use to issue scoped assurance claims.
CREATE TABLE IF NOT EXISTS public.authentication_method_versions (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id       uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  method_key            text NOT NULL,
  version               integer NOT NULL CHECK (version > 0),
  status                text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','review','published','superseded','retired')),
  label                 text NOT NULL,
  description           text NOT NULL DEFAULT '',
  provider_key          text,
  issued_claims         jsonb NOT NULL DEFAULT '[]'::jsonb,
  supported_service_areas uuid[] NOT NULL DEFAULT '{}',
  assurance_strength    text NOT NULL DEFAULT 'I0',
  expiry_seconds        integer CHECK (expiry_seconds IS NULL OR expiry_seconds > 0),
  method_configuration  jsonb NOT NULL DEFAULT '{}'::jsonb,
  accessibility_routes  jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by            text,
  published_by          text,
  published_at          timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, method_key, version)
);

CREATE INDEX IF NOT EXISTS idx_authentication_method_versions_lookup
  ON public.authentication_method_versions(organization_id, method_key, status, version DESC);

CREATE TRIGGER set_authentication_method_versions_updated_at
  BEFORE UPDATE ON public.authentication_method_versions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Scoped claims established during a resident or assisted-service session.
CREATE TABLE IF NOT EXISTS public.session_assurance_claims (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id          uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id          uuid REFERENCES public.service_areas(id) ON DELETE SET NULL,
  session_id               text NOT NULL,
  conversation_id          uuid,
  claim_type               text NOT NULL CHECK (claim_type IN ('identity','contact','relationship','resource_binding','action_confirmation')),
  claim_scope              text NOT NULL,
  subject_key              text,
  resource_type            text,
  resource_key             text,
  method_key               text NOT NULL,
  method_version           integer,
  strength                 text NOT NULL DEFAULT 'I0',
  issuer                   text,
  evidence_reference       text,
  metadata                 jsonb NOT NULL DEFAULT '{}'::jsonb,
  issued_at                timestamptz NOT NULL DEFAULT now(),
  expires_at               timestamptz,
  revoked_at               timestamptz,
  revocation_reason        text,
  created_at               timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_session_assurance_claims_active
  ON public.session_assurance_claims(organization_id, session_id, claim_type, claim_scope)
  WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_session_resource_bindings
  ON public.session_assurance_claims(organization_id, session_id, resource_type, resource_key)
  WHERE claim_type = 'resource_binding' AND revoked_at IS NULL;

-- Append-only decision evidence. Secret proof values must never be written here.
CREATE TABLE IF NOT EXISTS public.runtime_capability_access_audit (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id          uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id          uuid REFERENCES public.service_areas(id) ON DELETE SET NULL,
  procedure_id             uuid,
  service_release_id       uuid,
  session_id               text,
  runtime_scope            text NOT NULL,
  connector_key            text,
  capability_key           text NOT NULL,
  requested_input_fields   text[] NOT NULL DEFAULT '{}',
  requested_output_fields  text[] NOT NULL DEFAULT '{}',
  permitted_output_fields  text[] NOT NULL DEFAULT '{}',
  filtered_output_fields   text[] NOT NULL DEFAULT '{}',
  result                   text NOT NULL CHECK (result IN ('allow','allow_filtered','step_up','human_review','deny')),
  missing_requirements     jsonb NOT NULL DEFAULT '[]'::jsonb,
  policy_id                uuid REFERENCES public.runtime_capability_access_policies(id) ON DELETE SET NULL,
  policy_version           integer,
  purpose                  text,
  correlation_id           text,
  evaluated_at             timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_runtime_capability_access_audit_lookup
  ON public.runtime_capability_access_audit(organization_id, evaluated_at DESC);
CREATE INDEX IF NOT EXISTS idx_runtime_capability_access_audit_session
  ON public.runtime_capability_access_audit(organization_id, session_id, evaluated_at DESC);

-- RLS follows the Clerk + anon membership pattern used by the rest of Autonomy.
DO $$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'connector_capability_versions',
    'runtime_capability_access_policies',
    'authentication_method_versions',
    'session_assurance_claims',
    'runtime_capability_access_audit'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_table);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true)',
      v_table || '_service_bypass', v_table
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO anon USING (organization_id IN (
        SELECT t.organization_id FROM public.teams t
        JOIN public.team_members tm ON tm.team_id = t.id
        WHERE tm.user_id = public.get_current_clerk_user_id()
      ))',
      v_table || '_anon_select', v_table
    );
  END LOOP;
END $$;

-- Only the three administrative contract tables are directly writable by
-- organisation members. Session claims and audit are written through trusted
-- runtime functions using service_role.
CREATE POLICY connector_capability_versions_anon_insert ON public.connector_capability_versions
  FOR INSERT TO anon WITH CHECK (organization_id IN (
    SELECT t.organization_id FROM public.teams t JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  ));
CREATE POLICY connector_capability_versions_anon_update ON public.connector_capability_versions
  FOR UPDATE TO anon USING (organization_id IN (
    SELECT t.organization_id FROM public.teams t JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  )) WITH CHECK (organization_id IN (
    SELECT t.organization_id FROM public.teams t JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  ));

CREATE POLICY runtime_capability_access_policies_anon_insert ON public.runtime_capability_access_policies
  FOR INSERT TO anon WITH CHECK (organization_id IN (
    SELECT t.organization_id FROM public.teams t JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  ));
CREATE POLICY runtime_capability_access_policies_anon_update ON public.runtime_capability_access_policies
  FOR UPDATE TO anon USING (organization_id IN (
    SELECT t.organization_id FROM public.teams t JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  )) WITH CHECK (organization_id IN (
    SELECT t.organization_id FROM public.teams t JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  ));

CREATE POLICY authentication_method_versions_anon_insert ON public.authentication_method_versions
  FOR INSERT TO anon WITH CHECK (organization_id IN (
    SELECT t.organization_id FROM public.teams t JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  ));
CREATE POLICY authentication_method_versions_anon_update ON public.authentication_method_versions
  FOR UPDATE TO anon USING (organization_id IN (
    SELECT t.organization_id FROM public.teams t JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  )) WITH CHECK (organization_id IN (
    SELECT t.organization_id FROM public.teams t JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  ));
