CREATE TABLE IF NOT EXISTS public.service_areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  slug TEXT NOT NULL, name TEXT NOT NULL, description TEXT DEFAULT '',
  organisation_label TEXT, domain TEXT NOT NULL, domain_pack TEXT DEFAULT '',
  tenant_overlay TEXT DEFAULT '', accent TEXT DEFAULT '#0F766E',
  channels TEXT[] DEFAULT '{}', connected_systems TEXT[] DEFAULT '{}',
  guidance JSONB DEFAULT '{}'::jsonb, escalation_routes TEXT[] DEFAULT '{}',
  deployment_posture TEXT DEFAULT '', outcome_metrics TEXT[] DEFAULT '{}',
  ready BOOLEAN NOT NULL DEFAULT false, created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(organization_id, slug)
);
CREATE INDEX IF NOT EXISTS idx_service_areas_org ON public.service_areas(organization_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_areas TO anon, authenticated;
GRANT ALL ON public.service_areas TO service_role;

DROP TRIGGER IF EXISTS set_service_areas_updated_at ON public.service_areas;
CREATE TRIGGER set_service_areas_updated_at BEFORE UPDATE ON public.service_areas
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.service_areas ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS service_areas_service_bypass ON public.service_areas;
CREATE POLICY service_areas_service_bypass ON public.service_areas FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS service_areas_anon_select ON public.service_areas;
CREATE POLICY service_areas_anon_select ON public.service_areas FOR SELECT TO anon USING (
  organization_id IN (SELECT t.organization_id FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id WHERE tm.user_id = public.get_current_clerk_user_id()));
DROP POLICY IF EXISTS service_areas_anon_update ON public.service_areas;
CREATE POLICY service_areas_anon_update ON public.service_areas FOR UPDATE TO anon USING (
  organization_id IN (SELECT t.organization_id FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id WHERE tm.user_id = public.get_current_clerk_user_id()));
DROP POLICY IF EXISTS service_areas_anon_delete ON public.service_areas;
CREATE POLICY service_areas_anon_delete ON public.service_areas FOR DELETE TO anon USING (
  organization_id IN (SELECT t.organization_id FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id WHERE tm.user_id = public.get_current_clerk_user_id()));

CREATE OR REPLACE FUNCTION public.create_service_area(
  p_organization_id uuid, p_slug text, p_name text, p_domain text,
  p_description text DEFAULT '', p_organisation_label text DEFAULT NULL,
  p_channels text[] DEFAULT '{}', p_user_id text DEFAULT NULL)
RETURNS public.service_areas LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_row public.service_areas;
BEGIN
  IF v_user_id IS NULL OR v_user_id = '' THEN RAISE EXCEPTION 'No user context' USING ERRCODE='42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.teams t JOIN public.team_members tm ON tm.team_id = t.id
      WHERE t.organization_id = p_organization_id AND tm.user_id = v_user_id) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation' USING ERRCODE='42501';
  END IF;
  INSERT INTO public.service_areas (organization_id, slug, name, domain, description,
    organisation_label, channels, ready, created_by)
  VALUES (p_organization_id, p_slug, p_name, p_domain, COALESCE(p_description,''),
    p_organisation_label, COALESCE(p_channels,'{}'), true, v_user_id)
  RETURNING * INTO v_row;
  RETURN v_row;
END; $$;
GRANT EXECUTE ON FUNCTION public.create_service_area(uuid,text,text,text,text,text,text[],text) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';