-- HeyGen avatar catalogue cache
--
-- The /v2/avatars endpoint returns 1000+ avatars and is slow. We use a single
-- shared HEYGEN_API_KEY for the whole app, so all orgs see the same catalogue
-- and a singleton cache is sufficient. Per-org filtering (allowed_avatar_ids)
-- happens after the cache lookup in the edge function.

CREATE TABLE IF NOT EXISTS public.heygen_avatar_cache (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  avatars JSONB NOT NULL,
  cached_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.heygen_avatar_cache ENABLE ROW LEVEL SECURITY;

-- The cache is read+write only via service role from the edge function.
-- No anon/authenticated access required.
