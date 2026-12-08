-- Create safe functions for team creation
CREATE OR REPLACE FUNCTION public.create_team_safe(team_name text, org_id uuid)
RETURNS TABLE(
  id uuid,
  name text,
  organization_id uuid,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
AS $$
  INSERT INTO public.teams (name, organization_id)
  VALUES (team_name, org_id)
  RETURNING *;
$$;

-- Create safe function for team member creation
CREATE OR REPLACE FUNCTION public.create_team_member_safe(team_id_param uuid, user_id_param uuid, role_param text)
RETURNS TABLE(
  id uuid,
  team_id uuid,
  user_id uuid,
  role text,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
AS $$
  INSERT INTO public.team_members (team_id, user_id, role)
  VALUES (team_id_param, user_id_param, role_param)
  RETURNING *;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.create_team_safe(text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_team_member_safe(uuid, uuid, text) TO authenticated;