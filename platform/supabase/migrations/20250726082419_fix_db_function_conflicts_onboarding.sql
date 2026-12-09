-- Fix database function conflicts and onboarding issues

-- Drop conflicting create_team_member_safe functions
DROP FUNCTION IF EXISTS public.create_team_member_safe(uuid, text, text);
DROP FUNCTION IF EXISTS public.create_team_member_safe(uuid, uuid, text);

-- Create a single unified function that handles both text and uuid user IDs
CREATE OR REPLACE FUNCTION public.create_team_member_safe(
  team_id_param uuid, 
  user_id_param text, 
  role_param text
)
RETURNS TABLE(id uuid, team_id uuid, user_id text, role text, created_at timestamp with time zone, updated_at timestamp with time zone)
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  INSERT INTO public.team_members (team_id, user_id, role)
  VALUES (team_id_param, user_id_param, role_param)
  RETURNING *;
$function$;