-- PRD 08: Hazard Case Management as a configured package on the generic case platform.
-- No hazard-specific column is added to service_cases.

CREATE TABLE IF NOT EXISTS public.case_migration_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id uuid NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  case_type_id uuid REFERENCES public.case_types(id) ON DELETE SET NULL,
  source_system text NOT NULL,
  mode text NOT NULL CHECK (mode IN ('dry_run','commit','delta')),
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running','completed','completed_with_errors','failed','cancelled')),
  source_count integer NOT NULL DEFAULT 0,
  mapped_count integer NOT NULL DEFAULT 0,
  created_count integer NOT NULL DEFAULT 0,
  updated_count integer NOT NULL DEFAULT 0,
  skipped_count integer NOT NULL DEFAULT 0,
  error_count integer NOT NULL DEFAULT 0,
  reconciliation jsonb NOT NULL DEFAULT '{}'::jsonb,
  started_by text,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.case_migration_rows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  migration_run_id uuid NOT NULL REFERENCES public.case_migration_runs(id) ON DELETE CASCADE,
  source_record_id text NOT NULL,
  target_case_id uuid REFERENCES public.service_cases(id) ON DELETE SET NULL,
  target_reference text,
  status text NOT NULL CHECK (status IN ('mapped','created','updated','skipped','error')),
  source_hash text,
  mapping jsonb NOT NULL DEFAULT '{}'::jsonb,
  warnings jsonb NOT NULL DEFAULT '[]'::jsonb,
  errors jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(migration_run_id,source_record_id)
);
CREATE INDEX IF NOT EXISTS idx_case_migration_rows_target ON public.case_migration_rows(target_case_id);

ALTER TABLE public.case_migration_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.case_migration_rows ENABLE ROW LEVEL SECURITY;
CREATE POLICY case_migration_runs_service_bypass ON public.case_migration_runs FOR ALL TO service_role USING(true) WITH CHECK(true);
CREATE POLICY case_migration_rows_service_bypass ON public.case_migration_rows FOR ALL TO service_role USING(true) WITH CHECK(true);
CREATE POLICY case_migration_runs_anon_select ON public.case_migration_runs FOR SELECT TO anon USING(public.is_current_user_org_member(organization_id));
CREATE POLICY case_migration_rows_anon_select ON public.case_migration_rows FOR SELECT TO anon USING(migration_run_id IN (SELECT id FROM public.case_migration_runs WHERE public.is_current_user_org_member(organization_id)));

CREATE OR REPLACE FUNCTION public.seed_housing_hazard_case_type(p_service_area_id uuid,p_actor_id text DEFAULT 'system-migration')
RETURNS public.case_type_versions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=public
AS $$
DECLARE
  v_area public.service_areas;
  v_type public.case_types;
  v_version public.case_type_versions;
BEGIN
  SELECT * INTO v_area FROM public.service_areas WHERE id=p_service_area_id;
  IF v_area.id IS NULL THEN RAISE EXCEPTION 'Service area not found'; END IF;
  IF lower(coalesce(v_area.domain,'')) <> 'housing' AND lower(v_area.slug) <> 'housing' THEN
    RAISE EXCEPTION 'Hazard package can only be seeded into a Housing service area';
  END IF;

  SELECT * INTO v_type FROM public.case_types WHERE service_area_id=v_area.id AND case_type_key='housing-hazard';
  IF v_type.id IS NULL THEN
    INSERT INTO public.case_types(organization_id,service_area_id,case_type_key,name,description,created_by)
    VALUES(v_area.organization_id,v_area.id,'housing-hazard','Housing hazard','A generic Housing case type configured for hazards, evidence, investigations, remedial works and statutory deadlines.',p_actor_id)
    RETURNING * INTO v_type;
  END IF;

  SELECT * INTO v_version FROM public.case_type_versions WHERE case_type_id=v_type.id AND status='published' ORDER BY version DESC LIMIT 1;
  IF v_version.id IS NOT NULL THEN RETURN v_version; END IF;

  INSERT INTO public.case_type_versions(
    case_type_id,version,status,schema,layout,status_model,sla_model,permissions,schema_hash,published_at,published_by
  ) VALUES (
    v_type.id,
    1,
    'published',
    jsonb_build_object('properties',jsonb_build_array(
      jsonb_build_object('key','hazard_type','label','Hazard type','dataType','single_select','required',true,'searchable',true,'filterable',true,'ontologyMapping','hazard.type'),
      jsonb_build_object('key','hazard_category','label','Hazard category','dataType','single_select','required',false,'searchable',true,'filterable',true,'allowedValues',jsonb_build_array('emergency','significant','out_of_scope','uncategorised'),'ontologyMapping','hazard.category'),
      jsonb_build_object('key','affected_locations','label','Affected rooms or locations','dataType','multi_select','required',false,'ontologyMapping','hazard.location'),
      jsonb_build_object('key','description','label','Hazard description','dataType','long_text','required',true,'searchable',true,'ontologyMapping','hazard.description'),
      jsonb_build_object('key','immediate_danger','label','Immediate danger','dataType','boolean','required',true,'ontologyMapping','hazard.immediate_risk'),
      jsonb_build_object('key','health_risk','label','Health risk','dataType','long_text','required',false,'sensitive',true,'classification','special_category','aiUseAllowed',true,'ontologyMapping','resident.health_risk'),
      jsonb_build_object('key','vulnerability_indicators','label','Vulnerability indicators','dataType','multi_select','required',false,'sensitive',true,'classification','special_category','aiUseAllowed',true,'ontologyMapping','resident.vulnerability'),
      jsonb_build_object('key','household_composition','label','Household composition','dataType','long_text','required',false,'sensitive',true,'classification','personal'),
      jsonb_build_object('key','property_reference','label','Property reference','dataType','external_reference','required',false,'searchable',true,'ontologyMapping','property.reference'),
      jsonb_build_object('key','tenancy_reference','label','Tenancy reference','dataType','external_reference','required',false,'searchable',true,'sensitive',true,'classification','personal','ontologyMapping','tenancy.reference'),
      jsonb_build_object('key','previous_reports','label','Previous reports','dataType','integer','required',false,'ontologyMapping','repair.previous_report_count'),
      jsonb_build_object('key','investigation_outcome','label','Investigation outcome','dataType','long_text','required',false),
      jsonb_build_object('key','remedial_works','label','Remedial works','dataType','long_text','required',false),
      jsonb_build_object('key','decant_required','label','Decant required','dataType','boolean','required',false),
      jsonb_build_object('key','contact_preference','label','Resident contact preference','dataType','single_select','required',false,'classification','personal'),
      jsonb_build_object('key','evidence_complete','label','Evidence complete','dataType','boolean','required',false,'computed',true)
    )),
    jsonb_build_object(
      'labels',jsonb_build_object('primaryParty','Resident','primaryLocation','Property'),
      'headerProperties',jsonb_build_array('hazard_type','hazard_category','property_reference'),
      'sections',jsonb_build_array(
        jsonb_build_object('key','hazard','label','Hazard','properties',jsonb_build_array('hazard_type','hazard_category','affected_locations','description','immediate_danger')),
        jsonb_build_object('key','household','label','Resident and household','properties',jsonb_build_array('health_risk','vulnerability_indicators','household_composition','contact_preference')),
        jsonb_build_object('key','response','label','Investigation and works','properties',jsonb_build_array('investigation_outcome','remedial_works','decant_required','evidence_complete'))
      )
    ),
    jsonb_build_object(
      'initialStatus','reported',
      'statuses',jsonb_build_array(
        jsonb_build_object('key','reported','label','Reported','category','open'),
        jsonb_build_object('key','categorisation_required','label','Categorisation required','category','in_progress'),
        jsonb_build_object('key','investigation_scheduled','label','Investigation scheduled','category','in_progress'),
        jsonb_build_object('key','investigated','label','Investigated','category','in_progress'),
        jsonb_build_object('key','summary_issued','label','Summary issued','category','in_progress'),
        jsonb_build_object('key','works_scheduled','label','Works scheduled','category','in_progress'),
        jsonb_build_object('key','works_started','label','Works started','category','in_progress'),
        jsonb_build_object('key','works_completed','label','Works completed','category','in_progress'),
        jsonb_build_object('key','closure_review','label','Closure review','category','waiting'),
        jsonb_build_object('key','closed','label','Closed','category','closed','closed',true),
        jsonb_build_object('key','cancelled','label','Cancelled','category','cancelled','closed',true),
        jsonb_build_object('key','out_of_scope','label','Out of scope','category','closed','closed',true)
      ),
      'transitions',jsonb_build_array(
        jsonb_build_object('key','triage','label','Begin triage','from','reported','to','categorisation_required'),
        jsonb_build_object('key','schedule_investigation','label','Schedule investigation','from','categorisation_required','to','investigation_scheduled'),
        jsonb_build_object('key','record_investigation','label','Record investigation','from','investigation_scheduled','to','investigated','requiredProperties',jsonb_build_array('investigation_outcome')),
        jsonb_build_object('key','issue_summary','label','Issue written summary','from','investigated','to','summary_issued'),
        jsonb_build_object('key','schedule_works','label','Schedule works','from','summary_issued','to','works_scheduled'),
        jsonb_build_object('key','start_works','label','Start works','from','works_scheduled','to','works_started'),
        jsonb_build_object('key','complete_works','label','Complete works','from','works_started','to','works_completed'),
        jsonb_build_object('key','start_closure_review','label','Start closure review','from','works_completed','to','closure_review'),
        jsonb_build_object('key','close','label','Close case','from','closure_review','to','closed','rationaleRequired',true),
        jsonb_build_object('key','mark_out_of_scope','label','Mark out of scope','from','categorisation_required','to','out_of_scope','rationaleRequired',true),
        jsonb_build_object('key','cancel','label','Cancel case','from','reported','to','cancelled','rationaleRequired',true)
      )
    ),
    jsonb_build_object('deadlines',jsonb_build_array(
      jsonb_build_object('key','emergency_investigation','label','Emergency investigation','sourceKind','statutory','sourceReference','Published Awaab''s Law policy pack','startEvent','hazard.categorised.emergency','duration','24 hours','completionEvent','case.investigated'),
      jsonb_build_object('key','significant_investigation','label','Significant hazard investigation','sourceKind','statutory','sourceReference','Published Awaab''s Law policy pack','startEvent','hazard.categorised.significant','duration','10 working days','completionEvent','case.investigated'),
      jsonb_build_object('key','written_summary','label','Written summary','sourceKind','statutory','sourceReference','Published Awaab''s Law policy pack','startEvent','case.investigated','duration','3 working days','completionEvent','case.summary_issued')
    )),
    jsonb_build_object(
      'fields',jsonb_build_object(
        'health_risk',jsonb_build_object('staffView',true,'agentRead',true,'agentWrite',true,'citizenView',false),
        'vulnerability_indicators',jsonb_build_object('staffView',true,'agentRead',true,'agentWrite',true,'citizenView',false)
      )
    ),
    encode(digest(convert_to('housing-hazard-v1','UTF8'),'sha256'),'hex'),
    now(),p_actor_id
  ) RETURNING * INTO v_version;
  RETURN v_version;
END;
$$;

DO $$ DECLARE v_area record; BEGIN
  FOR v_area IN SELECT id FROM public.service_areas WHERE lower(coalesce(domain,''))='housing' OR lower(slug)='housing' LOOP
    PERFORM public.seed_housing_hazard_case_type(v_area.id,'system-migration');
  END LOOP;
END $$;

REVOKE ALL ON FUNCTION public.seed_housing_hazard_case_type(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.seed_housing_hazard_case_type(uuid,text) TO anon,service_role;
