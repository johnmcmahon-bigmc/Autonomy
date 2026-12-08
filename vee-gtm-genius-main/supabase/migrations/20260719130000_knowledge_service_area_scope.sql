-- ============================================================================
-- Autonomy platform — Phase 7: scope the existing RAG store to a service
-- area, so procedure-orchestrator can answer a citizen's question from real
-- ingested guidance instead of only routing to a procedure or giving up.
-- ============================================================================
-- internal_knowledge_chunks/match_internal_knowledge already exist (Phase 8
-- of the original GTM build-out) — reused as-is per the Autonomy backend
-- build-out plan rather than building a parallel RAG store. `service_area_id`
-- follows the exact nullable-scope pattern `product_id` already uses: NULL
-- means "applies across the whole organisation", a specific id scopes a
-- chunk to one service area. Additive and backward compatible — every
-- existing caller (query-knowledge) keeps working unchanged, since the new
-- RPC parameter is appended last with a default of NULL.
-- ============================================================================

ALTER TABLE public.internal_knowledge_chunks
  ADD COLUMN IF NOT EXISTS service_area_id UUID REFERENCES public.service_areas(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_internal_knowledge_service_area
  ON public.internal_knowledge_chunks (service_area_id);

CREATE OR REPLACE FUNCTION public.match_internal_knowledge(
  p_organization_id uuid,
  p_query_embedding vector(1536),
  p_match_count     int DEFAULT 5,
  p_product_id      uuid DEFAULT NULL,
  p_service_area_id uuid DEFAULT NULL
)
RETURNS TABLE (
  id           uuid,
  document_id  uuid,
  title        text,
  source       text,
  uri          text,
  content      text,
  similarity   float
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    c.id,
    c.document_id,
    c.title,
    c.source,
    c.uri,
    c.content,
    1 - (c.embedding <=> p_query_embedding) AS similarity
  FROM public.internal_knowledge_chunks c
  WHERE c.organization_id = p_organization_id
    AND (p_product_id IS NULL OR c.product_id = p_product_id OR c.product_id IS NULL)
    AND (p_service_area_id IS NULL OR c.service_area_id = p_service_area_id OR c.service_area_id IS NULL)
  ORDER BY c.embedding <=> p_query_embedding
  LIMIT p_match_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.match_internal_knowledge(uuid, vector(1536), int, uuid, uuid)
  TO service_role;
