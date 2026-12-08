-- Autonomy generic case-management core.
-- A case is a durable public-service work record; a STAR execution is one
-- procedure run. They are linked explicitly and can be many-to-many.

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
CREATE INDEX IF NOT EXISTS idx_service_cases_area_type_status
  ON public.service_cases(service_area_id, case_type_id, status_key);
CREATE INDEX IF NOT EXISTS idx_service_cases_assignment
  ON public.service_cases(organization_id, owning_team_id, assigned_user_id);
CREATE INDEX IF NOT EXISTS idx_service_cases_next_action
  ON public.service_cases(organization_id, next_action_at) WHERE closed_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_service_cases_properties_gin
  ON public.service_cases USING gin(properties);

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
CREATE INDEX IF NOT EXISTS idx_case_events_case_created
  ON public.case_events(case_id, created_at DESC);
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
CREATE TABLE IF NOT EXISTS public.case_execution_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES public.service_cases(id) ON DELETE CASCADE,
  execution_id uuid NOT NULL REFERENCES public.star_executions(id) ON DELETE CASCADE,
  relationship text NOT NULL DEFAULT 'related'
    CHECK (relationship IN ('created','primary','related','follow_up','replay')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(case_id, execution_id)
);
CREATE INDEX IF NOT EXISTS idx_case_execution_links_execution
  ON public.case_execution_links(execution_id);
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
CREATE INDEX IF NOT EXISTS idx_case_tasks_work_queue
  ON public.case_tasks(organization_id, status, assigned_team_id, assigned_user_id, due_at);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_open_task_per_execution_node
  ON public.case_tasks(execution_id, node_id, task_type)
  WHERE status IN ('open','assigned','in_review');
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
CREATE TABLE IF NOT EXISTS public.case_command_idempotency (
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  command_name text NOT NULL,
  idempotency_key text NOT NULL,
  result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(organization_id, command_name, idempotency_key)
);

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
