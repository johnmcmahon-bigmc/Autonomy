-- Add Gamma presentation support to enablement_assets
ALTER TABLE public.enablement_assets
  ADD COLUMN IF NOT EXISTS gamma_id TEXT,
  ADD COLUMN IF NOT EXISTS gamma_url TEXT,
  ADD COLUMN IF NOT EXISTS thumbnail_url TEXT,
  ADD COLUMN IF NOT EXISTS source_star_id UUID REFERENCES public.star_definitions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

-- Index for quick lookup of Gamma-generated assets
CREATE INDEX IF NOT EXISTS idx_enablement_assets_gamma_id
  ON public.enablement_assets (gamma_id)
  WHERE gamma_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_enablement_assets_source_star_id
  ON public.enablement_assets (source_star_id)
  WHERE source_star_id IS NOT NULL;

-- Add 'presentation' as a valid file_type (no enum constraint exists, text column)
-- This is a documentation comment — the file_type column already accepts any text value.
COMMENT ON COLUMN public.enablement_assets.gamma_id IS 'Gamma presentation ID returned by POST /v1/create-from-content';
COMMENT ON COLUMN public.enablement_assets.gamma_url IS 'Public Gamma presentation URL once generation is complete';
COMMENT ON COLUMN public.enablement_assets.thumbnail_url IS 'Gamma-provided thumbnail image URL for card preview';
COMMENT ON COLUMN public.enablement_assets.source_star_id IS 'The STAR Agent that triggered generation of this asset';
COMMENT ON COLUMN public.enablement_assets.metadata IS 'Arbitrary metadata: department, owner, tags, template_id, etc.';
