-- Autonomy Service Builder PRD 10.
-- A service release pins policy, Canvas, case, capability, access, assurance
-- and Resident Experience versions so runtime behaviour can be reconstructed.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.service_release_manifests (
  id                               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id                  uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id                  uuid NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  procedure_id                     uuid NOT NULL REFERENCES public.service_area_procedures(id) ON DELETE CASCADE,
  release_number                   integer NOT NULL CHECK (release_number > 0),
  status                           text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','validating','needs_changes','awaiting_approval','approved','deploying','live','superseded','rolled_back','retired')),
  environment                      text NOT NULL DEFAULT 'test' CHECK (environment IN ('development','test','staging','production')),
  procedure_canvas_version         integer NOT NULL,
  procedure_canvas_hash            text NOT NULL,
  policy_pack_id                   uuid,
  policy_pack_version              integer,
  decision_model_id                uuid,
  decision_model_version           integer,
  decision_model_hash              text,
  service_requirement_model_id     uuid,
  service_requirement_version      integer,
  case_type_id                     uuid,
  case_type_version                integer,
  resident_experience_contract_id  uuid,
  resident_experience_version      integer,
  resident_experience_checksum     text,
  connector_capability_manifest    jsonb NOT NULL DEFAULT '[]'::jsonb,
  runtime_access_policy_manifest   jsonb NOT NULL DEFAULT '[]'::jsonb,
  authentication_method_manifest   jsonb NOT NULL DEFAULT '[]'::jsonb,
  communication_manifest           jsonb NOT NULL DEFAULT '[]'::jsonb,
  model_prompt_provenance          jsonb NOT NULL DEFAULT '{}'::jsonb,
  readiness_report                 jsonb NOT NULL DEFAULT '{}'::jsonb,
  manifest_hash                    text NOT NULL,
  supersedes_release_id            uuid REFERENCES public.service_release_manifests(id) ON DELETE SET NULL,
  rollback_of_release_id           uuid REFERENCES public.service_release_manifests(id) ON DELETE SET NULL,
  created_by                       text NOT NULL,
  approved_by                      text,
  approved_at                      timestamptz,
  deployed_by                      text,
  deployed_at                      timestamptz,
  created_at                       timestamptz NOT NULL DEFAULT now(),
  updated_at                       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (procedure_id, release_number),
  UNIQUE (procedure_id, environment, manifest_hash)
);

CREATE INDEX IF NOT EXISTS idx_service_release_manifests_area
  ON public.service_release_manifests(service_area_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_service_release_manifests_procedure
  ON public.service_release_manifests(procedure_id, release_number DESC);
CREATE INDEX IF NOT EXISTS idx_service_release_manifests_live
  ON public.service_release_manifests(procedure_id, environment, status)
  WHERE status = 'live';

CREATE TRIGGER set_service_release_manifests_updated_at
  BEFORE UPDATE ON public.service_release_manifests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.service_release_scenarios (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  release_id           uuid NOT NULL REFERENCES public.service_release_manifests(id) ON DELETE CASCADE,
  scenario_key         text NOT NULL,
  name                 text NOT NULL,
  description          text NOT NULL DEFAULT '',
  scenario_type        text NOT NULL CHECK (scenario_type IN ('standard','emergency','vulnerability','human_review','connector_failure','no_match','optional_evidence','missing_binding','cross_service','authentication_failure','prohibited_field','case_failure','communication_failure','resume','policy_change','custom')),
  input_facts          jsonb NOT NULL DEFAULT '{}'::jsonb,
  assurance_claims     jsonb NOT NULL DEFAULT '[]'::jsonb,
  connector_fixtures   jsonb NOT NULL DEFAULT '{}'::jsonb,
  expected_path        jsonb NOT NULL DEFAULT '[]'::jsonb,
  expected_outcomes    jsonb NOT NULL DEFAULT '{}'::jsonb,
  origin               text NOT NULL DEFAULT 'generated' CHECK (origin IN ('generated','manual','imported')),
  required             boolean NOT NULL DEFAULT true,
  created_by           text,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  UNIQUE (release_id, scenario_key)
);

CREATE INDEX IF NOT EXISTS idx_service_release_scenarios_release
  ON public.service_release_scenarios(release_id, scenario_type);

CREATE TRIGGER set_service_release_scenarios_updated_at
  BEFORE UPDATE ON public.service_release_scenarios
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.service_release_test_runs (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  release_id            uuid NOT NULL REFERENCES public.service_release_manifests(id) ON DELETE CASCADE,
  status                text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','passed','failed','cancelled')),
  executor_version      text,
  environment           text NOT NULL DEFAULT 'simulation',
  summary               jsonb NOT NULL DEFAULT '{}'::jsonb,
  started_by            text NOT NULL,
  started_at            timestamptz NOT NULL DEFAULT now(),
  completed_at          timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_service_release_test_runs_release
  ON public.service_release_test_runs(release_id, started_at DESC);

CREATE TABLE IF NOT EXISTS public.service_release_test_results (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_run_id            uuid NOT NULL REFERENCES public.service_release_test_runs(id) ON DELETE CASCADE,
  scenario_id            uuid NOT NULL REFERENCES public.service_release_scenarios(id) ON DELETE CASCADE,
  status                 text NOT NULL CHECK (status IN ('passed','failed','blocked','skipped')),
  actual_path            jsonb NOT NULL DEFAULT '[]'::jsonb,
  actual_outcomes        jsonb NOT NULL DEFAULT '{}'::jsonb,
  assertions             jsonb NOT NULL DEFAULT '[]'::jsonb,
  execution_id           uuid,
  xflow_reference        text,
  error                  text,
  duration_ms            integer CHECK (duration_ms IS NULL OR duration_ms >= 0),
  created_at             timestamptz NOT NULL DEFAULT now(),
  UNIQUE (test_run_id, scenario_id)
);

CREATE INDEX IF NOT EXISTS idx_service_release_test_results_run
  ON public.service_release_test_results(test_run_id, status);

DO $$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'service_release_manifests',
    'service_release_scenarios',
    'service_release_test_runs',
    'service_release_test_results'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_table);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true)',
      v_table || '_service_bypass', v_table
    );
  END LOOP;
END $$;

CREATE POLICY service_release_manifests_anon_select ON public.service_release_manifests
  FOR SELECT TO anon USING (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );
CREATE POLICY service_release_manifests_anon_insert ON public.service_release_manifests
  FOR INSERT TO anon WITH CHECK (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );
CREATE POLICY service_release_manifests_anon_update ON public.service_release_manifests
  FOR UPDATE TO anon USING (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  ) WITH CHECK (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- Child records inherit access through the release manifest.
CREATE POLICY service_release_scenarios_anon_select ON public.service_release_scenarios
  FOR SELECT TO anon USING (release_id IN (
    SELECT id FROM public.service_release_manifests WHERE organization_id IN (
      SELECT t.organization_id FROM public.teams t JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  ));
CREATE POLICY service_release_scenarios_anon_write ON public.service_release_scenarios
  FOR ALL TO anon USING (release_id IN (
    SELECT id FROM public.service_release_manifests WHERE organization_id IN (
      SELECT t.organization_id FROM public.teams t JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  )) WITH CHECK (release_id IN (
    SELECT id FROM public.service_release_manifests WHERE organization_id IN (
      SELECT t.organization_id FROM public.teams t JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  ));

CREATE POLICY service_release_test_runs_anon_select ON public.service_release_test_runs
  FOR SELECT TO anon USING (release_id IN (
    SELECT id FROM public.service_release_manifests WHERE organization_id IN (
      SELECT t.organization_id FROM public.teams t JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  ));
CREATE POLICY service_release_test_results_anon_select ON public.service_release_test_results
  FOR SELECT TO anon USING (test_run_id IN (
    SELECT tr.id FROM public.service_release_test_runs tr
    JOIN public.service_release_manifests rm ON rm.id = tr.release_id
    WHERE rm.organization_id IN (
      SELECT t.organization_id FROM public.teams t JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  ));
