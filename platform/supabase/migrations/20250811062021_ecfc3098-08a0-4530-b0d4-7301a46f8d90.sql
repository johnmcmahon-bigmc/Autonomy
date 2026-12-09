-- 1) OAuth state table for CSRF protection
CREATE TABLE IF NOT EXISTS public.oauth_states (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  state text NOT NULL UNIQUE,
  product_id uuid NOT NULL,
  redirect_to text,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

ALTER TABLE public.oauth_states ENABLE ROW LEVEL SECURITY;

-- Only service role can manage these rows
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' AND tablename = 'oauth_states' AND policyname = 'Service role can manage oauth_states'
  ) THEN
    CREATE POLICY "Service role can manage oauth_states"
    ON public.oauth_states
    FOR ALL
    USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_oauth_states_expires_at ON public.oauth_states (expires_at);
CREATE INDEX IF NOT EXISTS idx_oauth_states_state ON public.oauth_states (state);

-- 2) Audit logs for SOC2 observability
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id text,
  action text NOT NULL,
  resource_type text,
  resource_id text,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' AND tablename = 'audit_logs' AND policyname = 'Service role can manage audit_logs'
  ) THEN
    CREATE POLICY "Service role can manage audit_logs"
    ON public.audit_logs
    FOR ALL
    USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' AND tablename = 'audit_logs' AND policyname = 'Users can view their own audit logs'
  ) THEN
    CREATE POLICY "Users can view their own audit logs"
    ON public.audit_logs
    FOR SELECT
    USING (actor_user_id = get_current_clerk_user_id());
  END IF;
END $$;

-- 3) Public view for integrations that hides sensitive tokens
CREATE OR REPLACE VIEW public.integrations_public AS
SELECT 
  id,
  product_id,
  integration_type,
  account_name,
  portal_id,
  connection_data,
  last_synced_at,
  token_expires_at,
  created_at,
  updated_at
FROM public.integrations;

-- 4) Make documents bucket private and add strict storage policies
UPDATE storage.buckets SET public = false WHERE id = 'documents';

-- Storage policies for per-user folder access: documents/{user_id}/...
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Users can select their own documents'
  ) THEN
    CREATE POLICY "Users can select their own documents" ON storage.objects
    FOR SELECT
    USING (
      bucket_id = 'documents' AND
      auth.uid()::text = (storage.foldername(name))[1]
    );
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Users can insert into their own documents folder'
  ) THEN
    CREATE POLICY "Users can insert into their own documents folder" ON storage.objects
    FOR INSERT
    WITH CHECK (
      bucket_id = 'documents' AND
      auth.uid()::text = (storage.foldername(name))[1]
    );
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Users can update their own documents'
  ) THEN
    CREATE POLICY "Users can update their own documents" ON storage.objects
    FOR UPDATE
    USING (
      bucket_id = 'documents' AND
      auth.uid()::text = (storage.foldername(name))[1]
    );
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Users can delete their own documents'
  ) THEN
    CREATE POLICY "Users can delete their own documents" ON storage.objects
    FOR DELETE
    USING (
      bucket_id = 'documents' AND
      auth.uid()::text = (storage.foldername(name))[1]
    );
  END IF;
END $$;