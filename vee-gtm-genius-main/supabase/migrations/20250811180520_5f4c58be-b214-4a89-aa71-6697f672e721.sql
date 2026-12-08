-- Secure token storage migration and supporting tables
BEGIN;

-- 1) integration_secrets table for encrypted tokens
CREATE TABLE IF NOT EXISTS public.integration_secrets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL,
  encrypted_access_token text,
  encrypted_refresh_token text,
  key_id text NOT NULL DEFAULT 'v1',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (integration_id)
);

-- Add FK to integrations if table exists
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'integrations'
  ) THEN
    -- Add FK only if not exists
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints
      WHERE constraint_schema = 'public'
        AND table_name = 'integration_secrets'
        AND constraint_name = 'integration_secrets_integration_id_fkey'
    ) THEN
      ALTER TABLE public.integration_secrets
      ADD CONSTRAINT integration_secrets_integration_id_fkey
      FOREIGN KEY (integration_id) REFERENCES public.integrations(id) ON DELETE CASCADE;
    END IF;
  END IF;
END $$;

-- Trigger for updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_integration_secrets_updated_at ON public.integration_secrets;
CREATE TRIGGER trg_integration_secrets_updated_at
BEFORE UPDATE ON public.integration_secrets
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Enable RLS (deny by default; service role bypasses)
ALTER TABLE public.integration_secrets ENABLE ROW LEVEL SECURITY;

-- 2) Backfill tokens from integrations and then null them out
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'integrations' AND column_name = 'access_token'
  ) THEN
    INSERT INTO public.integration_secrets (integration_id, encrypted_access_token, encrypted_refresh_token)
    SELECT id, access_token, refresh_token
    FROM public.integrations
    WHERE (access_token IS NOT NULL AND access_token <> '')
       OR (refresh_token IS NOT NULL AND refresh_token <> '')
    ON CONFLICT (integration_id) DO NOTHING;

    -- Clear tokens from integrations now that they are backfilled
    UPDATE public.integrations
    SET access_token = NULL, refresh_token = NULL
    WHERE (access_token IS NOT NULL AND access_token <> '')
       OR (refresh_token IS NOT NULL AND refresh_token <> '');
  END IF;
END $$;

-- 3) oauth_states used by OAuth flows
CREATE TABLE IF NOT EXISTS public.oauth_states (
  state text PRIMARY KEY,
  product_id uuid NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.oauth_states ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_oauth_states_expires_at ON public.oauth_states (expires_at);

-- 4) audit_logs for audit trail
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id bigserial PRIMARY KEY,
  action text NOT NULL,
  resource_type text,
  metadata jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Helpful index
CREATE INDEX IF NOT EXISTS idx_integration_secrets_integration_id ON public.integration_secrets (integration_id);

COMMIT;