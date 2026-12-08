-- Migration: Alpha Wipe — purge all star_definitions for john090780@gmail.com
-- EXCEPT "Alpha Vee" and "Everything", which are retained for continued alpha testing.
-- This prepares the workspace for the new Discover marketplace architecture.

DELETE FROM public.star_definitions
WHERE organization_id IN (
  SELECT t.organization_id
  FROM public.team_members tm
  JOIN public.teams t ON t.id = tm.team_id
  WHERE tm.user_id = (
    SELECT id FROM public.profiles
    WHERE email = 'john090780@gmail.com'
    LIMIT 1
  )
)
AND name NOT IN ('Alpha Vee', 'Everything');
