-- Backfill integration_secrets from integrations.access_token / refresh_token
-- for accounts connected before the integration_secrets table was introduced.
-- Tokens are stored as plaintext; the edge functions treat values without ':'
-- as plaintext and return them as-is.

INSERT INTO public.integration_secrets (
  integration_id,
  encrypted_access_token,
  encrypted_refresh_token,
  key_id
)
SELECT
  id,
  access_token,
  refresh_token,
  'plaintext'
FROM public.integrations
WHERE
  access_token IS NOT NULL
  AND id NOT IN (
    SELECT integration_id FROM public.integration_secrets
  )
ON CONFLICT (integration_id) DO NOTHING;
