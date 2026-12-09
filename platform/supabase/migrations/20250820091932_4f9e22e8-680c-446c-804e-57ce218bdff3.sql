
-- 1) Make 'documents' storage policies use get_current_clerk_user_id() instead of auth.uid()
-- This keeps the current folder rule (first folder must equal the user's Clerk ID),
-- but ties it to the RLS context we already set from the frontend.

ALTER POLICY "Users can select their own documents"
ON storage.objects
USING (
  bucket_id = 'documents'
  AND get_current_clerk_user_id() = (storage.foldername(name))[1]
);

ALTER POLICY "Users can insert into their own documents folder"
ON storage.objects
WITH CHECK (
  bucket_id = 'documents'
  AND get_current_clerk_user_id() = (storage.foldername(name))[1]
);

ALTER POLICY "Users can update their own documents"
ON storage.objects
USING (
  bucket_id = 'documents'
  AND get_current_clerk_user_id() = (storage.foldername(name))[1]
);

ALTER POLICY "Users can delete their own documents"
ON storage.objects
USING (
  bucket_id = 'documents'
  AND get_current_clerk_user_id() = (storage.foldername(name))[1]
);

-- 2) Ensure upsert target for HeyGen asset creation
CREATE UNIQUE INDEX IF NOT EXISTS launch_assets_unique_launch_name
ON public.launch_assets (launch_id, name);
