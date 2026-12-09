-- ============================================================================
-- Add Source: governed knowledge-source creation from the frontend
-- ============================================================================
-- knowledge_documents (20260720233000_policy_compiled_service_models.sql) has
-- an anon SELECT policy but deliberately NO anon write policy — governed
-- documents are written by service-role edge functions (ingestion/compilation)
-- after review. The user-facing "Add source" flow therefore needs a controlled
-- create path that (a) enforces org membership and (b) does the whole write in
-- one call, avoiding the cross-request Clerk-GUC race that a direct anon INSERT
-- would hit (same reasoning as create_service_area / 20260719210000).
--
-- Flow: the frontend calls create_knowledge_source() to mint a governed row in
-- 'pending' state, then invokes the existing ingest-knowledge edge function with
-- the returned id + extracted text — that function chunks, embeds, links the
-- chunks and flips indexing_status to 'indexed'/'failed'.
-- ============================================================================

-- How the source was acquired. Nullable + additive so existing rows are
-- unaffected; the compiler/ingestion paths don't depend on it.
ALTER TABLE public.knowledge_documents
  ADD COLUMN IF NOT EXISTS source_method TEXT
    CHECK (source_method IN ('upload','webpage','website_sync','pasted_text','connector'));

CREATE OR REPLACE FUNCTION public.create_knowledge_source(
  p_organization_id    uuid,
  p_service_area_id    uuid,
  p_title              text,
  p_document_type      text,
  p_authority_level    smallint DEFAULT 50,
  p_binding_status     text DEFAULT 'advisory',
  p_jurisdiction       text DEFAULT NULL,
  p_source_url         text DEFAULT NULL,
  p_source_publisher   text DEFAULT NULL,
  p_effective_from     date DEFAULT NULL,
  p_effective_to       date DEFAULT NULL,
  p_version_label      text DEFAULT NULL,
  p_owner_role         text DEFAULT NULL,
  p_review_cycle       text DEFAULT NULL,
  p_citation_behaviour text DEFAULT 'when_relevant',
  p_ontology_mappings  text[] DEFAULT '{}',
  p_source_method      text DEFAULT 'upload',
  p_metadata           jsonb DEFAULT '{}'::jsonb,
  p_user_id            text DEFAULT NULL
)
RETURNS public.knowledge_documents
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_key     text := 'src-' || substr(md5(random()::text || clock_timestamp()::text), 1, 12);
  v_row     public.knowledge_documents;
BEGIN
  IF v_user_id IS NULL OR v_user_id = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;

  -- Caller must belong to the target organisation.
  IF NOT EXISTS (
    SELECT 1
    FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE t.organization_id = p_organization_id
      AND tm.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation' USING ERRCODE = '42501';
  END IF;

  -- If a service area is named, it must belong to the same organisation.
  IF p_service_area_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.service_areas sa
    WHERE sa.id = p_service_area_id AND sa.organization_id = p_organization_id
  ) THEN
    RAISE EXCEPTION 'Service area does not belong to the target organisation' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.knowledge_documents (
    organization_id, service_area_id, document_key, title, document_type,
    authority_level, binding_status, jurisdiction, source_url, source_publisher,
    effective_from, effective_to, version_label, owner_role, review_cycle,
    citation_behaviour, ontology_mappings, source_method, metadata,
    indexing_status, created_by
  ) VALUES (
    p_organization_id, p_service_area_id, v_key, p_title, p_document_type,
    COALESCE(p_authority_level, 50), COALESCE(p_binding_status, 'advisory'),
    p_jurisdiction, p_source_url, p_source_publisher,
    p_effective_from, p_effective_to, p_version_label, p_owner_role, p_review_cycle,
    COALESCE(p_citation_behaviour, 'when_relevant'), COALESCE(p_ontology_mappings, '{}'),
    COALESCE(p_source_method, 'upload'), COALESCE(p_metadata, '{}'::jsonb),
    'pending', v_user_id
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_knowledge_source(
  uuid, uuid, text, text, smallint, text, text, text, text, date, date, text,
  text, text, text, text[], text, jsonb, text
) TO anon, authenticated, service_role;
