DO $$
BEGIN
  EXECUTE 'DROP POLICY IF EXISTS resident_evidence_preview_insert ON storage.objects';
  EXECUTE $p$CREATE POLICY resident_evidence_preview_insert ON storage.objects
    FOR INSERT TO anon WITH CHECK (
      bucket_id = 'resident-evidence'
      AND public.get_current_clerk_user_id() IS NOT NULL
      AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
      AND public.is_current_user_org_member(((storage.foldername(name))[1])::uuid)
    )$p$;
  EXECUTE 'DROP POLICY IF EXISTS resident_evidence_preview_select ON storage.objects';
  EXECUTE $p$CREATE POLICY resident_evidence_preview_select ON storage.objects
    FOR SELECT TO anon USING (
      bucket_id = 'resident-evidence'
      AND public.get_current_clerk_user_id() IS NOT NULL
      AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
      AND public.is_current_user_org_member(((storage.foldername(name))[1])::uuid)
    )$p$;
END $$;