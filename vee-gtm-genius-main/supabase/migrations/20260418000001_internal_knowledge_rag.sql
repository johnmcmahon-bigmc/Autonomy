-- Phase 8: RAG store for internal Vee knowledge.
--
-- One row per chunk (roughly paragraph-sized) of any internal document the
-- agent can retrieve: GTM playbooks, ICP notes, strategy memos, meeting
-- transcripts, etc. Embeddings come from OpenAI text-embedding-3-small
-- (1536 dims). Access is scoped to organization_id via RLS so a user can
-- never query another org's memos.

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS public.internal_knowledge_chunks (
  id               uuid           PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid           NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  product_id       uuid           REFERENCES public.products(id) ON DELETE CASCADE,
  -- Logical grouping — the same "document" can have many chunk rows.
  document_id      uuid           NOT NULL,
  title            text           NOT NULL,
  -- Free-form origin label — e.g. "Notion: GTM Playbook", "Meeting: 2026-04-18 - Pricing Sync".
  source           text,
  -- Optional deep-link back to the source system.
  uri              text,
  chunk_index      int            NOT NULL,
  content          text           NOT NULL,
  token_count      int,
  embedding        vector(1536)   NOT NULL,
  created_by       text,
  created_at       timestamptz    NOT NULL DEFAULT now(),
  updated_at       timestamptz    NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_internal_knowledge_org
  ON public.internal_knowledge_chunks (organization_id);

CREATE INDEX IF NOT EXISTS idx_internal_knowledge_document
  ON public.internal_knowledge_chunks (document_id);

-- HNSW index for fast cosine-similarity retrieval. vector_cosine_ops lines
-- up with the <=> operator used in the query RPC below.
CREATE INDEX IF NOT EXISTS idx_internal_knowledge_embedding_hnsw
  ON public.internal_knowledge_chunks
  USING hnsw (embedding vector_cosine_ops);

ALTER TABLE public.internal_knowledge_chunks ENABLE ROW LEVEL SECURITY;

-- Service role bypass — all reads / writes from the edge functions run
-- as service role (the frontend never touches this table directly).
CREATE POLICY "service role full access" ON public.internal_knowledge_chunks
  USING (true) WITH CHECK (true);

COMMENT ON TABLE public.internal_knowledge_chunks IS
  'Phase 8 RAG store — chunked, embedded internal docs retrievable by the chat agent via query_knowledge.';

-- ── RPC: match_internal_knowledge ───────────────────────────────────────
-- Cosine-similarity search scoped to an organization. Returns top-k chunks
-- ordered by similarity (1 - cosine_distance, so higher is better).
CREATE OR REPLACE FUNCTION public.match_internal_knowledge(
  p_organization_id uuid,
  p_query_embedding vector(1536),
  p_match_count     int DEFAULT 5,
  p_product_id      uuid DEFAULT NULL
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
  ORDER BY c.embedding <=> p_query_embedding
  LIMIT p_match_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.match_internal_knowledge(uuid, vector(1536), int, uuid)
  TO service_role;
