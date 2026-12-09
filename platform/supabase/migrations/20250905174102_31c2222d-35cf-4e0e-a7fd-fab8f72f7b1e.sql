-- Add Jira credentials to app_secrets table for OAuth
INSERT INTO public.app_secrets (name, secret) 
VALUES 
  ('JIRA_CLIENT_ID', 'yZpj9RdJuYREu5Kjs7nLv6fa4WpMEb2I'),
  ('JIRA_CLIENT_SECRET', 'ATOAjOWqJWXdckJqGxGJu65aet0qHLp04wqPEJDvU1sQAojHCr4wCNqRFHqD4kEN9fCk8B9B9736')
ON CONFLICT (name) DO UPDATE SET 
  secret = EXCLUDED.secret,
  updated_at = now();