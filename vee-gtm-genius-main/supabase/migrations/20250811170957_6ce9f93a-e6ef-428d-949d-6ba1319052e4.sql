-- Fix linter warning: set search_path for enforce_single_org_for_user()
CREATE OR REPLACE FUNCTION public.enforce_single_org_for_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  new_org uuid;
  existing_org uuid;
BEGIN
  SELECT organization_id INTO new_org FROM public.teams WHERE id = NEW.team_id;

  SELECT DISTINCT t.organization_id INTO existing_org
  FROM public.team_members tm
  JOIN public.teams t ON t.id = tm.team_id
  WHERE tm.user_id = NEW.user_id
  LIMIT 1;

  IF existing_org IS NOT NULL AND existing_org <> new_org THEN
    RAISE EXCEPTION 'User cannot belong to multiple organizations';
  END IF;

  RETURN NEW;
END;
$$;