-- Migration: Global Agent Wipe — pre-launch cleanup
-- Delete ALL star_definitions for ALL users/orgs.
-- Exception: keep "Alpha Vee" for john090780@gmail.com's organisation only.
--
-- Logic: DELETE everything EXCEPT rows where:
--   (a) the org belongs to john090780@gmail.com AND
--   (b) the agent name is 'Alpha Vee'

DELETE FROM public.star_definitions
WHERE NOT (
  -- Keep Alpha Vee for john090780@gmail.com's org
  organization_id IN (
    SELECT DISTINCT t.organization_id
    FROM public.team_members tm
    JOIN public.teams t ON t.id = tm.team_id
    WHERE tm.user_id = (
      SELECT id FROM public.profiles
      WHERE email = 'john090780@gmail.com'
      LIMIT 1
    )
  )
  AND name = 'Alpha Vee'
);
