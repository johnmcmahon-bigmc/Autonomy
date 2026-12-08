-- Create oauth_states table to support OAuth state validation across providers
CREATE TABLE IF NOT EXISTS public.oauth_states (
  state text PRIMARY KEY,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.oauth_states ENABLE ROW LEVEL SECURITY;

-- Policy: service role can fully manage oauth_states
DO $$
BEGIN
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

-- Helpful indexes
CREATE INDEX IF NOT EXISTS idx_oauth_states_expires_at ON public.oauth_states (expires_at);
CREATE INDEX IF NOT EXISTS idx_oauth_states_product_id ON public.oauth_states (product_id);
