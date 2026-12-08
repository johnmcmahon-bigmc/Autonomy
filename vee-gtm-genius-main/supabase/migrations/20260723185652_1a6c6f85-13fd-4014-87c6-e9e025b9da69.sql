-- Autonomy generic case-management core.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION public.is_current_user_org_member(p_organization_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE t.organization_id = p_organization_id
      AND tm.user_id = public.get_current_clerk_user_id()
  );
$$;
REVOKE ALL ON FUNCTION public.is_current_user_org_member(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_current_user_org_member(uuid) TO anon, service_role;

CREATE TABLE IF NOT EXISTS public.case_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id uuid NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  case_type_key text NOT NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  is_enabled boolean NOT NULL DEFAULT true,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(service_area_id, case_type_key)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.case_types TO anon, authenticated;
GRANT ALL ON public.case_types TO service_role;

CREATE TABLE IF NOT EXISTS public.case_type_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_type_id uuid NOT NULL REFERENCES public.case_types(id) ON DELETE CASCADE,
  version integer NOT NULL CHECK (version > 0),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','review','published','retired')),
  schema jsonb NOT NULL DEFAULT '{"properties":[]}'::jsonb,
  layout jsonb NOT NULL DEFAULT '{}'::jsonb,
  status_model jsonb NOT NULL DEFAULT '{"statuses":[],"transitions":[]}'::jsonb,
  sla_model jsonb NOT NULL DEFAULT '{"deadlines":[]}'::jsonb,
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  schema_hash text,
  published_at timestamptz,
  published_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(case_type_id, version)
);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_case_type_active_version
  ON public.case_type_versions(case_type_id) WHERE status = 'published';
GRANT SELECT, INSERT, UPDATE, DELETE ON public.case_type_versions TO anon, authenticated;
GRANT ALL ON public.case_type_versions TO service_role;

CREATE TABLE IF NOT EXISTS public.service_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id uuid NOT NULL REFERENCES public.service_areas(id) ON DELETE RESTRICT,
  case_type_id uuid NOT NULL REFERENCES public.case_types(id) ON DELETE RESTRICT,
  case_type_version_id uuid NOT NULL REFERENCES public.case_type_versions(id) ON DELETE RESTRICT,
  reference text NOT NULL,
  title text NOT NULL DEFAULT '',
  summary text NOT NULL DEFAULT '',
  status_key text NOT NULL,
  priority_key text NOT NULL DEFAULT 'normal',
  owning_team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  assigned_user_id text,
  source_channel text NOT NULL DEFAULT 'staff',
  primary_party_id text,
  primary_location_id text,
  opened_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  next_action_at timestamptz,
  sla_state text NOT NULL DEFAULT 'not_started'
    CHECK (sla_state IN ('not_started','on_track','at_risk','breached','completed','paused')),
  properties jsonb NOT NULL DEFAULT '{}'::jsonb,
  record_version bigint NOT NULL DEFAULT 1,
  created_by_actor_type text NOT NULL DEFAULT 'user'
    CHECK (created_by_actor_type IN ('user','agent','system','migration')),
  created_by_actor_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(organization_id, reference)
);
CREATE INDEX IF NOT EXISTS idx_service_cases_area_type_status ON public.service_cases(service_area_id, case_type_id, status_key);
CREATE INDEX IF NOT EXISTS idx_service_cases_assignment ON public.service_cases(organization_id, owning_team_id, assigned_user_id);
CREATE INDEX IF NOT EXISTS idx_service_cases_next_action ON public.service_cases(organization_id, next_action_at) WHERE closed_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_service_cases_properties_gin ON public.service_cases USING gin(properties);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_cases TO anon, authenticated;
GRANT ALL ON public.service_cases TO service_role;

CREATE TABLE IF NOT EXISTS public.case_parties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES public.service_cases(id) ON DELETE CASCADE,
  party_id text NOT NULL,
  role_key text NOT NULL,
  display_name text,
  is_primary boolean NOT NULL DEFAULT false,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(case_id, party_id, role_key)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.case_parties TO anon, authenticated;
GRANT ALL ON public.case_parties TO service_role;

CREATE TABLE IF NOT EXISTS public.case_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES public.service_cases(id) ON DELETE CASCADE,
  location_id text NOT NULL,
  role_key text NOT NULL DEFAULT 'primary',
  display_label text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(case_id, location_id, role_key)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.case_locations TO anon, authenticated;
GRANT ALL ON public.case_locations TO service_role;

CREATE TABLE IF NOT EXISTS public.case_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES public.service_cases(id) ON DELETE CASCADE,
  note_kind text NOT NULL DEFAULT 'internal'
    CHECK (note_kind IN ('internal','citizen_visible','system','confidential','decision_rationale')),
  body text NOT NULL,
  actor_type text NOT NULL CHECK (actor_type IN ('user','agent','system','migration')),
  actor_id text,
  execution_id uuid REFERENCES public.star_executions(id) ON DELETE SET NULL,
  node_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  redacted_at timestamptz,
  redacted_by text,
  redaction_reason text
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.case_notes TO anon, authenticated;
GRANT ALL ON public.case_notes TO service_role;

CREATE TABLE IF NOT EXISTS public.case_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  case_id uuid NOT NULL REFERENCES public.service_cases(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  actor_type text NOT NULL CHECK (actor_type IN ('user','agent','system','migration')),
  actor_id text,
  source text NOT NULL DEFAULT 'case_command',
  correlation_id uuid NOT NULL DEFAULT gen_random_uuid(),
  execution_id uuid REFERENCES public.star_executions(id) ON DELETE SET NULL,
  node_id text,
  reason text,
  previous_value jsonb,
  new_value jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_case_events_case_created ON public.case_events(case_id, created_at DESC);
GRANT SELECT, INSERT ON public.case_events TO anon, authenticated;
GRANT ALL ON public.case_events TO service_role;

CREATE TABLE IF NOT EXISTS public.case_evidence_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES public.service_cases(id) ON DELETE CASCADE,
  evidence_id text NOT NULL,
  evidence_kind text NOT NULL,
  source text NOT NULL DEFAULT 'upload',
  classification text NOT NULL DEFAULT 'operational',
  purpose text,
  execution_id uuid REFERENCES public.star_executions(id) ON DELETE SET NULL,
  node_id text,
  created_by_actor_type text NOT NULL DEFAULT 'user',
  created_by_actor_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(case_id, evidence_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.case_evidence_links TO anon, authenticated;
GRANT ALL ON public.case_evidence_links TO service_role;

CREATE TABLE IF NOT EXISTS public.case_execution_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES public.service_cases(id) ON DELETE CASCADE,
  execution_id uuid NOT NULL REFERENCES public.star_executions(id) ON DELETE CASCADE,
  relationship text NOT NULL DEFAULT 'related'
    CHECK (relationship IN ('created','primary','related','follow_up','replay')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(case_id, execution_id)
);
CREATE INDEX IF NOT EXISTS idx_case_execution_links_execution ON public.case_execution_links(execution_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.case_execution_links TO anon, authenticated;
GRANT ALL ON public.case_execution_links TO service_role;

CREATE TABLE IF NOT EXISTS public.case_relationships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES public.service_cases(id) ON DELETE CASCADE,
  related_case_id uuid NOT NULL REFERENCES public.service_cases(id) ON DELETE CASCADE,
  relationship text NOT NULL
    CHECK (relationship IN ('duplicate','parent','child','related','predecessor','successor','merged_into','common_incident','common_location')),
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK(case_id <> related_case_id),
  UNIQUE(case_id, related_case_id, relationship)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.case_relationships TO anon, authenticated;
GRANT ALL ON public.case_relationships TO service_role;

CREATE TABLE IF NOT EXISTS public.case_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  case_id uuid REFERENCES public.service_cases(id) ON DELETE CASCADE,
  execution_id uuid REFERENCES public.star_executions(id) ON DELETE CASCADE,
  node_execution_id uuid REFERENCES public.node_executions(id) ON DELETE SET NULL,
  node_id text,
  task_type text NOT NULL DEFAULT 'human_review',
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open','assigned','in_review','completed','cancelled','expired')),
  assigned_team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  assigned_user_id text,
  decision_contract jsonb NOT NULL DEFAULT '{"outcomes":[]}'::jsonb,
  evidence_context jsonb NOT NULL DEFAULT '[]'::jsonb,
  policy_context jsonb NOT NULL DEFAULT '[]'::jsonb,
  due_at timestamptz,
  escalation_at timestamptz,
  outcome_key text,
  rationale text,
  completed_by text,
  completed_at timestamptz,
  created_by_actor_type text NOT NULL DEFAULT 'agent',
  created_by_actor_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK(case_id IS NOT NULL OR execution_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_case_tasks_work_queue ON public.case_tasks(organization_id, status, assigned_team_id, assigned_user_id, due_at);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_open_task_per_execution_node ON public.case_tasks(execution_id, node_id, task_type) WHERE status IN ('open','assigned','in_review');
GRANT SELECT, INSERT, UPDATE, DELETE ON public.case_tasks TO anon, authenticated;
GRANT ALL ON public.case_tasks TO service_role;

CREATE TABLE IF NOT EXISTS public.case_deadlines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES public.service_cases(id) ON DELETE CASCADE,
  deadline_key text NOT NULL,
  label text NOT NULL,
  source_kind text NOT NULL DEFAULT 'service'
    CHECK (source_kind IN ('statutory','policy','service','task')),
  source_reference text,
  policy_pack_id uuid REFERENCES public.policy_packs(id) ON DELETE SET NULL,
  decision_model_id uuid REFERENCES public.service_decision_models(id) ON DELETE SET NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  due_at timestamptz NOT NULL,
  paused_at timestamptz,
  completed_at timestamptz,
  breached_at timestamptz,
  calculation_inputs jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(case_id, deadline_key, started_at)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.case_deadlines TO anon, authenticated;
GRANT ALL ON public.case_deadlines TO service_role;

CREATE TABLE IF NOT EXISTS public.case_external_references (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES public.service_cases(id) ON DELETE CASCADE,
  connector_id text NOT NULL,
  object_type text NOT NULL,
  external_id text NOT NULL,
  external_url text,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(case_id, connector_id, object_type, external_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.case_external_references TO anon, authenticated;
GRANT ALL ON public.case_external_references TO service_role;

CREATE TABLE IF NOT EXISTS public.case_command_idempotency (
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  command_name text NOT NULL,
  idempotency_key text NOT NULL,
  result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(organization_id, command_name, idempotency_key)
);
GRANT SELECT, INSERT ON public.case_command_idempotency TO anon, authenticated;
GRANT ALL ON public.case_command_idempotency TO service_role;

CREATE SEQUENCE IF NOT EXISTS public.service_case_reference_seq;
CREATE OR REPLACE FUNCTION public.next_service_case_reference(p_case_type_key text)
RETURNS text LANGUAGE plpgsql VOLATILE AS $$
DECLARE v_prefix text;
BEGIN
  v_prefix := upper(regexp_replace(coalesce(p_case_type_key,'CASE'),'[^a-zA-Z0-9]','','g'));
  v_prefix := left(coalesce(nullif(v_prefix,''),'CASE'),6);
  RETURN v_prefix || '-' || to_char(now(),'YYYY') || '-' || lpad(nextval('public.service_case_reference_seq')::text,7,'0');
END; $$;

CREATE OR REPLACE FUNCTION public.validate_case_properties(p_case_type_version_id uuid, p_properties jsonb)
RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_schema jsonb; v_property jsonb; v_key text;
BEGIN
  SELECT schema INTO v_schema FROM public.case_type_versions WHERE id=p_case_type_version_id;
  IF v_schema IS NULL THEN RAISE EXCEPTION 'Case type version not found'; END IF;
  IF jsonb_typeof(coalesce(p_properties,'{}'::jsonb)) <> 'object' THEN
    RAISE EXCEPTION 'Case properties must be a JSON object';
  END IF;
  FOR v_property IN SELECT value FROM jsonb_array_elements(coalesce(v_schema->'properties','[]'::jsonb)) LOOP
    v_key := v_property->>'key';
    IF coalesce((v_property->>'required')::boolean,false)
       AND NOT coalesce(p_properties,'{}'::jsonb) ? v_key THEN
      RAISE EXCEPTION 'Required case property is missing: %', v_key;
    END IF;
  END LOOP;
END; $$;

CREATE OR REPLACE FUNCTION public.create_service_case(
  p_organization_id uuid, p_service_area_id uuid, p_case_type_id uuid,
  p_title text, p_summary text, p_properties jsonb, p_source_channel text,
  p_actor_type text, p_actor_id text, p_idempotency_key text,
  p_initial_status text DEFAULT NULL, p_priority text DEFAULT 'normal',
  p_primary_party_id text DEFAULT NULL, p_primary_location_id text DEFAULT NULL,
  p_execution_id uuid DEFAULT NULL, p_node_id text DEFAULT NULL,
  p_reference text DEFAULT NULL
) RETURNS public.service_cases LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  v_existing jsonb; v_type public.case_types; v_version public.case_type_versions;
  v_case public.service_cases; v_status text; v_reference text; v_correlation uuid:=gen_random_uuid();
BEGIN
  IF p_actor_type NOT IN ('user','agent','system','migration') THEN RAISE EXCEPTION 'Unsupported actor type'; END IF;
  IF p_actor_type='user' AND NOT public.is_current_user_org_member(p_organization_id) THEN RAISE EXCEPTION 'Not authorised for organisation'; END IF;
  SELECT result INTO v_existing FROM public.case_command_idempotency
    WHERE organization_id=p_organization_id AND command_name='CreateCase' AND idempotency_key=p_idempotency_key;
  IF v_existing IS NOT NULL THEN
    SELECT * INTO v_case FROM public.service_cases WHERE id=(v_existing->>'case_id')::uuid;
    RETURN v_case;
  END IF;
  SELECT * INTO v_type FROM public.case_types
    WHERE id=p_case_type_id AND organization_id=p_organization_id
      AND service_area_id=p_service_area_id AND is_enabled;
  IF v_type.id IS NULL THEN RAISE EXCEPTION 'Enabled case type not found in service area'; END IF;
  SELECT * INTO v_version FROM public.case_type_versions
    WHERE case_type_id=p_case_type_id AND status='published' ORDER BY version DESC LIMIT 1;
  IF v_version.id IS NULL THEN RAISE EXCEPTION 'Case type has no published version'; END IF;
  PERFORM public.validate_case_properties(v_version.id,p_properties);
  v_status:=coalesce(p_initial_status,v_version.status_model->>'initialStatus',v_version.status_model->'statuses'->0->>'key','new');
  v_reference:=coalesce(nullif(trim(p_reference),''),public.next_service_case_reference(v_type.case_type_key));
  INSERT INTO public.service_cases(
    organization_id,service_area_id,case_type_id,case_type_version_id,reference,title,summary,
    status_key,priority_key,source_channel,primary_party_id,primary_location_id,properties,
    created_by_actor_type,created_by_actor_id
  ) VALUES (
    p_organization_id,p_service_area_id,p_case_type_id,v_version.id,v_reference,coalesce(p_title,''),
    coalesce(p_summary,''),v_status,coalesce(p_priority,'normal'),coalesce(p_source_channel,'staff'),
    p_primary_party_id,p_primary_location_id,coalesce(p_properties,'{}'::jsonb),p_actor_type,p_actor_id
  ) RETURNING * INTO v_case;
  INSERT INTO public.case_events(organization_id,case_id,event_type,actor_type,actor_id,source,correlation_id,execution_id,node_id,new_value)
    VALUES(p_organization_id,v_case.id,'case.created',p_actor_type,p_actor_id,'CreateCase',v_correlation,p_execution_id,p_node_id,to_jsonb(v_case));
  IF p_execution_id IS NOT NULL THEN
    INSERT INTO public.case_execution_links(case_id,execution_id,relationship)
      VALUES(v_case.id,p_execution_id,'created') ON CONFLICT(case_id,execution_id) DO NOTHING;
  END IF;
  INSERT INTO public.case_command_idempotency(organization_id,command_name,idempotency_key,result)
    VALUES(p_organization_id,'CreateCase',p_idempotency_key,jsonb_build_object('case_id',v_case.id,'reference',v_case.reference));
  RETURN v_case;
END; $$;

CREATE OR REPLACE FUNCTION public.update_service_case_properties(
  p_case_id uuid,p_patch jsonb,p_expected_version bigint,p_actor_type text,p_actor_id text,
  p_reason text DEFAULT NULL,p_execution_id uuid DEFAULT NULL,p_node_id text DEFAULT NULL
) RETURNS public.service_cases LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_case public.service_cases; v_previous jsonb;
BEGIN
  SELECT * INTO v_case FROM public.service_cases WHERE id=p_case_id FOR UPDATE;
  IF v_case.id IS NULL THEN RAISE EXCEPTION 'Case not found'; END IF;
  IF p_actor_type='user' AND NOT public.is_current_user_org_member(v_case.organization_id) THEN RAISE EXCEPTION 'Not authorised for organisation'; END IF;
  IF v_case.record_version<>p_expected_version THEN RAISE EXCEPTION 'Case version conflict: expected %, current %',p_expected_version,v_case.record_version; END IF;
  v_previous:=v_case.properties;
  PERFORM public.validate_case_properties(v_case.case_type_version_id,v_case.properties||coalesce(p_patch,'{}'::jsonb));
  UPDATE public.service_cases SET properties=properties||coalesce(p_patch,'{}'::jsonb),record_version=record_version+1,updated_at=now()
    WHERE id=p_case_id RETURNING * INTO v_case;
  INSERT INTO public.case_events(organization_id,case_id,event_type,actor_type,actor_id,source,execution_id,node_id,reason,previous_value,new_value)
    VALUES(v_case.organization_id,v_case.id,'case.properties.updated',p_actor_type,p_actor_id,'UpdateCaseProperties',p_execution_id,p_node_id,p_reason,v_previous,v_case.properties);
  RETURN v_case;
END; $$;

CREATE OR REPLACE FUNCTION public.transition_service_case(
  p_case_id uuid,p_transition_key text,p_expected_version bigint,p_actor_type text,p_actor_id text,
  p_reason text DEFAULT NULL,p_execution_id uuid DEFAULT NULL,p_node_id text DEFAULT NULL
) RETURNS public.service_cases LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_case public.service_cases; v_model jsonb; v_transition jsonb; v_to text; v_from text; v_closed boolean;
BEGIN
  SELECT * INTO v_case FROM public.service_cases WHERE id=p_case_id FOR UPDATE;
  IF v_case.id IS NULL THEN RAISE EXCEPTION 'Case not found'; END IF;
  IF p_actor_type='user' AND NOT public.is_current_user_org_member(v_case.organization_id) THEN RAISE EXCEPTION 'Not authorised for organisation'; END IF;
  IF v_case.record_version<>p_expected_version THEN RAISE EXCEPTION 'Case version conflict: expected %, current %',p_expected_version,v_case.record_version; END IF;
  SELECT status_model INTO v_model FROM public.case_type_versions WHERE id=v_case.case_type_version_id;
  SELECT value INTO v_transition FROM jsonb_array_elements(coalesce(v_model->'transitions','[]'::jsonb))
    WHERE value->>'key'=p_transition_key AND value->>'from'=v_case.status_key LIMIT 1;
  IF v_transition IS NULL THEN RAISE EXCEPTION 'Transition % is not permitted from status %',p_transition_key,v_case.status_key; END IF;
  v_to:=v_transition->>'to'; v_from:=v_case.status_key;
  SELECT coalesce((value->>'closed')::boolean,false) INTO v_closed
    FROM jsonb_array_elements(coalesce(v_model->'statuses','[]'::jsonb)) WHERE value->>'key'=v_to LIMIT 1;
  UPDATE public.service_cases SET status_key=v_to,record_version=record_version+1,
    closed_at=CASE WHEN coalesce(v_closed,false) THEN now() ELSE NULL END,updated_at=now()
    WHERE id=p_case_id RETURNING * INTO v_case;
  INSERT INTO public.case_events(organization_id,case_id,event_type,actor_type,actor_id,source,execution_id,node_id,reason,previous_value,new_value,metadata)
    VALUES(v_case.organization_id,v_case.id,'case.status.transitioned',p_actor_type,p_actor_id,'TransitionCase',p_execution_id,p_node_id,p_reason,
      jsonb_build_object('status',v_from),jsonb_build_object('status',v_to),jsonb_build_object('transition_key',p_transition_key));
  RETURN v_case;
END; $$;

CREATE OR REPLACE FUNCTION public.add_service_case_note(
  p_case_id uuid,p_note_kind text,p_body text,p_actor_type text,p_actor_id text,
  p_execution_id uuid DEFAULT NULL,p_node_id text DEFAULT NULL
) RETURNS public.case_notes LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_case public.service_cases; v_note public.case_notes;
BEGIN
  SELECT * INTO v_case FROM public.service_cases WHERE id=p_case_id;
  IF v_case.id IS NULL THEN RAISE EXCEPTION 'Case not found'; END IF;
  IF p_actor_type='user' AND NOT public.is_current_user_org_member(v_case.organization_id) THEN RAISE EXCEPTION 'Not authorised for organisation'; END IF;
  INSERT INTO public.case_notes(case_id,note_kind,body,actor_type,actor_id,execution_id,node_id)
    VALUES(p_case_id,p_note_kind,p_body,p_actor_type,p_actor_id,p_execution_id,p_node_id) RETURNING * INTO v_note;
  INSERT INTO public.case_events(organization_id,case_id,event_type,actor_type,actor_id,source,execution_id,node_id,new_value)
    VALUES(v_case.organization_id,p_case_id,'case.note.added',p_actor_type,p_actor_id,'AddCaseNote',p_execution_id,p_node_id,
      jsonb_build_object('note_id',v_note.id,'note_kind',v_note.note_kind));
  RETURN v_note;
END; $$;

CREATE OR REPLACE FUNCTION public.link_service_case_execution(p_case_id uuid,p_execution_id uuid,p_relationship text DEFAULT 'related')
RETURNS public.case_execution_links LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_link public.case_execution_links;
BEGIN
  INSERT INTO public.case_execution_links(case_id,execution_id,relationship) VALUES(p_case_id,p_execution_id,p_relationship)
    ON CONFLICT(case_id,execution_id) DO UPDATE SET relationship=EXCLUDED.relationship RETURNING * INTO v_link;
  RETURN v_link;
END; $$;

DROP TRIGGER IF EXISTS set_case_types_updated_at ON public.case_types;
CREATE TRIGGER set_case_types_updated_at BEFORE UPDATE ON public.case_types FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS set_service_cases_updated_at ON public.service_cases;
CREATE TRIGGER set_service_cases_updated_at BEFORE UPDATE ON public.service_cases FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS set_case_tasks_updated_at ON public.case_tasks;
CREATE TRIGGER set_case_tasks_updated_at BEFORE UPDATE ON public.case_tasks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DO $$ DECLARE v_table text; BEGIN
  FOREACH v_table IN ARRAY ARRAY['case_types','case_type_versions','service_cases','case_parties','case_locations','case_notes','case_events','case_evidence_links','case_execution_links','case_relationships','case_tasks','case_deadlines','case_external_references','case_command_idempotency'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',v_table);
    EXECUTE format('DROP POLICY IF EXISTS %I_service_bypass ON public.%I',v_table,v_table);
    EXECUTE format('CREATE POLICY %I_service_bypass ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true)',v_table,v_table);
  END LOOP;
END $$;

CREATE POLICY case_types_anon_all ON public.case_types FOR ALL TO anon
  USING(public.is_current_user_org_member(organization_id)) WITH CHECK(public.is_current_user_org_member(organization_id));
CREATE POLICY case_type_versions_anon_all ON public.case_type_versions FOR ALL TO anon
  USING(case_type_id IN (SELECT id FROM public.case_types WHERE public.is_current_user_org_member(organization_id)))
  WITH CHECK(case_type_id IN (SELECT id FROM public.case_types WHERE public.is_current_user_org_member(organization_id)));
CREATE POLICY service_cases_anon_all ON public.service_cases FOR ALL TO anon
  USING(public.is_current_user_org_member(organization_id)) WITH CHECK(public.is_current_user_org_member(organization_id));
CREATE POLICY case_parties_anon_all ON public.case_parties FOR ALL TO anon
  USING(case_id IN (SELECT id FROM public.service_cases WHERE public.is_current_user_org_member(organization_id)))
  WITH CHECK(case_id IN (SELECT id FROM public.service_cases WHERE public.is_current_user_org_member(organization_id)));
CREATE POLICY case_locations_anon_all ON public.case_locations FOR ALL TO anon
  USING(case_id IN (SELECT id FROM public.service_cases WHERE public.is_current_user_org_member(organization_id)))
  WITH CHECK(case_id IN (SELECT id FROM public.service_cases WHERE public.is_current_user_org_member(organization_id)));
CREATE POLICY case_notes_anon_all ON public.case_notes FOR ALL TO anon
  USING(case_id IN (SELECT id FROM public.service_cases WHERE public.is_current_user_org_member(organization_id)))
  WITH CHECK(case_id IN (SELECT id FROM public.service_cases WHERE public.is_current_user_org_member(organization_id)));
CREATE POLICY case_events_anon_select ON public.case_events FOR SELECT TO anon
  USING(public.is_current_user_org_member(organization_id));
CREATE POLICY case_evidence_links_anon_all ON public.case_evidence_links FOR ALL TO anon
  USING(case_id IN (SELECT id FROM public.service_cases WHERE public.is_current_user_org_member(organization_id)))
  WITH CHECK(case_id IN (SELECT id FROM public.service_cases WHERE public.is_current_user_org_member(organization_id)));
CREATE POLICY case_execution_links_anon_all ON public.case_execution_links FOR ALL TO anon
  USING(case_id IN (SELECT id FROM public.service_cases WHERE public.is_current_user_org_member(organization_id)))
  WITH CHECK(case_id IN (SELECT id FROM public.service_cases WHERE public.is_current_user_org_member(organization_id)));
CREATE POLICY case_relationships_anon_all ON public.case_relationships FOR ALL TO anon
  USING(case_id IN (SELECT id FROM public.service_cases WHERE public.is_current_user_org_member(organization_id)))
  WITH CHECK(case_id IN (SELECT id FROM public.service_cases WHERE public.is_current_user_org_member(organization_id)));
CREATE POLICY case_tasks_anon_all ON public.case_tasks FOR ALL TO anon
  USING(public.is_current_user_org_member(organization_id)) WITH CHECK(public.is_current_user_org_member(organization_id));
CREATE POLICY case_deadlines_anon_all ON public.case_deadlines FOR ALL TO anon
  USING(case_id IN (SELECT id FROM public.service_cases WHERE public.is_current_user_org_member(organization_id)))
  WITH CHECK(case_id IN (SELECT id FROM public.service_cases WHERE public.is_current_user_org_member(organization_id)));
CREATE POLICY case_external_references_anon_all ON public.case_external_references FOR ALL TO anon
  USING(case_id IN (SELECT id FROM public.service_cases WHERE public.is_current_user_org_member(organization_id)))
  WITH CHECK(case_id IN (SELECT id FROM public.service_cases WHERE public.is_current_user_org_member(organization_id)));

REVOKE ALL ON FUNCTION public.create_service_case(uuid,uuid,uuid,text,text,jsonb,text,text,text,text,text,text,text,text,uuid,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_service_case_properties(uuid,jsonb,bigint,text,text,text,uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.transition_service_case(uuid,text,bigint,text,text,text,uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.add_service_case_note(uuid,text,text,text,text,uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.link_service_case_execution(uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_service_case(uuid,uuid,uuid,text,text,jsonb,text,text,text,text,text,text,text,text,uuid,text,text) TO anon,service_role;
GRANT EXECUTE ON FUNCTION public.update_service_case_properties(uuid,jsonb,bigint,text,text,text,uuid,text) TO anon,service_role;
GRANT EXECUTE ON FUNCTION public.transition_service_case(uuid,text,bigint,text,text,text,uuid,text) TO anon,service_role;
GRANT EXECUTE ON FUNCTION public.add_service_case_note(uuid,text,text,text,text,uuid,text) TO anon,service_role;
GRANT EXECUTE ON FUNCTION public.link_service_case_execution(uuid,uuid,text) TO anon,service_role;

-- ============================================================
-- PRD 02: Case type designer + fix
-- ============================================================
CREATE OR REPLACE FUNCTION public.create_case_type_draft(
  p_organization_id uuid, p_service_area_id uuid, p_case_type_key text,
  p_name text, p_description text DEFAULT '', p_actor_id text DEFAULT NULL
) RETURNS public.case_type_versions LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_type public.case_types; v_version public.case_type_versions;
BEGIN
  IF NOT public.is_current_user_org_member(p_organization_id) THEN RAISE EXCEPTION 'Not authorised for organisation'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.service_areas WHERE id = p_service_area_id AND organization_id = p_organization_id) THEN
    RAISE EXCEPTION 'Service area not found in organisation';
  END IF;
  IF trim(coalesce(p_case_type_key, '')) = '' OR trim(coalesce(p_name, '')) = '' THEN
    RAISE EXCEPTION 'Case type key and name are required';
  END IF;
  INSERT INTO public.case_types(organization_id, service_area_id, case_type_key, name, description, created_by)
  VALUES (p_organization_id, p_service_area_id,
    lower(regexp_replace(trim(p_case_type_key), '[^a-zA-Z0-9]+', '-', 'g')),
    trim(p_name), coalesce(p_description, ''), p_actor_id)
  RETURNING * INTO v_type;
  INSERT INTO public.case_type_versions(case_type_id, version, status, schema, layout, status_model, sla_model, permissions)
  VALUES (v_type.id, 1, 'draft', '{"properties":[]}'::jsonb, '{"sections":[]}'::jsonb,
    '{"initialStatus":"new","statuses":[{"key":"new","label":"New","category":"open"},{"key":"closed","label":"Closed","category":"closed","closed":true}],"transitions":[{"key":"close","label":"Close case","from":"new","to":"closed"}]}'::jsonb,
    '{"deadlines":[]}'::jsonb, '{}'::jsonb) RETURNING * INTO v_version;
  RETURN v_version;
END; $$;

CREATE OR REPLACE FUNCTION public.clone_case_type_draft(p_case_type_id uuid, p_actor_id text DEFAULT NULL)
RETURNS public.case_type_versions LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_type public.case_types; v_source public.case_type_versions; v_version public.case_type_versions; v_next integer;
BEGIN
  SELECT * INTO v_type FROM public.case_types WHERE id = p_case_type_id;
  IF v_type.id IS NULL OR NOT public.is_current_user_org_member(v_type.organization_id) THEN
    RAISE EXCEPTION 'Case type not found or not authorised';
  END IF;
  IF EXISTS (SELECT 1 FROM public.case_type_versions WHERE case_type_id = p_case_type_id AND status IN ('draft','review')) THEN
    RAISE EXCEPTION 'A draft or review version already exists';
  END IF;
  SELECT * INTO v_source FROM public.case_type_versions WHERE case_type_id = p_case_type_id ORDER BY version DESC LIMIT 1;
  IF v_source.id IS NULL THEN RAISE EXCEPTION 'No source version found'; END IF;
  SELECT coalesce(max(version), 0) + 1 INTO v_next FROM public.case_type_versions WHERE case_type_id = p_case_type_id;
  INSERT INTO public.case_type_versions(case_type_id, version, status, schema, layout, status_model, sla_model, permissions)
  VALUES (p_case_type_id, v_next, 'draft', v_source.schema, v_source.layout, v_source.status_model, v_source.sla_model, v_source.permissions)
  RETURNING * INTO v_version;
  RETURN v_version;
END; $$;

CREATE OR REPLACE FUNCTION public.validate_case_type_definition(p_schema jsonb, p_status_model jsonb, p_sla_model jsonb)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE v_errors text[] := '{}'; v_keys text[]; v_status_keys text[]; v_transition jsonb;
BEGIN
  IF jsonb_typeof(coalesce(p_schema->'properties', '[]'::jsonb)) <> 'array' THEN v_errors := array_append(v_errors, 'schema.properties must be an array'); END IF;
  SELECT array_agg(value->>'key') INTO v_keys FROM jsonb_array_elements(coalesce(p_schema->'properties', '[]'::jsonb));
  IF EXISTS (SELECT 1 FROM unnest(coalesce(v_keys, '{}')) k WHERE trim(coalesce(k, '')) = '') THEN
    v_errors := array_append(v_errors, 'Every property requires an immutable key');
  END IF;
  IF cardinality(coalesce(v_keys, '{}')) <> cardinality(ARRAY(SELECT DISTINCT unnest(coalesce(v_keys, '{}')))) THEN
    v_errors := array_append(v_errors, 'Property keys must be unique');
  END IF;
  SELECT array_agg(value->>'key') INTO v_status_keys FROM jsonb_array_elements(coalesce(p_status_model->'statuses', '[]'::jsonb));
  IF cardinality(coalesce(v_status_keys, '{}')) = 0 THEN v_errors := array_append(v_errors, 'At least one case status is required'); END IF;
  IF NOT coalesce(p_status_model->>'initialStatus', '') = ANY(coalesce(v_status_keys, '{}')) THEN
    v_errors := array_append(v_errors, 'initialStatus must match a configured status');
  END IF;
  FOR v_transition IN SELECT value FROM jsonb_array_elements(coalesce(p_status_model->'transitions', '[]'::jsonb)) LOOP
    IF NOT coalesce(v_transition->>'from', '') = ANY(coalesce(v_status_keys, '{}'))
       OR NOT coalesce(v_transition->>'to', '') = ANY(coalesce(v_status_keys, '{}')) THEN
      v_errors := array_append(v_errors, 'Every transition must reference configured from/to statuses');
    END IF;
  END LOOP;
  IF jsonb_typeof(coalesce(p_sla_model->'deadlines', '[]'::jsonb)) <> 'array' THEN
    v_errors := array_append(v_errors, 'sla_model.deadlines must be an array');
  END IF;
  RETURN jsonb_build_object('valid', cardinality(v_errors) = 0, 'errors', to_jsonb(v_errors));
END; $$;

CREATE OR REPLACE FUNCTION public.save_case_type_draft(
  p_version_id uuid, p_schema jsonb, p_layout jsonb, p_status_model jsonb,
  p_sla_model jsonb, p_permissions jsonb, p_mark_for_review boolean DEFAULT false
) RETURNS public.case_type_versions LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_version public.case_type_versions; v_org uuid;
BEGIN
  SELECT * INTO v_version FROM public.case_type_versions WHERE id = p_version_id;
  SELECT organization_id INTO v_org FROM public.case_types WHERE id = v_version.case_type_id;
  IF v_version.id IS NULL OR v_org IS NULL OR NOT public.is_current_user_org_member(v_org) THEN
    RAISE EXCEPTION 'Case type version not found or not authorised';
  END IF;
  IF v_version.status NOT IN ('draft','review') THEN RAISE EXCEPTION 'Published or retired case type versions are immutable'; END IF;
  UPDATE public.case_type_versions
  SET schema = coalesce(p_schema, '{"properties":[]}'::jsonb),
      layout = coalesce(p_layout, '{}'::jsonb),
      status_model = coalesce(p_status_model, '{}'::jsonb),
      sla_model = coalesce(p_sla_model, '{}'::jsonb),
      permissions = coalesce(p_permissions, '{}'::jsonb),
      status = CASE WHEN p_mark_for_review THEN 'review' ELSE 'draft' END,
      schema_hash = encode(digest(convert_to(jsonb_build_object('schema', p_schema, 'layout', p_layout, 'statusModel', p_status_model, 'slaModel', p_sla_model, 'permissions', p_permissions)::text, 'UTF8'), 'sha256'), 'hex')
  WHERE id = p_version_id RETURNING * INTO v_version;
  RETURN v_version;
END; $$;

CREATE OR REPLACE FUNCTION public.get_case_type_change_impact(p_version_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_type public.case_types; v_version public.case_type_versions; v_property_keys text[];
  v_open_cases bigint; v_older_cases bigint; v_live_procedures bigint;
BEGIN
  SELECT ctv.* INTO v_version FROM public.case_type_versions ctv WHERE ctv.id = p_version_id;
  SELECT * INTO v_type FROM public.case_types WHERE id = v_version.case_type_id;
  IF v_type.id IS NULL OR NOT public.is_current_user_org_member(v_type.organization_id) THEN
    RAISE EXCEPTION 'Case type version not found or not authorised';
  END IF;
  SELECT array_agg(value->>'key') INTO v_property_keys FROM jsonb_array_elements(coalesce(v_version.schema->'properties', '[]'::jsonb));
  SELECT count(*) INTO v_open_cases FROM public.service_cases WHERE case_type_id = v_type.id AND closed_at IS NULL;
  SELECT count(*) INTO v_older_cases FROM public.service_cases WHERE case_type_id = v_type.id AND case_type_version_id <> v_version.id;
  SELECT count(*) INTO v_live_procedures FROM public.service_area_procedures sap
    JOIN public.star_definitions sd ON sd.id = sap.star_definition_id
    WHERE sap.service_area_id = v_type.service_area_id AND sap.status = 'live'
      AND EXISTS (SELECT 1 FROM unnest(coalesce(v_property_keys, '{}')) k WHERE sd.canvas_data::text ILIKE '%' || k || '%');
  RETURN jsonb_build_object('openCases', v_open_cases, 'casesOnOlderVersions', v_older_cases,
    'liveProceduresReferencingProperties', v_live_procedures,
    'breakingReviewRequired', v_live_procedures > 0 OR v_older_cases > 0);
END; $$;

CREATE OR REPLACE FUNCTION public.publish_case_type_version(p_version_id uuid, p_actor_id text)
RETURNS public.case_type_versions LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_version public.case_type_versions; v_type public.case_types; v_validation jsonb;
BEGIN
  SELECT * INTO v_version FROM public.case_type_versions WHERE id = p_version_id FOR UPDATE;
  SELECT * INTO v_type FROM public.case_types WHERE id = v_version.case_type_id;
  IF v_type.id IS NULL OR NOT public.is_current_user_org_member(v_type.organization_id) THEN
    RAISE EXCEPTION 'Case type version not found or not authorised';
  END IF;
  IF v_version.status NOT IN ('draft','review') THEN RAISE EXCEPTION 'Only a draft or review version can be published'; END IF;
  v_validation := public.validate_case_type_definition(v_version.schema, v_version.status_model, v_version.sla_model);
  IF NOT coalesce((v_validation->>'valid')::boolean, false) THEN
    RAISE EXCEPTION 'Case type validation failed: %', v_validation->'errors';
  END IF;
  UPDATE public.case_type_versions SET status = 'retired' WHERE case_type_id = v_type.id AND status = 'published';
  UPDATE public.case_type_versions
  SET status = 'published', published_at = now(), published_by = p_actor_id,
      schema_hash = coalesce(schema_hash, encode(digest(convert_to(jsonb_build_object('schema', schema, 'layout', layout, 'statusModel', status_model, 'slaModel', sla_model, 'permissions', permissions)::text, 'UTF8'), 'sha256'), 'hex'))
  WHERE id = p_version_id RETURNING * INTO v_version;
  RETURN v_version;
END; $$;

REVOKE ALL ON FUNCTION public.create_case_type_draft(uuid,uuid,text,text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.clone_case_type_draft(uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_case_type_draft(uuid,jsonb,jsonb,jsonb,jsonb,jsonb,boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_case_type_change_impact(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.publish_case_type_version(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_case_type_draft(uuid,uuid,text,text,text,text) TO anon, service_role;
GRANT EXECUTE ON FUNCTION public.clone_case_type_draft(uuid,text) TO anon, service_role;
GRANT EXECUTE ON FUNCTION public.save_case_type_draft(uuid,jsonb,jsonb,jsonb,jsonb,jsonb,boolean) TO anon, service_role;
GRANT EXECUTE ON FUNCTION public.get_case_type_change_impact(uuid) TO anon, service_role;
GRANT EXECUTE ON FUNCTION public.publish_case_type_version(uuid,text) TO anon, service_role;

-- ============================================================
-- PRD 03: Autonomy Cases connector
-- ============================================================
CREATE OR REPLACE FUNCTION public.assign_service_case(
  p_case_id uuid, p_assigned_team_id uuid, p_assigned_user_id text, p_expected_version bigint,
  p_actor_type text, p_actor_id text, p_reason text DEFAULT NULL,
  p_execution_id uuid DEFAULT NULL, p_node_id text DEFAULT NULL
) RETURNS public.service_cases LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_case public.service_cases; v_previous jsonb;
BEGIN
  SELECT * INTO v_case FROM public.service_cases WHERE id = p_case_id FOR UPDATE;
  IF v_case.id IS NULL THEN RAISE EXCEPTION 'Case not found'; END IF;
  IF p_actor_type = 'user' AND NOT public.is_current_user_org_member(v_case.organization_id) THEN
    RAISE EXCEPTION 'Not authorised for organisation';
  END IF;
  IF v_case.record_version <> p_expected_version THEN
    RAISE EXCEPTION 'Case version conflict: expected %, current %', p_expected_version, v_case.record_version;
  END IF;
  v_previous := jsonb_build_object('teamId', v_case.owning_team_id, 'userId', v_case.assigned_user_id);
  UPDATE public.service_cases SET owning_team_id = p_assigned_team_id, assigned_user_id = p_assigned_user_id,
    record_version = record_version + 1, updated_at = now()
  WHERE id = p_case_id RETURNING * INTO v_case;
  INSERT INTO public.case_events(organization_id, case_id, event_type, actor_type, actor_id, source, execution_id, node_id, reason, previous_value, new_value)
  VALUES (v_case.organization_id, v_case.id, 'case.assigned', p_actor_type, p_actor_id, 'AssignCase', p_execution_id, p_node_id, p_reason, v_previous,
    jsonb_build_object('teamId', v_case.owning_team_id, 'userId', v_case.assigned_user_id));
  RETURN v_case;
END; $$;

CREATE OR REPLACE FUNCTION public.attach_service_case_evidence(
  p_case_id uuid, p_evidence_id text, p_evidence_kind text, p_source text,
  p_classification text, p_purpose text, p_actor_type text, p_actor_id text,
  p_execution_id uuid DEFAULT NULL, p_node_id text DEFAULT NULL
) RETURNS public.case_evidence_links LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_case public.service_cases; v_link public.case_evidence_links;
BEGIN
  SELECT * INTO v_case FROM public.service_cases WHERE id = p_case_id;
  IF v_case.id IS NULL THEN RAISE EXCEPTION 'Case not found'; END IF;
  IF p_actor_type = 'user' AND NOT public.is_current_user_org_member(v_case.organization_id) THEN
    RAISE EXCEPTION 'Not authorised for organisation';
  END IF;
  INSERT INTO public.case_evidence_links(case_id, evidence_id, evidence_kind, source, classification, purpose, execution_id, node_id, created_by_actor_type, created_by_actor_id)
  VALUES (p_case_id, p_evidence_id, p_evidence_kind, coalesce(p_source, 'upload'), coalesce(p_classification, 'operational'), p_purpose, p_execution_id, p_node_id, p_actor_type, p_actor_id)
  ON CONFLICT (case_id, evidence_id) DO UPDATE SET purpose = EXCLUDED.purpose, classification = EXCLUDED.classification
  RETURNING * INTO v_link;
  INSERT INTO public.case_events(organization_id, case_id, event_type, actor_type, actor_id, source, execution_id, node_id, new_value)
  VALUES (v_case.organization_id, p_case_id, 'case.evidence.attached', p_actor_type, p_actor_id, 'AttachEvidence', p_execution_id, p_node_id,
    jsonb_build_object('evidenceId', p_evidence_id, 'kind', p_evidence_kind));
  RETURN v_link;
END; $$;

CREATE OR REPLACE FUNCTION public.create_case_human_task(
  p_organization_id uuid, p_case_id uuid, p_execution_id uuid, p_node_execution_id uuid,
  p_node_id text, p_title text, p_description text, p_decision_contract jsonb,
  p_evidence_context jsonb, p_policy_context jsonb, p_assigned_team_id uuid DEFAULT NULL,
  p_assigned_user_id text DEFAULT NULL, p_due_at timestamptz DEFAULT NULL,
  p_escalation_at timestamptz DEFAULT NULL, p_actor_type text DEFAULT 'agent',
  p_actor_id text DEFAULT NULL
) RETURNS public.case_tasks LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_task public.case_tasks;
BEGIN
  IF p_case_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.service_cases WHERE id = p_case_id AND organization_id = p_organization_id) THEN
    RAISE EXCEPTION 'Case is not in the supplied organisation';
  END IF;
  INSERT INTO public.case_tasks(organization_id, case_id, execution_id, node_execution_id, node_id, task_type, title, description, status,
    assigned_team_id, assigned_user_id, decision_contract, evidence_context, policy_context, due_at, escalation_at, created_by_actor_type, created_by_actor_id)
  VALUES (p_organization_id, p_case_id, p_execution_id, p_node_execution_id, p_node_id, 'human_review', p_title, coalesce(p_description, ''),
    CASE WHEN p_assigned_user_id IS NOT NULL OR p_assigned_team_id IS NOT NULL THEN 'assigned' ELSE 'open' END,
    p_assigned_team_id, p_assigned_user_id, coalesce(p_decision_contract, '{"outcomes":[]}'::jsonb),
    coalesce(p_evidence_context, '[]'::jsonb), coalesce(p_policy_context, '[]'::jsonb),
    p_due_at, p_escalation_at, p_actor_type, p_actor_id)
  ON CONFLICT (execution_id, node_id, task_type) WHERE status IN ('open','assigned','in_review')
  DO UPDATE SET case_id = coalesce(EXCLUDED.case_id, public.case_tasks.case_id),
    description = EXCLUDED.description, decision_contract = EXCLUDED.decision_contract,
    evidence_context = EXCLUDED.evidence_context, policy_context = EXCLUDED.policy_context,
    due_at = EXCLUDED.due_at, escalation_at = EXCLUDED.escalation_at, updated_at = now()
  RETURNING * INTO v_task;
  IF p_case_id IS NOT NULL THEN
    INSERT INTO public.case_events(organization_id, case_id, event_type, actor_type, actor_id, source, execution_id, node_id, new_value)
    VALUES (p_organization_id, p_case_id, 'case.task.created', p_actor_type, p_actor_id, 'CreateHumanTask', p_execution_id, p_node_id,
      jsonb_build_object('taskId', v_task.id, 'title', v_task.title));
  END IF;
  RETURN v_task;
END; $$;

CREATE OR REPLACE FUNCTION public.complete_case_human_task(p_task_id uuid, p_outcome_key text, p_rationale text, p_actor_id text)
RETURNS public.case_tasks LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_task public.case_tasks; v_allowed boolean;
BEGIN
  SELECT * INTO v_task FROM public.case_tasks WHERE id = p_task_id FOR UPDATE;
  IF v_task.id IS NULL THEN RAISE EXCEPTION 'Human-review task not found'; END IF;
  IF NOT public.is_current_user_org_member(v_task.organization_id) THEN RAISE EXCEPTION 'Not authorised for organisation'; END IF;
  IF v_task.status NOT IN ('open','assigned','in_review') THEN RAISE EXCEPTION 'Human-review task is not open'; END IF;
  SELECT EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(v_task.decision_contract->'outcomes', '[]'::jsonb)) outcome WHERE outcome->>'key' = p_outcome_key) INTO v_allowed;
  IF NOT v_allowed THEN RAISE EXCEPTION 'Outcome is not permitted by the task contract'; END IF;
  UPDATE public.case_tasks SET status = 'completed', outcome_key = p_outcome_key, rationale = p_rationale,
    completed_by = p_actor_id, completed_at = now(), updated_at = now()
  WHERE id = p_task_id RETURNING * INTO v_task;
  IF v_task.case_id IS NOT NULL THEN
    INSERT INTO public.case_events(organization_id, case_id, event_type, actor_type, actor_id, source, execution_id, node_id, reason, new_value)
    VALUES (v_task.organization_id, v_task.case_id, 'case.task.completed', 'user', p_actor_id, 'CompleteHumanTask', v_task.execution_id, v_task.node_id,
      p_rationale, jsonb_build_object('taskId', v_task.id, 'outcome', p_outcome_key));
  END IF;
  RETURN v_task;
END; $$;

CREATE OR REPLACE FUNCTION public.get_service_case_bundle(p_case_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_case public.service_cases;
BEGIN
  SELECT * INTO v_case FROM public.service_cases WHERE id = p_case_id;
  IF v_case.id IS NULL OR NOT public.is_current_user_org_member(v_case.organization_id) THEN
    RAISE EXCEPTION 'Case not found or not authorised';
  END IF;
  RETURN jsonb_build_object(
    'case', to_jsonb(v_case),
    'caseType', (SELECT to_jsonb(ct) FROM public.case_types ct WHERE ct.id = v_case.case_type_id),
    'caseTypeVersion', (SELECT to_jsonb(ctv) FROM public.case_type_versions ctv WHERE ctv.id = v_case.case_type_version_id),
    'notes', coalesce((SELECT jsonb_agg(to_jsonb(n) ORDER BY n.created_at DESC) FROM public.case_notes n WHERE n.case_id = v_case.id), '[]'::jsonb),
    'events', coalesce((SELECT jsonb_agg(to_jsonb(e) ORDER BY e.created_at DESC) FROM public.case_events e WHERE e.case_id = v_case.id), '[]'::jsonb),
    'tasks', coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.created_at DESC) FROM public.case_tasks t WHERE t.case_id = v_case.id), '[]'::jsonb),
    'deadlines', coalesce((SELECT jsonb_agg(to_jsonb(d) ORDER BY d.due_at) FROM public.case_deadlines d WHERE d.case_id = v_case.id), '[]'::jsonb),
    'evidence', coalesce((SELECT jsonb_agg(to_jsonb(ev) ORDER BY ev.created_at DESC) FROM public.case_evidence_links ev WHERE ev.case_id = v_case.id), '[]'::jsonb),
    'executions', coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC) FROM public.case_execution_links x WHERE x.case_id = v_case.id), '[]'::jsonb),
    'externalReferences', coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC) FROM public.case_external_references r WHERE r.case_id = v_case.id), '[]'::jsonb)
  );
END; $$;

REVOKE ALL ON FUNCTION public.assign_service_case(uuid,uuid,text,bigint,text,text,text,uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.attach_service_case_evidence(uuid,text,text,text,text,text,text,text,uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_case_human_task(uuid,uuid,uuid,uuid,text,text,text,jsonb,jsonb,jsonb,uuid,text,timestamptz,timestamptz,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.complete_case_human_task(uuid,text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_service_case_bundle(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.assign_service_case(uuid,uuid,text,bigint,text,text,text,uuid,text) TO anon, service_role;
GRANT EXECUTE ON FUNCTION public.attach_service_case_evidence(uuid,text,text,text,text,text,text,text,uuid,text) TO anon, service_role;
GRANT EXECUTE ON FUNCTION public.create_case_human_task(uuid,uuid,uuid,uuid,text,text,text,jsonb,jsonb,jsonb,uuid,text,timestamptz,timestamptz,text,text) TO anon, service_role;
GRANT EXECUTE ON FUNCTION public.complete_case_human_task(uuid,text,text,text) TO anon, service_role;
GRANT EXECUTE ON FUNCTION public.get_service_case_bundle(uuid) TO anon, service_role;

-- ============================================================
-- PRD 05: Experience case orchestration
-- ============================================================
CREATE TABLE IF NOT EXISTS public.case_conversation_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES public.service_cases(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.conversation_sessions(id) ON DELETE CASCADE,
  task_id uuid REFERENCES public.conversation_tasks(id) ON DELETE SET NULL,
  relationship text NOT NULL DEFAULT 'originated'
    CHECK (relationship IN ('originated','updated','status_enquiry','evidence_added')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(case_id, session_id, relationship)
);
CREATE INDEX IF NOT EXISTS idx_case_conversation_links_session ON public.case_conversation_links(session_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.case_conversation_links TO anon, authenticated;
GRANT ALL ON public.case_conversation_links TO service_role;

ALTER TABLE public.case_conversation_links ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS case_conversation_links_service_bypass ON public.case_conversation_links;
CREATE POLICY case_conversation_links_service_bypass ON public.case_conversation_links FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY case_conversation_links_anon_select ON public.case_conversation_links FOR SELECT TO anon
  USING (case_id IN (SELECT id FROM public.service_cases WHERE public.is_current_user_org_member(organization_id)));

CREATE OR REPLACE FUNCTION public.link_case_conversation(p_case_id uuid, p_session_id uuid, p_task_id uuid DEFAULT NULL, p_relationship text DEFAULT 'originated')
RETURNS public.case_conversation_links LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_link public.case_conversation_links;
BEGIN
  INSERT INTO public.case_conversation_links(case_id, session_id, task_id, relationship)
  VALUES (p_case_id, p_session_id, p_task_id, p_relationship)
  ON CONFLICT(case_id, session_id, relationship) DO UPDATE SET task_id = coalesce(EXCLUDED.task_id, public.case_conversation_links.task_id)
  RETURNING * INTO v_link;
  RETURN v_link;
END; $$;

CREATE OR REPLACE FUNCTION public.link_case_to_originating_conversation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_task record;
BEGIN
  SELECT id, session_id INTO v_task FROM public.conversation_tasks WHERE star_execution_id = NEW.execution_id ORDER BY created_at LIMIT 1;
  IF v_task.id IS NOT NULL THEN
    INSERT INTO public.case_conversation_links(case_id, session_id, task_id, relationship)
    VALUES (NEW.case_id, v_task.session_id, v_task.id, 'originated')
    ON CONFLICT(case_id, session_id, relationship) DO UPDATE SET task_id = EXCLUDED.task_id;
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS link_case_execution_to_conversation ON public.case_execution_links;
CREATE TRIGGER link_case_execution_to_conversation
  AFTER INSERT OR UPDATE OF execution_id ON public.case_execution_links
  FOR EACH ROW EXECUTE FUNCTION public.link_case_to_originating_conversation();

CREATE OR REPLACE FUNCTION public.case_reference_for_execution(p_execution_id uuid)
RETURNS TABLE(case_id uuid, reference text, title text, status_key text, case_type_id uuid, relationship text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.id, c.reference, c.title, c.status_key, c.case_type_id, l.relationship
  FROM public.case_execution_links l
  JOIN public.service_cases c ON c.id = l.case_id
  WHERE l.execution_id = p_execution_id
  ORDER BY CASE l.relationship WHEN 'created' THEN 0 WHEN 'primary' THEN 1 ELSE 2 END, l.created_at
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.link_case_conversation(uuid,uuid,uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.case_reference_for_execution(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.link_case_conversation(uuid,uuid,uuid,text) TO anon, service_role;
GRANT EXECUTE ON FUNCTION public.case_reference_for_execution(uuid) TO anon, service_role;

-- ============================================================
-- PRD 06: Caseworker human review
-- ============================================================
CREATE OR REPLACE FUNCTION public.ensure_case_review_task_for_execution(p_execution_id uuid)
RETURNS public.case_tasks LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_execution public.star_executions; v_org uuid; v_case_id uuid; v_node_execution_id uuid;
  v_node_output jsonb; v_contract jsonb; v_title text; v_description text; v_task public.case_tasks;
BEGIN
  SELECT * INTO v_execution FROM public.star_executions WHERE id = p_execution_id;
  IF v_execution.id IS NULL OR v_execution.status::text NOT IN ('awaiting_approval','awaiting_async') OR v_execution.awaiting_async_node IS NULL THEN
    RETURN NULL;
  END IF;
  SELECT organization_id INTO v_org FROM public.star_definitions WHERE id = v_execution.star_id;
  IF v_org IS NULL THEN RETURN NULL; END IF;
  SELECT case_id INTO v_case_id FROM public.case_execution_links WHERE execution_id = p_execution_id
    ORDER BY CASE relationship WHEN 'created' THEN 0 WHEN 'primary' THEN 1 ELSE 2 END, created_at LIMIT 1;
  SELECT id, output_snapshot INTO v_node_execution_id, v_node_output FROM public.node_executions
    WHERE execution_id = p_execution_id AND node_id = v_execution.awaiting_async_node LIMIT 1;
  v_node_output := coalesce(v_node_output, v_execution.outputs->v_execution.awaiting_async_node, '{}'::jsonb);
  v_contract := coalesce(v_node_output->'decisionContract', v_node_output->'decision_contract',
    jsonb_build_object('outcomes', jsonb_build_array(
      jsonb_build_object('key','approve','label','Approve and continue','resumeMode','approve'),
      jsonb_build_object('key','reject','label','Reject and return','resumeMode','reject'),
      jsonb_build_object('key','escalate','label','Escalate to specialist','resumeMode','escalate'))));
  v_title := coalesce(v_node_output->>'title', v_node_output->>'label', 'Human review required');
  v_description := coalesce(v_node_output->>'reviewCriteria', v_node_output->>'review_criteria',
    'Review the evidence and select an outcome before this procedure can continue.');
  INSERT INTO public.case_tasks(organization_id, case_id, execution_id, node_execution_id, node_id, task_type, title, description, status, decision_contract,
    evidence_context, policy_context, due_at, escalation_at, created_by_actor_type, created_by_actor_id)
  VALUES (v_org, v_case_id, p_execution_id, v_node_execution_id, v_execution.awaiting_async_node, 'human_review', v_title, v_description, 'open', v_contract,
    coalesce(v_node_output->'evidence', '[]'::jsonb),
    coalesce(v_node_output->'policyProvenance', v_node_output->'policy_context', '[]'::jsonb),
    nullif(v_node_output->>'dueAt','')::timestamptz, nullif(v_node_output->>'escalationAt','')::timestamptz,
    'agent', v_execution.star_id::text)
  ON CONFLICT(execution_id,node_id,task_type) WHERE status IN ('open','assigned','in_review')
  DO UPDATE SET case_id = coalesce(EXCLUDED.case_id, public.case_tasks.case_id),
    node_execution_id = coalesce(EXCLUDED.node_execution_id, public.case_tasks.node_execution_id),
    title = EXCLUDED.title, description = EXCLUDED.description, decision_contract = EXCLUDED.decision_contract,
    evidence_context = EXCLUDED.evidence_context, policy_context = EXCLUDED.policy_context,
    due_at = EXCLUDED.due_at, escalation_at = EXCLUDED.escalation_at, updated_at = now()
  RETURNING * INTO v_task;
  IF v_case_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.case_events WHERE case_id = v_case_id AND event_type = 'case.task.created' AND metadata->>'taskId' = v_task.id::text) THEN
    INSERT INTO public.case_events(organization_id, case_id, event_type, actor_type, actor_id, source, execution_id, node_id, new_value, metadata)
    VALUES (v_org, v_case_id, 'case.task.created', 'agent', v_execution.star_id::text, 'Gatekeeper', p_execution_id, v_execution.awaiting_async_node,
      jsonb_build_object('title',v_task.title,'status',v_task.status), jsonb_build_object('taskId',v_task.id));
  END IF;
  RETURN v_task;
END; $$;

CREATE OR REPLACE FUNCTION public.sync_gatekeeper_review_task()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status::text IN ('awaiting_approval','awaiting_async') AND NEW.awaiting_async_node IS NOT NULL THEN
    PERFORM public.ensure_case_review_task_for_execution(NEW.id);
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS sync_gatekeeper_review_task ON public.star_executions;
CREATE TRIGGER sync_gatekeeper_review_task
  AFTER INSERT OR UPDATE OF status, awaiting_async_node, outputs ON public.star_executions
  FOR EACH ROW EXECUTE FUNCTION public.sync_gatekeeper_review_task();

CREATE OR REPLACE FUNCTION public.attach_review_task_to_linked_case()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.case_tasks SET case_id = NEW.case_id, updated_at = now()
  WHERE execution_id = NEW.execution_id AND case_id IS NULL AND status IN ('open','assigned','in_review');
  PERFORM public.ensure_case_review_task_for_execution(NEW.execution_id);
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS attach_review_task_to_linked_case ON public.case_execution_links;
CREATE TRIGGER attach_review_task_to_linked_case
  AFTER INSERT OR UPDATE OF case_id ON public.case_execution_links
  FOR EACH ROW EXECUTE FUNCTION public.attach_review_task_to_linked_case();

CREATE OR REPLACE FUNCTION public.complete_case_review_and_prepare_resume(
  p_task_id uuid, p_outcome_key text, p_rationale text, p_actor_id text
) RETURNS TABLE(task_id uuid, case_id uuid, execution_id uuid, node_id text, outcome_key text, resume_mode text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_task public.case_tasks; v_outcome jsonb;
BEGIN
  SELECT * INTO v_task FROM public.case_tasks WHERE id = p_task_id FOR UPDATE;
  IF v_task.id IS NULL THEN RAISE EXCEPTION 'Human-review task not found'; END IF;
  IF NOT public.is_current_user_org_member(v_task.organization_id) THEN RAISE EXCEPTION 'Not authorised for organisation'; END IF;
  IF v_task.status NOT IN ('open','assigned','in_review') THEN RAISE EXCEPTION 'Human-review task is not open'; END IF;
  SELECT value INTO v_outcome FROM jsonb_array_elements(coalesce(v_task.decision_contract->'outcomes','[]'::jsonb))
    WHERE value->>'key' = p_outcome_key LIMIT 1;
  IF v_outcome IS NULL THEN RAISE EXCEPTION 'Outcome is not permitted by the task contract'; END IF;
  IF coalesce((v_outcome->>'rationaleRequired')::boolean,false) AND trim(coalesce(p_rationale,'')) = '' THEN
    RAISE EXCEPTION 'A rationale is required for this outcome';
  END IF;
  UPDATE public.case_tasks SET status='completed', outcome_key=p_outcome_key, rationale=p_rationale,
    completed_by=p_actor_id, completed_at=now(), updated_at=now()
  WHERE id=p_task_id RETURNING * INTO v_task;
  IF v_task.case_id IS NOT NULL THEN
    INSERT INTO public.case_events(organization_id,case_id,event_type,actor_type,actor_id,source,execution_id,node_id,reason,new_value,metadata)
    VALUES (v_task.organization_id,v_task.case_id,'case.task.completed','user',p_actor_id,'CaseworkerReview',v_task.execution_id,v_task.node_id,p_rationale,
      jsonb_build_object('outcome',p_outcome_key),jsonb_build_object('taskId',v_task.id));
  END IF;
  RETURN QUERY SELECT v_task.id, v_task.case_id, v_task.execution_id, v_task.node_id, p_outcome_key, coalesce(v_outcome->>'resumeMode',p_outcome_key);
END; $$;

CREATE OR REPLACE FUNCTION public.get_case_workspace_bundle(p_case_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_case public.service_cases;
BEGIN
  SELECT * INTO v_case FROM public.service_cases WHERE id=p_case_id;
  IF v_case.id IS NULL OR NOT public.is_current_user_org_member(v_case.organization_id) THEN
    RAISE EXCEPTION 'Case not found or not authorised';
  END IF;
  RETURN jsonb_build_object(
    'case',to_jsonb(v_case),
    'caseType',(SELECT to_jsonb(ct) FROM public.case_types ct WHERE ct.id=v_case.case_type_id),
    'caseTypeVersion',(SELECT to_jsonb(ctv) FROM public.case_type_versions ctv WHERE ctv.id=v_case.case_type_version_id),
    'notes',coalesce((SELECT jsonb_agg(to_jsonb(n) ORDER BY n.created_at DESC) FROM public.case_notes n WHERE n.case_id=v_case.id),'[]'::jsonb),
    'events',coalesce((SELECT jsonb_agg(to_jsonb(e) ORDER BY e.created_at DESC) FROM public.case_events e WHERE e.case_id=v_case.id),'[]'::jsonb),
    'tasks',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY CASE WHEN t.status IN ('open','assigned','in_review') THEN 0 ELSE 1 END,t.created_at DESC) FROM public.case_tasks t WHERE t.case_id=v_case.id),'[]'::jsonb),
    'deadlines',coalesce((SELECT jsonb_agg(to_jsonb(d) ORDER BY d.due_at) FROM public.case_deadlines d WHERE d.case_id=v_case.id),'[]'::jsonb),
    'evidence',coalesce((SELECT jsonb_agg(to_jsonb(ev) ORDER BY ev.created_at DESC) FROM public.case_evidence_links ev WHERE ev.case_id=v_case.id),'[]'::jsonb),
    'executions',coalesce((SELECT jsonb_agg(jsonb_build_object('link',to_jsonb(l),'execution',to_jsonb(se),'starName',sd.name) ORDER BY l.created_at DESC)
      FROM public.case_execution_links l JOIN public.star_executions se ON se.id=l.execution_id
      LEFT JOIN public.star_definitions sd ON sd.id=se.star_id WHERE l.case_id=v_case.id),'[]'::jsonb),
    'conversations',coalesce((SELECT jsonb_agg(to_jsonb(cl) ORDER BY cl.created_at DESC) FROM public.case_conversation_links cl WHERE cl.case_id=v_case.id),'[]'::jsonb)
  );
END; $$;

REVOKE ALL ON FUNCTION public.ensure_case_review_task_for_execution(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.complete_case_review_and_prepare_resume(uuid,text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_case_workspace_bundle(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ensure_case_review_task_for_execution(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.complete_case_review_and_prepare_resume(uuid,text,text,text) TO anon,service_role;
GRANT EXECUTE ON FUNCTION public.get_case_workspace_bundle(uuid) TO anon,service_role;