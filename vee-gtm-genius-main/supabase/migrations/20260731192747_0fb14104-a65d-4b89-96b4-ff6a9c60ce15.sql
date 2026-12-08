-- Canonical Autonomy Service model
CREATE TABLE IF NOT EXISTS public.autonomy_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id uuid NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  slug text NOT NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  outcome text NOT NULL DEFAULT '',
  audience text NOT NULL DEFAULT '',
  owner_role text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'review', 'live', 'retired')),
  channels text[] NOT NULL DEFAULT '{}',
  setup_state jsonb NOT NULL DEFAULT '{}'::jsonb,
  readiness jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by text,
  updated_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (service_area_id, slug)
);

CREATE INDEX IF NOT EXISTS autonomy_services_area_idx
  ON public.autonomy_services(service_area_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS autonomy_services_org_idx
  ON public.autonomy_services(organization_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.autonomy_service_procedures (
  service_id uuid NOT NULL REFERENCES public.autonomy_services(id) ON DELETE CASCADE,
  procedure_id uuid NOT NULL REFERENCES public.service_area_procedures(id) ON DELETE CASCADE,
  purpose text NOT NULL DEFAULT '',
  is_primary boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (service_id, procedure_id),
  UNIQUE (procedure_id)
);

CREATE INDEX IF NOT EXISTS autonomy_service_procedures_service_idx
  ON public.autonomy_service_procedures(service_id, display_order, created_at);

CREATE TABLE IF NOT EXISTS public.autonomy_service_source_links (
  service_id uuid NOT NULL REFERENCES public.autonomy_services(id) ON DELETE CASCADE,
  knowledge_document_id uuid NOT NULL REFERENCES public.knowledge_documents(id) ON DELETE CASCADE,
  applicability text NOT NULL DEFAULT 'governing' CHECK (applicability IN ('governing', 'supporting', 'reference')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (service_id, knowledge_document_id)
);

CREATE TABLE IF NOT EXISTS public.autonomy_service_systems (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id uuid NOT NULL REFERENCES public.autonomy_services(id) ON DELETE CASCADE,
  connector_id text NOT NULL,
  role_description text NOT NULL DEFAULT '',
  datasets jsonb NOT NULL DEFAULT '[]'::jsonb,
  required_capabilities jsonb NOT NULL DEFAULT '[]'::jsonb,
  resident_runtime_enabled boolean NOT NULL DEFAULT false,
  procedure_runtime_enabled boolean NOT NULL DEFAULT true,
  staff_runtime_enabled boolean NOT NULL DEFAULT true,
  mapping_status text NOT NULL DEFAULT 'unreviewed' CHECK (mapping_status IN ('unreviewed', 'partial', 'ready', 'blocked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (service_id, connector_id)
);

CREATE TABLE IF NOT EXISTS public.autonomy_service_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id uuid NOT NULL REFERENCES public.autonomy_services(id) ON DELETE CASCADE,
  decision_key text NOT NULL,
  label text NOT NULL,
  question text NOT NULL,
  rationale text NOT NULL DEFAULT '',
  recommendation jsonb NOT NULL DEFAULT '{}'::jsonb,
  resolution jsonb,
  decision_class text NOT NULL DEFAULT 'operational',
  confidence numeric(5,4),
  status text NOT NULL DEFAULT 'unresolved' CHECK (status IN ('unresolved', 'confirmed', 'needs_governance', 'superseded')),
  source_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
  owner_role text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (service_id, decision_key)
);

CREATE TABLE IF NOT EXISTS public.autonomy_service_generation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id uuid NOT NULL REFERENCES public.autonomy_services(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'completed', 'failed')),
  input_manifest jsonb NOT NULL DEFAULT '{}'::jsonb,
  service_plan jsonb NOT NULL DEFAULT '{}'::jsonb,
  proposed_changes jsonb NOT NULL DEFAULT '[]'::jsonb,
  warnings jsonb NOT NULL DEFAULT '[]'::jsonb,
  model_provider text,
  model_name text,
  prompt_version text,
  error_message text,
  requested_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

ALTER TABLE public.autonomy_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.autonomy_service_procedures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.autonomy_service_source_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.autonomy_service_systems ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.autonomy_service_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.autonomy_service_generation_runs ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.autonomy_services TO service_role;
GRANT ALL ON public.autonomy_service_procedures TO service_role;
GRANT ALL ON public.autonomy_service_source_links TO service_role;
GRANT ALL ON public.autonomy_service_systems TO service_role;
GRANT ALL ON public.autonomy_service_decisions TO service_role;
GRANT ALL ON public.autonomy_service_generation_runs TO service_role;

-- The browser uses SECURITY DEFINER RPCs because Clerk identity is carried as
-- text and a session GUC cannot be relied upon across pooled PostgREST calls.
REVOKE ALL ON public.autonomy_services FROM anon, authenticated;
REVOKE ALL ON public.autonomy_service_procedures FROM anon, authenticated;
REVOKE ALL ON public.autonomy_service_source_links FROM anon, authenticated;
REVOKE ALL ON public.autonomy_service_systems FROM anon, authenticated;
REVOKE ALL ON public.autonomy_service_decisions FROM anon, authenticated;
REVOKE ALL ON public.autonomy_service_generation_runs FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_autonomy_service_member(
  p_organization_id uuid,
  p_user_id text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE t.organization_id = p_organization_id
      AND tm.user_id = p_user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.list_autonomy_services(
  p_service_area_id uuid,
  p_user_id text
)
RETURNS TABLE (
  id uuid,
  organization_id uuid,
  service_area_id uuid,
  slug text,
  name text,
  description text,
  outcome text,
  audience text,
  owner_role text,
  status text,
  channels text[],
  setup_state jsonb,
  readiness jsonb,
  created_by text,
  updated_by text,
  created_at timestamptz,
  updated_at timestamptz,
  procedures jsonb,
  source_count bigint,
  system_count bigint,
  unresolved_decision_count bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    s.id,
    s.organization_id,
    s.service_area_id,
    s.slug,
    s.name,
    s.description,
    s.outcome,
    s.audience,
    s.owner_role,
    s.status,
    s.channels,
    s.setup_state,
    s.readiness,
    s.created_by,
    s.updated_by,
    s.created_at,
    s.updated_at,
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', sap.procedure_id,
        'purpose', sap.purpose,
        'is_primary', sap.is_primary,
        'display_order', sap.display_order,
        'name', sd.name,
        'description', sd.description,
        'status', p.status,
        'canvas_node_count', COALESCE(jsonb_array_length(sd.canvas_data -> 'nodes'), 0)
      ) ORDER BY sap.display_order, sap.created_at)
      FROM public.autonomy_service_procedures sap
      JOIN public.service_area_procedures p ON p.id = sap.procedure_id
      LEFT JOIN public.star_definitions sd ON sd.id = p.star_definition_id
      WHERE sap.service_id = s.id
    ), '[]'::jsonb) AS procedures,
    (SELECT count(*) FROM public.autonomy_service_source_links sl WHERE sl.service_id = s.id) AS source_count,
    (SELECT count(*) FROM public.autonomy_service_systems ss WHERE ss.service_id = s.id) AS system_count,
    (SELECT count(*) FROM public.autonomy_service_decisions d WHERE d.service_id = s.id AND d.status = 'unresolved') AS unresolved_decision_count
  FROM public.autonomy_services s
  WHERE s.service_area_id = p_service_area_id
    AND public.is_autonomy_service_member(s.organization_id, p_user_id)
  ORDER BY s.updated_at DESC, s.name;
$$;

CREATE OR REPLACE FUNCTION public.create_autonomy_service(
  p_service_area_id uuid,
  p_name text,
  p_outcome text DEFAULT '',
  p_description text DEFAULT '',
  p_audience text DEFAULT '',
  p_owner_role text DEFAULT '',
  p_channels text[] DEFAULT '{}',
  p_user_id text DEFAULT NULL
)
RETURNS public.autonomy_services
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_area public.service_areas;
  v_slug text;
  v_row public.autonomy_services;
BEGIN
  IF v_user_id IS NULL OR v_user_id = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_area FROM public.service_areas WHERE id = p_service_area_id;
  IF NOT FOUND OR NOT public.is_autonomy_service_member(v_area.organization_id, v_user_id) THEN
    RAISE EXCEPTION 'User is not permitted to create services in this service area' USING ERRCODE = '42501';
  END IF;

  v_slug := trim(both '-' from regexp_replace(lower(trim(p_name)), '[^a-z0-9]+', '-', 'g'));
  IF v_slug = '' THEN v_slug := 'service'; END IF;

  INSERT INTO public.autonomy_services (
    organization_id, service_area_id, slug, name, description, outcome,
    audience, owner_role, channels, created_by, updated_by
  ) VALUES (
    v_area.organization_id, p_service_area_id, v_slug, trim(p_name),
    COALESCE(p_description, ''), COALESCE(p_outcome, ''),
    COALESCE(p_audience, ''), COALESCE(p_owner_role, ''),
    COALESCE(p_channels, '{}'), v_user_id, v_user_id
  ) RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_autonomy_service(
  p_service_id uuid,
  p_patch jsonb,
  p_user_id text DEFAULT NULL
)
RETURNS public.autonomy_services
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_existing public.autonomy_services;
  v_row public.autonomy_services;
BEGIN
  SELECT * INTO v_existing FROM public.autonomy_services WHERE id = p_service_id;
  IF NOT FOUND OR NOT public.is_autonomy_service_member(v_existing.organization_id, v_user_id) THEN
    RAISE EXCEPTION 'User is not permitted to update this service' USING ERRCODE = '42501';
  END IF;

  UPDATE public.autonomy_services
  SET
    name = COALESCE(NULLIF(p_patch ->> 'name', ''), name),
    description = CASE WHEN p_patch ? 'description' THEN COALESCE(p_patch ->> 'description', '') ELSE description END,
    outcome = CASE WHEN p_patch ? 'outcome' THEN COALESCE(p_patch ->> 'outcome', '') ELSE outcome END,
    audience = CASE WHEN p_patch ? 'audience' THEN COALESCE(p_patch ->> 'audience', '') ELSE audience END,
    owner_role = CASE WHEN p_patch ? 'owner_role' THEN COALESCE(p_patch ->> 'owner_role', '') ELSE owner_role END,
    status = CASE WHEN p_patch ? 'status' THEN p_patch ->> 'status' ELSE status END,
    channels = CASE WHEN p_patch ? 'channels' THEN ARRAY(SELECT jsonb_array_elements_text(p_patch -> 'channels')) ELSE channels END,
    setup_state = CASE WHEN p_patch ? 'setup_state' THEN COALESCE(p_patch -> 'setup_state', '{}'::jsonb) ELSE setup_state END,
    readiness = CASE WHEN p_patch ? 'readiness' THEN COALESCE(p_patch -> 'readiness', '{}'::jsonb) ELSE readiness END,
    updated_by = v_user_id,
    updated_at = now()
  WHERE id = p_service_id
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.attach_procedure_to_autonomy_service(
  p_service_id uuid,
  p_procedure_id uuid,
  p_purpose text DEFAULT '',
  p_is_primary boolean DEFAULT false,
  p_user_id text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_service public.autonomy_services;
  v_procedure public.service_area_procedures;
BEGIN
  SELECT * INTO v_service FROM public.autonomy_services WHERE id = p_service_id;
  SELECT * INTO v_procedure FROM public.service_area_procedures WHERE id = p_procedure_id;

  IF NOT FOUND OR v_service.id IS NULL OR v_procedure.id IS NULL
     OR v_service.service_area_id <> v_procedure.service_area_id
     OR NOT public.is_autonomy_service_member(v_service.organization_id, v_user_id) THEN
    RAISE EXCEPTION 'Procedure cannot be attached to this service' USING ERRCODE = '42501';
  END IF;

  IF p_is_primary THEN
    UPDATE public.autonomy_service_procedures SET is_primary = false WHERE service_id = p_service_id;
  END IF;

  INSERT INTO public.autonomy_service_procedures(service_id, procedure_id, purpose, is_primary, display_order)
  VALUES (
    p_service_id,
    p_procedure_id,
    COALESCE(p_purpose, ''),
    p_is_primary,
    COALESCE((SELECT max(display_order) + 1 FROM public.autonomy_service_procedures WHERE service_id = p_service_id), 0)
  )
  ON CONFLICT (procedure_id) DO UPDATE
  SET service_id = EXCLUDED.service_id,
      purpose = EXCLUDED.purpose,
      is_primary = EXCLUDED.is_primary;
END;
$$;

GRANT EXECUTE ON FUNCTION public.list_autonomy_services(uuid, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_autonomy_service(uuid, text, text, text, text, text, text[], text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_autonomy_service(uuid, jsonb, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.attach_procedure_to_autonomy_service(uuid, uuid, text, boolean, text) TO anon, authenticated, service_role;

-- Preserve existing procedure investment by giving each current procedure a
-- containing Service.
INSERT INTO public.autonomy_services (
  organization_id, service_area_id, slug, name, description, outcome,
  status, created_by, updated_by
)
SELECT
  sa.organization_id,
  sap.service_area_id,
  trim(both '-' from regexp_replace(lower(COALESCE(sd.name, sap.procedure_key)), '[^a-z0-9]+', '-', 'g'))
    || '-' || left(sap.id::text, 8),
  COALESCE(sd.name, initcap(replace(sap.procedure_key, '_', ' '))),
  COALESCE(sd.description, ''),
  COALESCE(sap.intent, ''),
  CASE WHEN sap.status = 'live' THEN 'live' ELSE 'draft' END,
  'migration',
  'migration'
FROM public.service_area_procedures sap
JOIN public.service_areas sa ON sa.id = sap.service_area_id
LEFT JOIN public.star_definitions sd ON sd.id = sap.star_definition_id
WHERE NOT EXISTS (
  SELECT 1 FROM public.autonomy_service_procedures asp WHERE asp.procedure_id = sap.id
)
ON CONFLICT DO NOTHING;

INSERT INTO public.autonomy_service_procedures(service_id, procedure_id, purpose, is_primary, display_order)
SELECT s.id, sap.id, COALESCE(sap.intent, ''), true, 0
FROM public.service_area_procedures sap
JOIN public.autonomy_services s
  ON s.service_area_id = sap.service_area_id
 AND s.slug = trim(both '-' from regexp_replace(lower(COALESCE((SELECT name FROM public.star_definitions WHERE id = sap.star_definition_id), sap.procedure_key)), '[^a-z0-9]+', '-', 'g'))
    || '-' || left(sap.id::text, 8)
ON CONFLICT (procedure_id) DO NOTHING;

NOTIFY pgrst, 'reload schema';