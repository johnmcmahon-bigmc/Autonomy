-- Re-apply the knowledge_change_impacts + ensure_service_area_policy_pack migration
-- (file 20260722140000 was not committed to the live database).

CREATE TABLE IF NOT EXISTS public.knowledge_change_impacts (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id           UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id           UUID REFERENCES public.service_areas(id) ON DELETE CASCADE,
  knowledge_document_id     UUID REFERENCES public.knowledge_documents(id) ON DELETE CASCADE,
  service_decision_model_id UUID REFERENCES public.service_decision_models(id) ON DELETE SET NULL,
  service_area_procedure_id UUID REFERENCES public.service_area_procedures(id) ON DELETE SET NULL,
  procedure_key             TEXT,
  procedure_name            TEXT,
  impact_type               TEXT NOT NULL DEFAULT 'other' CHECK (impact_type IN (
    'new_question','removed_question','changed_deadline','changed_decision',
    'new_evidence','new_exception','human_review','communication','other'
  )),
  severity                  TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('low','medium','high','critical')),
  summary                   TEXT NOT NULL,
  before_text               TEXT,
  after_text                TEXT,
  source_ref                TEXT,
  review_status             TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending','approved','rejected')),
  reviewed_by               TEXT,
  reviewed_at               TIMESTAMPTZ,
  created_by                TEXT,
  created_at                TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.knowledge_change_impacts TO authenticated;
GRANT SELECT ON public.knowledge_change_impacts TO anon;
GRANT ALL ON public.knowledge_change_impacts TO service_role;

CREATE INDEX IF NOT EXISTS idx_change_impacts_org ON public.knowledge_change_impacts(organization_id);
CREATE INDEX IF NOT EXISTS idx_change_impacts_service ON public.knowledge_change_impacts(service_area_id);
CREATE INDEX IF NOT EXISTS idx_change_impacts_doc ON public.knowledge_change_impacts(knowledge_document_id);

ALTER TABLE public.knowledge_change_impacts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS change_impacts_service_bypass ON public.knowledge_change_impacts;
CREATE POLICY change_impacts_service_bypass ON public.knowledge_change_impacts FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS change_impacts_anon_select ON public.knowledge_change_impacts;
CREATE POLICY change_impacts_anon_select ON public.knowledge_change_impacts FOR SELECT TO anon USING (
  organization_id IN (
    SELECT t.organization_id FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  )
);

DROP TRIGGER IF EXISTS set_change_impacts_updated_at ON public.knowledge_change_impacts;
CREATE TRIGGER set_change_impacts_updated_at BEFORE UPDATE ON public.knowledge_change_impacts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.ensure_service_area_policy_pack(
  p_organization_id uuid,
  p_service_area_id uuid,
  p_user_id         text DEFAULT NULL
)
RETURNS public.policy_packs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_pack    public.policy_packs;
  v_doc     RECORD;
BEGIN
  IF v_user_id IS NULL OR v_user_id = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.service_areas sa
    JOIN public.teams t ON t.organization_id = sa.organization_id
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE sa.id = p_service_area_id AND sa.organization_id = p_organization_id AND tm.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_pack FROM public.policy_packs
    WHERE organization_id = p_organization_id AND service_area_id = p_service_area_id AND pack_key = 'default'
    ORDER BY version DESC LIMIT 1;

  IF v_pack.id IS NULL THEN
    INSERT INTO public.policy_packs (organization_id, service_area_id, pack_key, name, description, status, created_by)
    VALUES (p_organization_id, p_service_area_id, 'default', 'Default policy pack',
            'Auto-assembled from the indexed sources for this service area.', 'draft', v_user_id)
    RETURNING * INTO v_pack;
  END IF;

  FOR v_doc IN
    SELECT id, binding_status, authority_level FROM public.knowledge_documents
    WHERE organization_id = p_organization_id AND service_area_id = p_service_area_id
      AND indexing_status = 'indexed'
  LOOP
    INSERT INTO public.policy_pack_documents (policy_pack_id, knowledge_document_id, precedence, purpose)
    VALUES (
      v_pack.id, v_doc.id, GREATEST(1, 100 - COALESCE(v_doc.authority_level, 50)),
      CASE WHEN v_doc.binding_status = 'binding' THEN 'authority' ELSE 'evidence' END
    )
    ON CONFLICT (policy_pack_id, knowledge_document_id) DO NOTHING;
  END LOOP;

  RETURN v_pack;
END;
$$;
GRANT EXECUTE ON FUNCTION public.ensure_service_area_policy_pack(uuid, uuid, text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.set_change_impact_review(
  p_impact_id uuid,
  p_status    text,
  p_user_id   text DEFAULT NULL
)
RETURNS public.knowledge_change_impacts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_row     public.knowledge_change_impacts;
BEGIN
  IF v_user_id IS NULL OR v_user_id = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;
  IF p_status NOT IN ('pending','approved','rejected') THEN
    RAISE EXCEPTION 'Invalid review status' USING ERRCODE = '22023';
  END IF;

  UPDATE public.knowledge_change_impacts ci
  SET review_status = p_status,
      reviewed_by = v_user_id,
      reviewed_at = now()
  WHERE ci.id = p_impact_id
    AND ci.organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = v_user_id
    )
  RETURNING * INTO v_row;

  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'Impact not found or not permitted' USING ERRCODE = '42501';
  END IF;
  RETURN v_row;
END;
$$;
GRANT EXECUTE ON FUNCTION public.set_change_impact_review(uuid, text, text) TO anon, authenticated, service_role;