-- Security fix: the resident-evidence storage bucket had no organisation
-- scoping. resident_evidence_preview_insert / resident_evidence_preview_select
-- only checked that the caller was *some* authenticated Clerk user
-- (get_current_clerk_user_id() IS NOT NULL) — any user in any organisation
-- could list, read, or overwrite another organisation's resident evidence
-- (photos/documents attached to housing repair cases, etc).
--
-- The only writer of this bucket, useConversationSession.ts's
-- uploadEvidence(), always paths uploads as
-- `${organizationId}/${sessionId ?? 'new'}/${uuid}-${filename}` — the
-- organisation id is already the first storage folder segment on every
-- object. Gate both policies on that segment matching an organisation the
-- caller is a member of, via the existing is_current_user_org_member()
-- helper (used identically by every other anon RLS policy in this schema).
-- The UUID-shape check keeps a malformed/legacy path from throwing on the
-- ::uuid cast instead of just evaluating to false.

DROP POLICY IF EXISTS resident_evidence_preview_insert ON storage.objects;
CREATE POLICY resident_evidence_preview_insert ON storage.objects
  FOR INSERT TO anon WITH CHECK (
    bucket_id = 'resident-evidence'
    AND public.get_current_clerk_user_id() IS NOT NULL
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    AND public.is_current_user_org_member(((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS resident_evidence_preview_select ON storage.objects;
CREATE POLICY resident_evidence_preview_select ON storage.objects
  FOR SELECT TO anon USING (
    bucket_id = 'resident-evidence'
    AND public.get_current_clerk_user_id() IS NOT NULL
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    AND public.is_current_user_org_member(((storage.foldername(name))[1])::uuid)
  );

COMMENT ON POLICY resident_evidence_preview_insert ON storage.objects IS
  'Org-scoped via the organization_id path prefix useConversationSession.ts always writes. Temporary authenticated preview upload path; production citizen channels should use short-lived signed uploads.';
