CREATE TABLE IF NOT EXISTS public.public_sector_connector_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  connector_id TEXT NOT NULL,
  connection_name TEXT NOT NULL,
  environment TEXT NOT NULL DEFAULT 'production' CHECK (environment IN ('test', 'staging', 'production')),
  connection_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'connected' CHECK (status IN ('connected', 'error')),
  is_default BOOLEAN NOT NULL DEFAULT true,
  last_validated_at TIMESTAMPTZ,
  last_error TEXT,
  connected_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, connector_id, environment, connection_name)
);

GRANT SELECT, DELETE ON public.public_sector_connector_connections TO anon;
GRANT SELECT, DELETE ON public.public_sector_connector_connections TO authenticated;
GRANT ALL ON public.public_sector_connector_connections TO service_role;

CREATE UNIQUE INDEX IF NOT EXISTS uq_public_sector_connector_default
  ON public.public_sector_connector_connections (organization_id, connector_id)
  WHERE is_default;

CREATE INDEX IF NOT EXISTS idx_public_sector_connector_connections_org
  ON public.public_sector_connector_connections (organization_id, connector_id);

DROP TRIGGER IF EXISTS set_public_sector_connector_connections_updated_at
  ON public.public_sector_connector_connections;
CREATE TRIGGER set_public_sector_connector_connections_updated_at
  BEFORE UPDATE ON public.public_sector_connector_connections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.public_sector_connector_connections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS pscc_service_bypass ON public.public_sector_connector_connections;
CREATE POLICY pscc_service_bypass ON public.public_sector_connector_connections
  FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS pscc_anon_select ON public.public_sector_connector_connections;
CREATE POLICY pscc_anon_select ON public.public_sector_connector_connections
  FOR SELECT TO anon, authenticated
  USING (
    organization_id IN (
      SELECT t.organization_id
      FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

DROP POLICY IF EXISTS pscc_anon_delete ON public.public_sector_connector_connections;
CREATE POLICY pscc_anon_delete ON public.public_sector_connector_connections
  FOR DELETE TO anon, authenticated
  USING (
    organization_id IN (
      SELECT t.organization_id
      FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE TABLE IF NOT EXISTS public.public_sector_connector_secret_values (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id UUID NOT NULL REFERENCES public.public_sector_connector_connections(id) ON DELETE CASCADE,
  secret_key TEXT NOT NULL,
  encrypted_value TEXT NOT NULL,
  key_id TEXT NOT NULL DEFAULT 'v1',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (connection_id, secret_key)
);

GRANT ALL ON public.public_sector_connector_secret_values TO service_role;

DROP TRIGGER IF EXISTS set_public_sector_connector_secret_values_updated_at
  ON public.public_sector_connector_secret_values;
CREATE TRIGGER set_public_sector_connector_secret_values_updated_at
  BEFORE UPDATE ON public.public_sector_connector_secret_values
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.public_sector_connector_secret_values ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS pscsv_service_bypass ON public.public_sector_connector_secret_values;
CREATE POLICY pscsv_service_bypass ON public.public_sector_connector_secret_values
  FOR ALL TO service_role USING (true) WITH CHECK (true);