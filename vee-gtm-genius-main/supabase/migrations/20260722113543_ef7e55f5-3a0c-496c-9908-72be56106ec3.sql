
-- Delete a procedure (and its underlying star_definitions canvas) in one call.
CREATE OR REPLACE FUNCTION public.delete_service_area_procedure(
  p_procedure_id uuid,
  p_user_id      text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_star_id uuid;
  v_org_id  uuid;
BEGIN
  IF v_user_id IS NULL OR v_user_id = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;

  SELECT sap.star_definition_id, sa.organization_id
    INTO v_star_id, v_org_id
  FROM public.service_area_procedures sap
  JOIN public.service_areas sa ON sa.id = sap.service_area_id
  WHERE sap.id = p_procedure_id;

  IF v_star_id IS NULL THEN
    RAISE EXCEPTION 'Procedure not found' USING ERRCODE = '42704';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE t.organization_id = v_org_id AND tm.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.service_area_procedures WHERE id = p_procedure_id;
  -- The star_definitions row backs only this procedure (1:1), so remove it too.
  DELETE FROM public.star_definitions WHERE id = v_star_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.delete_service_area_procedure(uuid, text)
  TO anon, authenticated, service_role;

-- Update a knowledge source's governance metadata (leaves the indexed content alone).
CREATE OR REPLACE FUNCTION public.update_knowledge_source(
  p_id                  uuid,
  p_title               text DEFAULT NULL,
  p_document_type       text DEFAULT NULL,
  p_authority_level     smallint DEFAULT NULL,
  p_binding_status      text DEFAULT NULL,
  p_jurisdiction        text DEFAULT NULL,
  p_source_url          text DEFAULT NULL,
  p_source_publisher    text DEFAULT NULL,
  p_effective_from      date DEFAULT NULL,
  p_effective_to        date DEFAULT NULL,
  p_version_label       text DEFAULT NULL,
  p_owner_role          text DEFAULT NULL,
  p_review_cycle        text DEFAULT NULL,
  p_citation_behaviour  text DEFAULT NULL,
  p_ontology_mappings   text[] DEFAULT NULL,
  p_metadata            jsonb DEFAULT NULL,
  p_user_id             text DEFAULT NULL
)
RETURNS public.knowledge_documents
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_org_id  uuid;
  v_row     public.knowledge_documents;
BEGIN
  IF v_user_id IS NULL OR v_user_id = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;

  SELECT organization_id INTO v_org_id FROM public.knowledge_documents WHERE id = p_id;
  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'Source not found' USING ERRCODE = '42704';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE t.organization_id = v_org_id AND tm.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation' USING ERRCODE = '42501';
  END IF;

  UPDATE public.knowledge_documents SET
    title              = COALESCE(p_title, title),
    document_type      = COALESCE(p_document_type, document_type),
    authority_level    = COALESCE(p_authority_level, authority_level),
    binding_status     = COALESCE(p_binding_status, binding_status),
    jurisdiction       = COALESCE(p_jurisdiction, jurisdiction),
    source_url         = COALESCE(p_source_url, source_url),
    source_publisher   = COALESCE(p_source_publisher, source_publisher),
    effective_from     = COALESCE(p_effective_from, effective_from),
    effective_to       = COALESCE(p_effective_to, effective_to),
    version_label      = COALESCE(p_version_label, version_label),
    owner_role         = COALESCE(p_owner_role, owner_role),
    review_cycle       = COALESCE(p_review_cycle, review_cycle),
    citation_behaviour = COALESCE(p_citation_behaviour, citation_behaviour),
    ontology_mappings  = COALESCE(p_ontology_mappings, ontology_mappings),
    metadata           = COALESCE(p_metadata, metadata),
    updated_at         = now()
  WHERE id = p_id
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_knowledge_source(uuid, text, text, smallint, text, text, text, text, date, date, text, text, text, text, text[], jsonb, text)
  TO anon, authenticated, service_role;

-- Delete a knowledge source and its indexed chunks.
CREATE OR REPLACE FUNCTION public.delete_knowledge_source(
  p_id      uuid,
  p_user_id text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_org_id  uuid;
BEGIN
  IF v_user_id IS NULL OR v_user_id = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;

  SELECT organization_id INTO v_org_id FROM public.knowledge_documents WHERE id = p_id;
  IF v_org_id IS NULL THEN
    RETURN; -- already gone
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE t.organization_id = v_org_id AND tm.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.internal_knowledge_chunks WHERE knowledge_document_id = p_id;
  DELETE FROM public.knowledge_documents WHERE id = p_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.delete_knowledge_source(uuid, text)
  TO anon, authenticated, service_role;
