-- Phase 9: semantic cache for workspace-chat.
--
-- Vector-based lookup so a lexically-different but semantically-equivalent
-- user question (e.g. "where are users dropping off in onboarding" vs
-- "show me onboarding funnel drop-off metrics") is served from a cached
-- LLM response instead of a full agent-loop + provider round-trip.
--
-- Scope is narrow by design: we only cache text-only responses (i.e. no
-- tool calls fired during the turn) so we don't accidentally serve stale
-- query_systems data. 15-minute TTL — chat answers go stale fast.

-- pgvector is already enabled in 20260418000001; the CREATE EXTENSION
-- below is safe-idempotent via IF NOT EXISTS.
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS public.chat_query_cache (
  id               uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid          NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  query_text       text          NOT NULL,
  query_embedding  vector(1536)  NOT NULL,
  response_text    text          NOT NULL,
  model_used       text,
  hit_count        int           NOT NULL DEFAULT 0,
  created_at       timestamptz   NOT NULL DEFAULT now(),
  expires_at       timestamptz   NOT NULL DEFAULT (now() + interval '15 minutes'),
  last_hit_at      timestamptz
);

CREATE INDEX IF NOT EXISTS idx_chat_query_cache_org
  ON public.chat_query_cache (organization_id);
CREATE INDEX IF NOT EXISTS idx_chat_query_cache_expires
  ON public.chat_query_cache (expires_at);
CREATE INDEX IF NOT EXISTS idx_chat_query_cache_embedding_hnsw
  ON public.chat_query_cache
  USING hnsw (query_embedding vector_cosine_ops);

ALTER TABLE public.chat_query_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "service role full access" ON public.chat_query_cache
  USING (true) WITH CHECK (true);

COMMENT ON TABLE public.chat_query_cache IS
  'Phase 9 semantic cache — used by workspace-chat to short-circuit the LLM loop on repeat intents within an org.';

-- ── RPC: lookup nearest cached response above similarity threshold ──────
CREATE OR REPLACE FUNCTION public.match_chat_cache(
  p_organization_id uuid,
  p_query_embedding vector(1536),
  p_threshold       float DEFAULT 0.95
)
RETURNS TABLE (
  id            uuid,
  response_text text,
  model_used    text,
  similarity    float,
  query_text    text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    c.id,
    c.response_text,
    c.model_used,
    1 - (c.query_embedding <=> p_query_embedding) AS similarity,
    c.query_text
  FROM public.chat_query_cache c
  WHERE c.organization_id = p_organization_id
    AND c.expires_at > now()
    AND 1 - (c.query_embedding <=> p_query_embedding) >= p_threshold
  ORDER BY c.query_embedding <=> p_query_embedding
  LIMIT 1;
END;
$$;

GRANT EXECUTE ON FUNCTION public.match_chat_cache(uuid, vector(1536), float)
  TO service_role;

-- Increment hit_count / touch last_hit_at when a cached row is served.
-- Kept as a separate RPC so the lookup path stays SELECT-only and quick.
CREATE OR REPLACE FUNCTION public.record_chat_cache_hit(p_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.chat_query_cache
  SET hit_count = hit_count + 1,
      last_hit_at = now()
  WHERE id = p_id;
$$;

GRANT EXECUTE ON FUNCTION public.record_chat_cache_hit(uuid) TO service_role;
