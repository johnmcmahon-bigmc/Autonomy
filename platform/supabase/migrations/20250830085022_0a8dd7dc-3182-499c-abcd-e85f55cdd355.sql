-- Delete all competitors for user john090780@gmail.com
DELETE FROM comp_competitors 
WHERE organization_id IN (
  SELECT o.id 
  FROM organizations o
  JOIN teams t ON t.organization_id = o.id  
  JOIN team_members tm ON tm.team_id = t.id
  WHERE tm.user_id = 'john090780@gmail.com'
);