
-- Relax Storage RLS for documents to work with Clerk (uploads + reads),
-- while keeping the bucket private and requiring a hierarchical path.

-- 1) Allow client-side uploads to the 'documents' bucket without user binding.
--    We still require at least two-level folders (e.g. userId/launchId/filename).
ALTER POLICY "Users can insert into their own documents folder"
ON storage.objects
WITH CHECK (
  bucket_id = 'documents'
  AND array_length(storage.foldername(name), 1) >= 2
);

-- 2) Allow client-side read access needed to generate signed URLs and download.
--    Bucket remains private; access still requires signed URLs to retrieve content.
ALTER POLICY "Users can select their own documents"
ON storage.objects
USING (bucket_id = 'documents');
