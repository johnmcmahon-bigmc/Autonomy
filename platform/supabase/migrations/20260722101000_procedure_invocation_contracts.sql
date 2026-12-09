CREATE TABLE IF NOT EXISTS public.procedure_invocation_contracts (
  id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id            UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_procedure_id  UUID NOT NULL REFERENCES public.service_area_procedures(id) ON DELETE CASCADE,
  version                    INTEGER NOT NULL DEFAULT 1,
  status                     TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','review','published','retired')),
  contract                   JSONB NOT NULL,
  checksum                   TEXT,
  approved_by                TEXT,
  approved_at                TIMESTAMPTZ,
  created_by                 TEXT,
  created_at                 TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                 TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (service_area_procedure_id, version)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_one_published_invocation_contract
  ON public.procedure_invocation_contracts(service_area_procedure_id)
  WHERE status = 'published';

ALTER TABLE public.procedure_invocation_contracts ENABLE ROW LEVEL SECURITY;
CREATE POLICY procedure_invocation_contracts_service_bypass
  ON public.procedure_invocation_contracts FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY procedure_invocation_contracts_anon_select
  ON public.procedure_invocation_contracts FOR SELECT TO anon USING (
    service_area_procedure_id IN (
      SELECT sap.id FROM public.service_area_procedures sap
      JOIN public.service_areas sa ON sa.id = sap.service_area_id
      JOIN public.teams t ON t.organization_id = sa.organization_id
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE TRIGGER set_procedure_invocation_contracts_updated_at
  BEFORE UPDATE ON public.procedure_invocation_contracts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

COMMENT ON TABLE public.procedure_invocation_contracts IS
  'Versioned runtime contract defining assurance, facts, decisions, tools and the operational STAR invoked by a procedure.';
