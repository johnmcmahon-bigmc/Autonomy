CREATE TABLE IF NOT EXISTS public.govuk_notify_notifications (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  star_execution_id   UUID REFERENCES public.star_executions(id) ON DELETE SET NULL,
  node_id             TEXT,
  channel             TEXT NOT NULL CHECK (channel IN ('sms', 'email', 'letter')),
  template_id         TEXT NOT NULL,
  reference           TEXT,
  notify_notification_id UUID,
  status              TEXT NOT NULL CHECK (status IN ('sent', 'failed', 'skipped')),
  error_message       TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_govuk_notify_notifications_execution
  ON public.govuk_notify_notifications(star_execution_id);
ALTER TABLE public.govuk_notify_notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS govuk_notify_notifications_service_bypass ON public.govuk_notify_notifications;
CREATE POLICY govuk_notify_notifications_service_bypass ON public.govuk_notify_notifications
  FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.govuk_pay_payments (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  star_execution_id   UUID REFERENCES public.star_executions(id) ON DELETE SET NULL,
  node_id             TEXT,
  payment_id          TEXT,
  reference           TEXT NOT NULL,
  amount_pence         INTEGER NOT NULL,
  status              TEXT NOT NULL CHECK (status IN ('created', 'started', 'submitted', 'success', 'failed', 'cancelled', 'error')),
  resumed_at          TIMESTAMPTZ,
  error_message       TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_govuk_pay_payments_execution ON public.govuk_pay_payments(star_execution_id);
CREATE INDEX IF NOT EXISTS idx_govuk_pay_payments_payment_id ON public.govuk_pay_payments(payment_id);
DROP TRIGGER IF EXISTS set_govuk_pay_payments_updated_at ON public.govuk_pay_payments;
CREATE TRIGGER set_govuk_pay_payments_updated_at
  BEFORE UPDATE ON public.govuk_pay_payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
ALTER TABLE public.govuk_pay_payments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS govuk_pay_payments_service_bypass ON public.govuk_pay_payments;
CREATE POLICY govuk_pay_payments_service_bypass ON public.govuk_pay_payments
  FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.public_sector_integrations (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  integration_type  TEXT NOT NULL CHECK (integration_type IN ('govuk_notify', 'govuk_pay')),
  account_name      TEXT,
  connection_data   JSONB NOT NULL DEFAULT '{}'::jsonb,
  status            TEXT NOT NULL DEFAULT 'connected' CHECK (status IN ('connected', 'error')),
  last_validated_at TIMESTAMPTZ,
  connected_by      TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, integration_type)
);
CREATE INDEX IF NOT EXISTS idx_public_sector_integrations_org ON public.public_sector_integrations(organization_id);
DROP TRIGGER IF EXISTS set_public_sector_integrations_updated_at ON public.public_sector_integrations;
CREATE TRIGGER set_public_sector_integrations_updated_at
  BEFORE UPDATE ON public.public_sector_integrations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
ALTER TABLE public.public_sector_integrations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS psi_service_bypass ON public.public_sector_integrations;
CREATE POLICY psi_service_bypass ON public.public_sector_integrations
  FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS psi_anon_select ON public.public_sector_integrations;
CREATE POLICY psi_anon_select ON public.public_sector_integrations
  FOR SELECT TO anon USING (organization_id IN (
    SELECT t.organization_id FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  ));
DROP POLICY IF EXISTS psi_anon_delete ON public.public_sector_integrations;
CREATE POLICY psi_anon_delete ON public.public_sector_integrations
  FOR DELETE TO anon USING (organization_id IN (
    SELECT t.organization_id FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  ));

CREATE TABLE IF NOT EXISTS public.public_sector_integration_secrets (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id           UUID NOT NULL UNIQUE REFERENCES public.public_sector_integrations(id) ON DELETE CASCADE,
  encrypted_api_key        TEXT,
  encrypted_webhook_secret TEXT,
  key_id                   TEXT NOT NULL DEFAULT 'v1',
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);
DROP TRIGGER IF EXISTS set_public_sector_integration_secrets_updated_at ON public.public_sector_integration_secrets;
CREATE TRIGGER set_public_sector_integration_secrets_updated_at
  BEFORE UPDATE ON public.public_sector_integration_secrets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
ALTER TABLE public.public_sector_integration_secrets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS psis_service_bypass ON public.public_sector_integration_secrets;
CREATE POLICY psis_service_bypass ON public.public_sector_integration_secrets
  FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Anon users can view star_definitions in their org" ON public.star_definitions;
CREATE POLICY "Anon users can view star_definitions in their org"
  ON public.star_definitions FOR SELECT TO anon
  USING (organization_id IN (
    SELECT t.organization_id FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  ));

CREATE TABLE IF NOT EXISTS public.knowledge_documents (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id       UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id       UUID REFERENCES public.service_areas(id) ON DELETE CASCADE,
  document_key          TEXT NOT NULL,
  title                 TEXT NOT NULL,
  document_type         TEXT NOT NULL CHECK (document_type IN (
    'primary_legislation','secondary_legislation','statutory_guidance',
    'local_policy','procedure','service_standard','operational_guidance','faq','research'
  )),
  authority_level       SMALLINT NOT NULL DEFAULT 50 CHECK (authority_level BETWEEN 1 AND 100),
  binding_status        TEXT NOT NULL DEFAULT 'advisory' CHECK (binding_status IN ('binding','advisory','informative')),
  jurisdiction          TEXT,
  source_url            TEXT,
  source_publisher      TEXT,
  effective_from        DATE,
  effective_to          DATE,
  version_label         TEXT,
  checksum              TEXT,
  content_type          TEXT,
  indexing_status       TEXT NOT NULL DEFAULT 'pending' CHECK (indexing_status IN ('pending','fetching','indexed','failed','superseded')),
  indexed_at            TIMESTAMPTZ,
  chunk_count           INTEGER NOT NULL DEFAULT 0,
  error_message         TEXT,
  owner_role            TEXT,
  review_cycle          TEXT,
  citation_behaviour    TEXT NOT NULL DEFAULT 'always' CHECK (citation_behaviour IN ('always','when_relevant','never')),
  ontology_mappings     TEXT[] NOT NULL DEFAULT '{}',
  metadata              JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by            TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, document_key)
);
CREATE INDEX IF NOT EXISTS idx_knowledge_documents_org ON public.knowledge_documents(organization_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_documents_service ON public.knowledge_documents(service_area_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_documents_status ON public.knowledge_documents(indexing_status);
ALTER TABLE public.knowledge_documents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS knowledge_documents_service_bypass ON public.knowledge_documents;
CREATE POLICY knowledge_documents_service_bypass ON public.knowledge_documents
  FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS knowledge_documents_anon_select ON public.knowledge_documents;
CREATE POLICY knowledge_documents_anon_select ON public.knowledge_documents
  FOR SELECT TO anon USING (organization_id IN (
    SELECT t.organization_id FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  ));

ALTER TABLE public.internal_knowledge_chunks
  ADD COLUMN IF NOT EXISTS knowledge_document_id UUID REFERENCES public.knowledge_documents(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_internal_knowledge_document_meta
  ON public.internal_knowledge_chunks(knowledge_document_id);

CREATE TABLE IF NOT EXISTS public.policy_packs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id UUID NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  pack_key TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','review','published','retired')),
  version INTEGER NOT NULL DEFAULT 1,
  jurisdiction TEXT,
  effective_from DATE,
  effective_to DATE,
  owner_role TEXT,
  approved_by TEXT,
  approved_at TIMESTAMPTZ,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, pack_key, version)
);

CREATE TABLE IF NOT EXISTS public.policy_pack_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_pack_id UUID NOT NULL REFERENCES public.policy_packs(id) ON DELETE CASCADE,
  knowledge_document_id UUID NOT NULL REFERENCES public.knowledge_documents(id) ON DELETE CASCADE,
  precedence INTEGER NOT NULL DEFAULT 100,
  purpose TEXT NOT NULL DEFAULT 'evidence' CHECK (purpose IN ('authority','interpretation','evidence','procedure','communication')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (policy_pack_id, knowledge_document_id)
);

CREATE TABLE IF NOT EXISTS public.service_decision_models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id UUID NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  policy_pack_id UUID REFERENCES public.policy_packs(id) ON DELETE SET NULL,
  model_key TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','review','published','retired')),
  version INTEGER NOT NULL DEFAULT 1,
  model JSONB NOT NULL DEFAULT '{}'::jsonb,
  compilation_report JSONB NOT NULL DEFAULT '{}'::jsonb,
  compiled_from_hash TEXT,
  compiled_at TIMESTAMPTZ,
  approved_by TEXT,
  approved_at TIMESTAMPTZ,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, model_key, version)
);

CREATE TABLE IF NOT EXISTS public.procedure_decision_model_bindings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_area_procedure_id UUID NOT NULL REFERENCES public.service_area_procedures(id) ON DELETE CASCADE,
  service_decision_model_id UUID NOT NULL REFERENCES public.service_decision_models(id) ON DELETE CASCADE,
  target_decisions TEXT[] NOT NULL DEFAULT '{}',
  evidence_strategy TEXT NOT NULL DEFAULT 'minimum_sufficient' CHECK (evidence_strategy IN ('minimum_sufficient','comprehensive','human_led')),
  question_strategy TEXT NOT NULL DEFAULT 'highest_decision_value' CHECK (question_strategy IN ('highest_decision_value','policy_order','user_led')),
  confidence_threshold NUMERIC(4,3) NOT NULL DEFAULT 0.900,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (service_area_procedure_id, service_decision_model_id)
);

ALTER TABLE public.policy_packs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.policy_pack_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_decision_models ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.procedure_decision_model_bindings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS policy_packs_service_bypass ON public.policy_packs;
CREATE POLICY policy_packs_service_bypass ON public.policy_packs FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS policy_pack_documents_service_bypass ON public.policy_pack_documents;
CREATE POLICY policy_pack_documents_service_bypass ON public.policy_pack_documents FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS service_decision_models_service_bypass ON public.service_decision_models;
CREATE POLICY service_decision_models_service_bypass ON public.service_decision_models FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS procedure_decision_bindings_service_bypass ON public.procedure_decision_model_bindings;
CREATE POLICY procedure_decision_bindings_service_bypass ON public.procedure_decision_model_bindings FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS policy_packs_anon_select ON public.policy_packs;
CREATE POLICY policy_packs_anon_select ON public.policy_packs FOR SELECT TO anon USING (
  service_area_id IN (
    SELECT sa.id FROM public.service_areas sa
    JOIN public.teams t ON t.organization_id = sa.organization_id
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  )
);
DROP POLICY IF EXISTS policy_pack_documents_anon_select ON public.policy_pack_documents;
CREATE POLICY policy_pack_documents_anon_select ON public.policy_pack_documents FOR SELECT TO anon USING (
  policy_pack_id IN (SELECT id FROM public.policy_packs)
);
DROP POLICY IF EXISTS service_decision_models_anon_select ON public.service_decision_models;
CREATE POLICY service_decision_models_anon_select ON public.service_decision_models FOR SELECT TO anon USING (
  service_area_id IN (
    SELECT sa.id FROM public.service_areas sa
    JOIN public.teams t ON t.organization_id = sa.organization_id
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  )
);
DROP POLICY IF EXISTS procedure_decision_bindings_anon_select ON public.procedure_decision_model_bindings;
CREATE POLICY procedure_decision_bindings_anon_select ON public.procedure_decision_model_bindings FOR SELECT TO anon USING (
  service_area_procedure_id IN (
    SELECT sap.id FROM public.service_area_procedures sap
    JOIN public.service_areas sa ON sa.id = sap.service_area_id
    JOIN public.teams t ON t.organization_id = sa.organization_id
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  )
);

DROP TRIGGER IF EXISTS set_knowledge_documents_updated_at ON public.knowledge_documents;
CREATE TRIGGER set_knowledge_documents_updated_at BEFORE UPDATE ON public.knowledge_documents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS set_policy_packs_updated_at ON public.policy_packs;
CREATE TRIGGER set_policy_packs_updated_at BEFORE UPDATE ON public.policy_packs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS set_service_decision_models_updated_at ON public.service_decision_models;
CREATE TRIGGER set_service_decision_models_updated_at BEFORE UPDATE ON public.service_decision_models
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

NOTIFY pgrst, 'reload schema';
