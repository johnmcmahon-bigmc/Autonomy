-- ─────────────────────────────────────────────────────────────────────
-- PPTX layout thumbnails bucket
--
-- The Python profiler renders one JPEG per layout (with sample content)
-- and uploads each to this bucket. Two consumers:
--
--   1. Claude vision in the v2 deck planner (via signed URL passed
--      back through the deck-gen pipeline)
--   2. The Template Intelligence UI (PRD 5) — layout grid thumbnails
--
-- Path convention: `{org_id}/{layout_id}.jpg` (mirrors the prefix-based
-- RLS used on the `pptx-templates` bucket).
-- ─────────────────────────────────────────────────────────────────────

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'pptx-layout-thumbnails',
  'pptx-layout-thumbnails',
  false,
  5242880, -- 5 MB; thumbnails should be much smaller
  ARRAY['image/jpeg', 'image/png']
)
ON CONFLICT (id) DO NOTHING;

-- Org-scoped read via path prefix, mirroring the pptx-templates bucket.
-- No public read; signed URLs are used for downstream consumers.
CREATE POLICY "org members view pptx layout thumbnails"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'pptx-layout-thumbnails'
    AND EXISTS (
      SELECT 1 FROM public.team_members tm
      JOIN public.teams t ON t.id = tm.team_id
      WHERE t.organization_id::text = (storage.foldername(name))[1]
        AND tm.user_id = get_current_clerk_user_id()
    )
  );

-- No INSERT/UPDATE/DELETE policies — only the service role (the
-- profiler edge function and Python service) writes here.
