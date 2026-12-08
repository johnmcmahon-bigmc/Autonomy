CREATE OR REPLACE FUNCTION public.get_star_definitions_for_org(p_user_id text, p_org_id uuid)
RETURNS SETOF star_definitions
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM team_members tm
    JOIN teams t ON t.id = tm.team_id
    WHERE tm.user_id = p_user_id AND t.organization_id = p_org_id
  ) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  RETURN QUERY
    SELECT * FROM star_definitions
    WHERE organization_id = p_org_id
    ORDER BY created_at DESC;
END;
$$;