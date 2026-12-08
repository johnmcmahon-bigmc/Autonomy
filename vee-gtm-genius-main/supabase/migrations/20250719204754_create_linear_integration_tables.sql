-- Create Linear integration tables
CREATE TABLE linear_teams (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id UUID NOT NULL,
  linear_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  key TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE linear_projects (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id UUID NOT NULL,
  linear_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT,
  start_date DATE,
  target_date DATE,
  completed_at TIMESTAMP WITH TIME ZONE,
  team_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE linear_releases (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id UUID NOT NULL,
  linear_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT,
  start_date DATE,
  target_date DATE,
  released_at TIMESTAMP WITH TIME ZONE,
  project_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE linear_issues (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id UUID NOT NULL,
  linear_id TEXT NOT NULL UNIQUE,
  number INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT,
  priority INTEGER,
  estimate NUMERIC,
  team_id TEXT,
  project_id TEXT,
  release_id TEXT,
  assignee_name TEXT,
  assignee_email TEXT,
  creator_name TEXT,
  labels TEXT[],
  url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  linear_created_at TIMESTAMP WITH TIME ZONE,
  linear_updated_at TIMESTAMP WITH TIME ZONE
);

CREATE TABLE linear_sync_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id UUID NOT NULL,
  sync_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'running',
  records_processed INTEGER DEFAULT 0,
  records_created INTEGER DEFAULT 0,
  records_updated INTEGER DEFAULT 0,
  error_message TEXT,
  started_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE linear_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE linear_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE linear_releases ENABLE ROW LEVEL SECURITY;
ALTER TABLE linear_issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE linear_sync_logs ENABLE ROW LEVEL SECURITY;

-- Create policies for user access to their Linear data
CREATE POLICY "Users can view linear_teams for their integrations"
ON linear_teams FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM integrations i
    JOIN products pr ON pr.id = i.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE i.id = linear_teams.integration_id 
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can view linear_projects for their integrations"
ON linear_projects FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM integrations i
    JOIN products pr ON pr.id = i.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE i.id = linear_projects.integration_id 
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can view linear_releases for their integrations"
ON linear_releases FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM integrations i
    JOIN products pr ON pr.id = i.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE i.id = linear_releases.integration_id 
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can view linear_issues for their integrations"
ON linear_issues FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM integrations i
    JOIN products pr ON pr.id = i.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE i.id = linear_issues.integration_id 
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can view linear_sync_logs for their integrations"
ON linear_sync_logs FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM integrations i
    JOIN products pr ON pr.id = i.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE i.id = linear_sync_logs.integration_id 
    AND tm.user_id = auth.uid()::text
  )
);

-- Service role policies for edge functions
CREATE POLICY "Service role can manage linear_teams"
ON linear_teams FOR ALL 
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role can manage linear_projects"
ON linear_projects FOR ALL 
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role can manage linear_releases"
ON linear_releases FOR ALL 
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role can manage linear_issues"
ON linear_issues FOR ALL 
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role can manage linear_sync_logs"
ON linear_sync_logs FOR ALL 
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');