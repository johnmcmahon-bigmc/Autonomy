-- Create table to store encrypted integration tokens
CREATE TABLE IF NOT EXISTS public.integration_secrets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL UNIQUE REFERENCES public.integrations(id) ON DELETE CASCADE,
  encrypted_access_token text,
  encrypted_refresh_token text,
  key_id text NOT NULL DEFAULT 'v1',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS and restrict access
ALTER TABLE public.integration_secrets ENABLE ROW LEVEL SECURITY;

-- Only service role may manage this table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' AND tablename = 'integration_secrets' 
      AND policyname = 'Service role can manage integration_secrets'
  ) THEN
    CREATE POLICY "Service role can manage integration_secrets"
    ON public.integration_secrets
    FOR ALL
    USING (auth.role() = 'service_role')
    WITH CHECK (auth.role() = 'service_role');
  END IF;
END $$;

-- Update updated_at automatically
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_update_integration_secrets_updated_at ON public.integration_secrets;
CREATE TRIGGER trg_update_integration_secrets_updated_at
BEFORE UPDATE ON public.integration_secrets
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Backfill: move any existing tokens to integration_secrets (kept as-is for now)
INSERT INTO public.integration_secrets (integration_id, encrypted_access_token, encrypted_refresh_token)
SELECT id, access_token, refresh_token
FROM public.integrations
WHERE access_token IS NOT NULL OR refresh_token IS NOT NULL
ON CONFLICT (integration_id) DO UPDATE
SET encrypted_access_token = EXCLUDED.encrypted_access_token,
    encrypted_refresh_token = EXCLUDED.encrypted_refresh_token,
    updated_at = now();

-- Remove tokens from integrations table to avoid accidental exposure
UPDATE public.integrations
SET access_token = NULL, refresh_token = NULL
WHERE access_token IS NOT NULL OR refresh_token IS NOT NULL;