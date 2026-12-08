-- Enable RLS on organization tables
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE portfolios ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE pods ENABLE ROW LEVEL SECURITY;

-- Create policies for organizations (users can see orgs they belong to via team membership)
CREATE POLICY "Users can view organizations they belong to" 
ON organizations FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM teams t 
    JOIN team_members tm ON tm.team_id = t.id 
    WHERE t.organization_id = organizations.id 
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can create organizations" 
ON organizations FOR INSERT 
WITH CHECK (true);

-- Create policies for teams (users can see teams they belong to)
CREATE POLICY "Users can view teams they belong to" 
ON teams FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM team_members tm 
    WHERE tm.team_id = teams.id 
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can create teams" 
ON teams FOR INSERT 
WITH CHECK (true);

-- Create policies for portfolios (users can see portfolios for their teams)
CREATE POLICY "Users can view portfolios for their teams" 
ON portfolios FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM team_members tm 
    WHERE tm.team_id = portfolios.team_id 
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can create portfolios for their teams" 
ON portfolios FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM team_members tm 
    WHERE tm.team_id = portfolios.team_id 
    AND tm.user_id = auth.uid()::text
  )
);

-- Create policies for products (users can see products for portfolios they have access to)
CREATE POLICY "Users can view products for their portfolios" 
ON products FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM portfolios p
    JOIN team_members tm ON tm.team_id = p.team_id 
    WHERE p.id = products.portfolio_id 
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can create products for their portfolios" 
ON products FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM portfolios p
    JOIN team_members tm ON tm.team_id = p.team_id 
    WHERE p.id = products.portfolio_id 
    AND tm.user_id = auth.uid()::text
  )
);

-- Create policies for pods (users can see pods for products they have access to)
CREATE POLICY "Users can view pods for their products" 
ON pods FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id 
    WHERE pr.id = pods.product_id 
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can create pods for their products" 
ON pods FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id 
    WHERE pr.id = pods.product_id 
    AND tm.user_id = auth.uid()::text
  )
);