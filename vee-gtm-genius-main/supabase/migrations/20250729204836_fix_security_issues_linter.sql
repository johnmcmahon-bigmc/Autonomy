-- Fix security issues identified by the linter

-- Update the debug function to have a stable search path
DROP FUNCTION IF EXISTS public.debug_user_access(text);

CREATE OR REPLACE FUNCTION public.debug_user_access(user_id_param text)
RETURNS TABLE(
  has_profile boolean,
  team_count integer,
  team_names text[]
) 
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path TO 'public'
AS $$
  SELECT 
    EXISTS(SELECT 1 FROM public.profiles WHERE id = user_id_param) as has_profile,
    COUNT(tm.team_id)::integer as team_count,
    ARRAY_AGG(t.name) as team_names
  FROM public.team_members tm
  JOIN public.teams t ON t.id = tm.team_id
  WHERE tm.user_id = user_id_param;
$$;