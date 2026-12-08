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

NOTIFY pgrst, 'reload schema';