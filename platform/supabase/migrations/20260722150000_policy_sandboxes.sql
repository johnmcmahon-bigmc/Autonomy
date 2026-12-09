-- ============================================================================
-- Demonstration sandbox (Add Source PRD Phase 5)
-- ============================================================================
-- An isolated policy environment: duplicate a published source's text, edit it,
-- and simulate how the resident experience would change — WITHOUT touching any
-- production source, policy pack or decision model. This proves the experience
-- is governed by policy, not hardcoded UI. The simulation result lives on the
-- sandbox row only; it never writes internal_knowledge_chunks or a live model.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.policy_sandboxes (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id           UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id           UUID REFERENCES public.service_areas(id) ON DELETE CASCADE,
  name                      TEXT NOT NULL,
  base_knowledge_document_id UUID REFERENCES public.knowledge_documents(id) ON DELETE SET NULL,
  base_title                TEXT,
  original_text             TEXT NOT NULL DEFAULT '',
  sandbox_text              TEXT NOT NULL DEFAULT '',
  last_simulation           JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by                TEXT,
  created_at                TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_policy_sandboxes_service ON public.policy_sandboxes(service_area_id);

ALTER TABLE public.policy_sandboxes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS policy_sandboxes_service_bypass ON public.policy_sandboxes;
CREATE POLICY policy_sandboxes_service_bypass ON public.policy_sandboxes FOR ALL TO service_role USING (true) WITH CHECK (true);

-- A sandbox is low-stakes and never touches production, so staff may read,
-- edit (save sandbox text) and reset (delete) their org's sandboxes directly.
-- Creation goes through the RPC below so the base text is snapshotted server-side.
DROP POLICY IF EXISTS policy_sandboxes_anon_select ON public.policy_sandboxes;
CREATE POLICY policy_sandboxes_anon_select ON public.policy_sandboxes FOR SELECT TO anon USING (
  organization_id IN (
    SELECT t.organization_id FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  )
);
DROP POLICY IF EXISTS policy_sandboxes_anon_update ON public.policy_sandboxes;
CREATE POLICY policy_sandboxes_anon_update ON public.policy_sandboxes FOR UPDATE TO anon
  USING (organization_id IN (
    SELECT t.organization_id FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()))
  WITH CHECK (organization_id IN (
    SELECT t.organization_id FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()));
DROP POLICY IF EXISTS policy_sandboxes_anon_delete ON public.policy_sandboxes;
CREATE POLICY policy_sandboxes_anon_delete ON public.policy_sandboxes FOR DELETE TO anon USING (
  organization_id IN (
    SELECT t.organization_id FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  )
);

DROP TRIGGER IF EXISTS set_policy_sandboxes_updated_at ON public.policy_sandboxes;
CREATE TRIGGER set_policy_sandboxes_updated_at BEFORE UPDATE ON public.policy_sandboxes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Create a sandbox, snapshotting the base source's indexed text server-side.
CREATE OR REPLACE FUNCTION public.create_policy_sandbox(
  p_organization_id          uuid,
  p_service_area_id          uuid,
  p_base_knowledge_document_id uuid,
  p_name                     text DEFAULT NULL,
  p_user_id                  text DEFAULT NULL
)
RETURNS public.policy_sandboxes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_title   text;
  v_text    text;
  v_row     public.policy_sandboxes;
BEGIN
  IF v_user_id IS NULL OR v_user_id = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE t.organization_id = p_organization_id AND tm.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation' USING ERRCODE = '42501';
  END IF;

  SELECT title INTO v_title FROM public.knowledge_documents WHERE id = p_base_knowledge_document_id;

  SELECT string_agg(content, E'\n\n') INTO v_text
  FROM (
    SELECT content FROM public.internal_knowledge_chunks
    WHERE knowledge_document_id = p_base_knowledge_document_id
    ORDER BY chunk_index LIMIT 40
  ) t;

  INSERT INTO public.policy_sandboxes (
    organization_id, service_area_id, name, base_knowledge_document_id,
    base_title, original_text, sandbox_text, created_by
  ) VALUES (
    p_organization_id, p_service_area_id, COALESCE(NULLIF(p_name, ''), 'Sandbox: ' || COALESCE(v_title, 'policy')),
    p_base_knowledge_document_id, v_title, COALESCE(v_text, ''), COALESCE(v_text, ''), v_user_id
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;
GRANT EXECUTE ON FUNCTION public.create_policy_sandbox(uuid, uuid, uuid, text, text) TO anon, authenticated, service_role;

COMMENT ON TABLE public.policy_sandboxes IS 'Isolated policy demo environment — edit a source copy and simulate resident-experience change without touching production.';
