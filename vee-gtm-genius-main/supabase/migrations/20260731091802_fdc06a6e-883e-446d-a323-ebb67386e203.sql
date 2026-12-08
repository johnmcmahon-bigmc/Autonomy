CREATE OR REPLACE FUNCTION public.list_public_sector_connector_connections(p_organization_id uuid, p_user_id text)
RETURNS SETOF public.public_sector_connector_connections
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.*
  FROM public.public_sector_connector_connections c
  WHERE c.organization_id = p_organization_id
    AND EXISTS (
      SELECT 1 FROM public.team_members tm
      JOIN public.teams t ON t.id = tm.team_id
      WHERE t.organization_id = p_organization_id
        AND tm.user_id = p_user_id
    );
$$;

GRANT EXECUTE ON FUNCTION public.list_public_sector_connector_connections(uuid, text) TO anon, authenticated, service_role;