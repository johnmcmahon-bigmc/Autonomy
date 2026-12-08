DROP POLICY IF EXISTS "org members upload pptx template files" ON storage.objects;
DROP POLICY IF EXISTS "org members view pptx template files" ON storage.objects;
DROP POLICY IF EXISTS "org members update pptx template files" ON storage.objects;
DROP POLICY IF EXISTS "org members delete pptx template files" ON storage.objects;
DROP POLICY IF EXISTS "org members view pptx layout thumbnails" ON storage.objects;

CREATE POLICY "org members upload pptx template files"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'pptx-templates'
  AND EXISTS (
    SELECT 1 FROM public.team_members tm
    JOIN public.teams t ON t.id = tm.team_id
    WHERE t.organization_id::text = (storage.foldername(objects.name))[1]
      AND tm.user_id = public.get_current_clerk_user_id()
  )
);

CREATE POLICY "org members view pptx template files"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'pptx-templates'
  AND EXISTS (
    SELECT 1 FROM public.team_members tm
    JOIN public.teams t ON t.id = tm.team_id
    WHERE t.organization_id::text = (storage.foldername(objects.name))[1]
      AND tm.user_id = public.get_current_clerk_user_id()
  )
);

CREATE POLICY "org members update pptx template files"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'pptx-templates'
  AND EXISTS (
    SELECT 1 FROM public.team_members tm
    JOIN public.teams t ON t.id = tm.team_id
    WHERE t.organization_id::text = (storage.foldername(objects.name))[1]
      AND tm.user_id = public.get_current_clerk_user_id()
  )
)
WITH CHECK (
  bucket_id = 'pptx-templates'
  AND EXISTS (
    SELECT 1 FROM public.team_members tm
    JOIN public.teams t ON t.id = tm.team_id
    WHERE t.organization_id::text = (storage.foldername(objects.name))[1]
      AND tm.user_id = public.get_current_clerk_user_id()
  )
);

CREATE POLICY "org members delete pptx template files"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'pptx-templates'
  AND EXISTS (
    SELECT 1 FROM public.team_members tm
    JOIN public.teams t ON t.id = tm.team_id
    WHERE t.organization_id::text = (storage.foldername(objects.name))[1]
      AND tm.user_id = public.get_current_clerk_user_id()
  )
);

CREATE POLICY "org members view pptx layout thumbnails"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'pptx-layout-thumbnails'
  AND EXISTS (
    SELECT 1 FROM public.team_members tm
    JOIN public.teams t ON t.id = tm.team_id
    WHERE t.organization_id::text = (storage.foldername(objects.name))[1]
      AND tm.user_id = public.get_current_clerk_user_id()
  )
);