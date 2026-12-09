-- Clean up duplicate organizations, keeping only the original ones
-- Keep: IEG4 (ce121148-7da0-4494-88cd-7ae0353e9c2a) and Apple (c4eb7f6e-ffb2-4eff-9f67-dd662c48626a)

-- Delete products from duplicate organizations
DELETE FROM public.products 
WHERE portfolio_id IN (
  SELECT p.id 
  FROM portfolios p
  JOIN teams t ON t.id = p.team_id
  WHERE t.organization_id NOT IN (
    'ce121148-7da0-4494-88cd-7ae0353e9c2a', -- Original IEG4
    'c4eb7f6e-ffb2-4eff-9f67-dd662c48626a'  -- Original Apple
  )
);

-- Delete portfolios from duplicate organizations
DELETE FROM public.portfolios 
WHERE team_id IN (
  SELECT id FROM teams 
  WHERE organization_id NOT IN (
    'ce121148-7da0-4494-88cd-7ae0353e9c2a', -- Original IEG4
    'c4eb7f6e-ffb2-4eff-9f67-dd662c48626a'  -- Original Apple
  )
);

-- Delete team members from duplicate organizations
DELETE FROM public.team_members 
WHERE team_id IN (
  SELECT id FROM teams 
  WHERE organization_id NOT IN (
    'ce121148-7da0-4494-88cd-7ae0353e9c2a', -- Original IEG4
    'c4eb7f6e-ffb2-4eff-9f67-dd662c48626a'  -- Original Apple
  )
);

-- Delete duplicate teams
DELETE FROM public.teams 
WHERE organization_id NOT IN (
  'ce121148-7da0-4494-88cd-7ae0353e9c2a', -- Original IEG4
  'c4eb7f6e-ffb2-4eff-9f67-dd662c48626a'  -- Original Apple
);

-- Delete duplicate organizations
DELETE FROM public.organizations 
WHERE id NOT IN (
  'ce121148-7da0-4494-88cd-7ae0353e9c2a', -- Original IEG4
  'c4eb7f6e-ffb2-4eff-9f67-dd662c48626a'  -- Original Apple
);