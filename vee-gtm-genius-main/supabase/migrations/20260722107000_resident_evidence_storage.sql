INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'resident-evidence',
  'resident-evidence',
  false,
  15728640,
  ARRAY['image/jpeg','image/png','image/webp','application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS resident_evidence_preview_insert ON storage.objects;
CREATE POLICY resident_evidence_preview_insert ON storage.objects
  FOR INSERT TO anon WITH CHECK (
    bucket_id = 'resident-evidence'
    AND public.get_current_clerk_user_id() IS NOT NULL
  );

DROP POLICY IF EXISTS resident_evidence_preview_select ON storage.objects;
CREATE POLICY resident_evidence_preview_select ON storage.objects
  FOR SELECT TO anon USING (
    bucket_id = 'resident-evidence'
    AND public.get_current_clerk_user_id() IS NOT NULL
  );

DROP POLICY IF EXISTS resident_evidence_service_all ON storage.objects;
CREATE POLICY resident_evidence_service_all ON storage.objects
  FOR ALL TO service_role USING (bucket_id = 'resident-evidence')
  WITH CHECK (bucket_id = 'resident-evidence');

COMMENT ON POLICY resident_evidence_preview_insert ON storage.objects IS
  'Temporary authenticated preview upload path; production citizen channels should use short-lived signed uploads.';
