
-- 1. Restrict service-role catch-all policies to service_role only
DROP POLICY IF EXISTS "service role full access" ON public.chat_query_cache;
CREATE POLICY "service role full access" ON public.chat_query_cache
  AS PERMISSIVE FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service role full access" ON public.internal_knowledge_chunks;
CREATE POLICY "service role full access" ON public.internal_knowledge_chunks
  AS PERMISSIVE FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service role full access" ON public.jira_boards;
CREATE POLICY "service role full access" ON public.jira_boards
  AS PERMISSIVE FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service role full access" ON public.jira_epics;
CREATE POLICY "service role full access" ON public.jira_epics
  AS PERMISSIVE FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service role full access" ON public.jira_releases;
CREATE POLICY "service role full access" ON public.jira_releases
  AS PERMISSIVE FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service role full access" ON public.jira_stories;
CREATE POLICY "service role full access" ON public.jira_stories
  AS PERMISSIVE FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 2. Waitlist: remove public SELECT, keep public INSERT for signup form
DROP POLICY IF EXISTS "waitlist_select_public" ON public.waitlist;
CREATE POLICY "waitlist_select_service_role" ON public.waitlist
  FOR SELECT TO service_role USING (true);

-- 3. Documents bucket INSERT: require uploader owns the folder path
DROP POLICY IF EXISTS "Users can insert into their own documents folder" ON storage.objects;
CREATE POLICY "Users can insert into their own documents folder" ON storage.objects
  FOR INSERT TO public
  WITH CHECK (
    bucket_id = 'documents'
    AND array_length(storage.foldername(name), 1) >= 2
    AND get_current_clerk_user_id() = (storage.foldername(name))[1]
  );
