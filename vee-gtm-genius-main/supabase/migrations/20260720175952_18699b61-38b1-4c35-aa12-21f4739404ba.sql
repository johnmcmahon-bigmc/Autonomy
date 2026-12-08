-- Vee Autonomy: Service Area Procedures table + create RPC. Safe to re-run.

CREATE TABLE IF NOT EXISTS public.service_area_procedures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_area_id UUID NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  star_definition_id UUID NOT NULL REFERENCES public.star_definitions(id) ON DELETE CASCADE,
  procedure_key TEXT NOT NULL,
  intent TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','staged','live')),
  owner_role TEXT DEFAULT '',
  sla_hours INTEGER,
  policy_bindings JSONB DEFAULT '[]'::jsonb,
  signals JSONB DEFAULT '[]'::jsonb,
  evidence_kinds TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(service_area_id, procedure_key),
  UNIQUE(star_definition_id)
);

CREATE INDEX IF NOT EXISTS idx_sap_area ON public.service_area_procedures(service_area_id);
CREATE INDEX IF NOT EXISTS idx_sap_star ON public.service_area_procedures(star_definition_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_area_procedures TO authenticated;
GRANT ALL ON public.service_area_procedures TO service_role;
GRANT SELECT ON public.service_area_procedures TO anon;

DROP TRIGGER IF EXISTS set_sap_updated_at ON public.service_area_procedures;
CREATE TRIGGER set_sap_updated_at BEFORE UPDATE ON public.service_area_procedures
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.service_area_procedures ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sap_service_bypass ON public.service_area_procedures;
CREATE POLICY sap_service_bypass ON public.service_area_procedures FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS sap_anon_all ON public.service_area_procedures;
CREATE POLICY sap_anon_all ON public.service_area_procedures FOR ALL TO anon
  USING (service_area_id IN (
    SELECT sa.id FROM public.service_areas sa
    WHERE sa.organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id())))
  WITH CHECK (service_area_id IN (
    SELECT sa.id FROM public.service_areas sa
    WHERE sa.organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id())));

CREATE OR REPLACE FUNCTION public.create_service_area_procedure(
  p_service_area_id uuid, p_organization_id uuid, p_name text,
  p_intent text DEFAULT '', p_user_id text DEFAULT NULL)
RETURNS public.service_area_procedures LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_star_id uuid; v_row public.service_area_procedures;
  v_key text := 'proc-' || substr(md5(random()::text || clock_timestamp()::text), 1, 10);
BEGIN
  IF v_user_id IS NULL OR v_user_id = '' THEN RAISE EXCEPTION 'No user context' USING ERRCODE='42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.service_areas sa
      JOIN public.teams t ON t.organization_id = sa.organization_id
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE sa.id = p_service_area_id AND sa.organization_id = p_organization_id AND tm.user_id = v_user_id) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation' USING ERRCODE='42501';
  END IF;
  INSERT INTO public.star_definitions (organization_id, name, description, direction, trigger_type,
    trigger_config, context_scope, action_chain, autonomy_level, delivery_channels, enabled, canvas_data, created_by)
  VALUES (p_organization_id, p_name, '', 'cross_functional', 'event', '{}'::jsonb, '[]'::jsonb, '[]'::jsonb,
    'approve', '{}', false, '{"nodes": [], "edges": []}'::jsonb, v_user_id)
  RETURNING id INTO v_star_id;
  INSERT INTO public.service_area_procedures (service_area_id, star_definition_id, procedure_key, intent, status)
  VALUES (p_service_area_id, v_star_id, v_key, COALESCE(p_intent, ''), 'draft')
  RETURNING * INTO v_row;
  RETURN v_row;
END; $$;

GRANT EXECUTE ON FUNCTION public.create_service_area_procedure(uuid,uuid,text,text,text) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';