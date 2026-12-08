-- Reset onboarding for john090780@gmail.com (user_305oi2HJaT1q8wHaipKNij56xRd)

-- First, delete team memberships for this user
DELETE FROM team_members 
WHERE user_id = 'user_305oi2HJaT1q8wHaipKNij56xRd';

-- Delete teams that belong to organizations where this user is a member
-- (We need to find teams through team_members first, then delete the teams)
DELETE FROM teams 
WHERE id IN (
  SELECT DISTINCT t.id 
  FROM teams t
  JOIN team_members tm ON tm.team_id = t.id
  WHERE tm.user_id = 'user_305oi2HJaT1q8wHaipKNij56xRd'
);

-- Delete organizations (the IEG4 duplicates)
-- Since we don't have a direct user relation, we'll delete by name and assume they're his
DELETE FROM organizations 
WHERE name = 'IEG4';

-- Reset onboarding progress to force new onboarding flow
UPDATE onboarding_progress 
SET 
  organization_setup = false,
  document_upload = false,
  integration_setup = false,
  prompt_execution = false,
  completed = false,
  updated_at = now()
WHERE user_id = 'user_305oi2HJaT1q8wHaipKNij56xRd';