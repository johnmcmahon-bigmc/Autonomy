-- Fix 1: Restrict closed_lost_analyses INSERT to service_role only
DROP POLICY IF EXISTS "service_insert_closed_lost" ON public.closed_lost_analyses;

CREATE POLICY "service_insert_closed_lost"
  ON public.closed_lost_analyses
  FOR INSERT
  TO service_role
  WITH CHECK (true);

-- Fix 2: Scope documents bucket SELECT policy to user's own files
DROP POLICY IF EXISTS "Users can select their own documents" ON storage.objects;

CREATE POLICY "Users can select their own documents"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'documents'
    AND get_current_clerk_user_id() = (storage.foldername(name))[1]
  );