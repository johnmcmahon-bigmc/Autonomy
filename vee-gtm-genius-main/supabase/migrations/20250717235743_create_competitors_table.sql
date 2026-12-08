-- Create competitors table for competitive intelligence
CREATE TABLE public.competitors (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  logo_url TEXT,
  description TEXT,
  website_url TEXT,
  product_id UUID NOT NULL,
  threat_score NUMERIC(3,1) CHECK (threat_score >= 0 AND threat_score <= 10),
  market_penetration NUMERIC(3,1) CHECK (market_penetration >= 0 AND market_penetration <= 10),
  functional_breadth NUMERIC(3,1) CHECK (functional_breadth >= 0 AND functional_breadth <= 10),
  ability_to_execute NUMERIC(3,1) CHECK (ability_to_execute >= 0 AND ability_to_execute <= 10),
  innovation_pace NUMERIC(3,1) CHECK (innovation_pace >= 0 AND innovation_pace <= 10),
  brand_strength NUMERIC(3,1) CHECK (brand_strength >= 0 AND brand_strength <= 10),
  tags TEXT[],
  category TEXT DEFAULT 'enterprise',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create personas table for buyer personas
CREATE TABLE public.personas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  company_size TEXT,
  industry TEXT,
  experience_years INTEGER,
  image_url TEXT,
  description TEXT,
  responsibilities TEXT[],
  pain_points TEXT[],
  goals TEXT[],
  preferred_channels TEXT[],
  product_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create value_propositions table
CREATE TABLE public.value_propositions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  tagline TEXT,
  description TEXT,
  gain_creators TEXT[],
  pain_relievers TEXT[],
  customer_gains TEXT[],
  customer_pains TEXT[],
  product_features TEXT[],
  product_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create messaging_frameworks table
CREATE TABLE public.messaging_frameworks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL DEFAULT 'Momentum Messaging',
  proposition_name TEXT,
  strapline TEXT,
  positioning_statement TEXT,
  nexus_statement TEXT,
  short_proposition TEXT,
  long_proposition TEXT,
  competitive_advantage TEXT[],
  value_pillars JSONB,
  target_personas UUID[],
  use_cases TEXT[],
  product_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create missions table for vision tracking
CREATE TABLE public.missions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  target_metric TEXT,
  target_value NUMERIC,
  current_value NUMERIC DEFAULT 0,
  completion_date DATE,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'off_track')),
  progress_percentage INTEGER DEFAULT 0 CHECK (progress_percentage >= 0 AND progress_percentage <= 100),
  product_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create gtm_roadmap table for GTM matrix/roadmap
CREATE TABLE public.gtm_roadmap (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  quarter TEXT NOT NULL,
  year INTEGER NOT NULL,
  motion_type TEXT NOT NULL CHECK (motion_type IN ('product_led_growth', 'direct_sales', 'partners_channel')),
  title TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'planned' CHECK (status IN ('planned', 'in_progress', 'completed', 'blocked')),
  key_activities TEXT[],
  success_metrics TEXT[],
  owner_id UUID,
  product_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create icp_data table for Ideal Customer Profile
CREATE TABLE public.icp_data (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID NOT NULL,
  firmographics JSONB, -- {industries: [], geographics: [], company_sizes: [], business_models: []}
  technographics JSONB, -- {crm: [], product: [], tools: []}
  buying_process JSONB, -- {funding_stage: [], pain_points: [], decision_criteria: []}
  psychographics JSONB, -- {culture: [], people_ops: []}
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security on all tables
ALTER TABLE public.competitors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.value_propositions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messaging_frameworks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gtm_roadmap ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.icp_data ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for team members access
CREATE POLICY "Team members can view competitors" ON public.competitors
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM products p
      JOIN portfolios port ON p.portfolio_id = port.id
      JOIN team_members tm ON port.team_id = tm.team_id
      WHERE p.id = competitors.product_id AND tm.user_id = auth.uid()
    )
  );

CREATE POLICY "Team members can create competitors" ON public.competitors
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Team members can update competitors" ON public.competitors
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM products p
      JOIN portfolios port ON p.portfolio_id = port.id
      JOIN team_members tm ON port.team_id = tm.team_id
      WHERE p.id = competitors.product_id AND tm.user_id = auth.uid()
    )
  );

-- Similar policies for other tables
CREATE POLICY "Team members can view personas" ON public.personas
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM products p
      JOIN portfolios port ON p.portfolio_id = port.id
      JOIN team_members tm ON port.team_id = tm.team_id
      WHERE p.id = personas.product_id AND tm.user_id = auth.uid()
    )
  );

CREATE POLICY "Team members can create personas" ON public.personas
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Team members can update personas" ON public.personas
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM products p
      JOIN portfolios port ON p.portfolio_id = port.id
      JOIN team_members tm ON port.team_id = tm.team_id
      WHERE p.id = personas.product_id AND tm.user_id = auth.uid()
    )
  );

-- Repeat similar patterns for other tables
CREATE POLICY "Team members can view value propositions" ON public.value_propositions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM products p
      JOIN portfolios port ON p.portfolio_id = port.id
      JOIN team_members tm ON port.team_id = tm.team_id
      WHERE p.id = value_propositions.product_id AND tm.user_id = auth.uid()
    )
  );

CREATE POLICY "Team members can create value propositions" ON public.value_propositions
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Team members can update value propositions" ON public.value_propositions
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM products p
      JOIN portfolios port ON p.portfolio_id = port.id
      JOIN team_members tm ON port.team_id = tm.team_id
      WHERE p.id = value_propositions.product_id AND tm.user_id = auth.uid()
    )
  );

-- Messaging frameworks policies
CREATE POLICY "Team members can view messaging frameworks" ON public.messaging_frameworks
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM products p
      JOIN portfolios port ON p.portfolio_id = port.id
      JOIN team_members tm ON port.team_id = tm.team_id
      WHERE p.id = messaging_frameworks.product_id AND tm.user_id = auth.uid()
    )
  );

CREATE POLICY "Team members can create messaging frameworks" ON public.messaging_frameworks
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Team members can update messaging frameworks" ON public.messaging_frameworks
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM products p
      JOIN portfolios port ON p.portfolio_id = port.id
      JOIN team_members tm ON port.team_id = tm.team_id
      WHERE p.id = messaging_frameworks.product_id AND tm.user_id = auth.uid()
    )
  );

-- Missions policies
CREATE POLICY "Team members can view missions" ON public.missions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM products p
      JOIN portfolios port ON p.portfolio_id = port.id
      JOIN team_members tm ON port.team_id = tm.team_id
      WHERE p.id = missions.product_id AND tm.user_id = auth.uid()
    )
  );

CREATE POLICY "Team members can create missions" ON public.missions
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Team members can update missions" ON public.missions
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM products p
      JOIN portfolios port ON p.portfolio_id = port.id
      JOIN team_members tm ON port.team_id = tm.team_id
      WHERE p.id = missions.product_id AND tm.user_id = auth.uid()
    )
  );

-- GTM roadmap policies
CREATE POLICY "Team members can view gtm roadmap" ON public.gtm_roadmap
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM products p
      JOIN portfolios port ON p.portfolio_id = port.id
      JOIN team_members tm ON port.team_id = tm.team_id
      WHERE p.id = gtm_roadmap.product_id AND tm.user_id = auth.uid()
    )
  );

CREATE POLICY "Team members can create gtm roadmap" ON public.gtm_roadmap
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Team members can update gtm roadmap" ON public.gtm_roadmap
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM products p
      JOIN portfolios port ON p.portfolio_id = port.id
      JOIN team_members tm ON port.team_id = tm.team_id
      WHERE p.id = gtm_roadmap.product_id AND tm.user_id = auth.uid()
    )
  );

-- ICP data policies
CREATE POLICY "Team members can view icp data" ON public.icp_data
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM products p
      JOIN portfolios port ON p.portfolio_id = port.id
      JOIN team_members tm ON port.team_id = tm.team_id
      WHERE p.id = icp_data.product_id AND tm.user_id = auth.uid()
    )
  );

CREATE POLICY "Team members can create icp data" ON public.icp_data
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Team members can update icp data" ON public.icp_data
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM products p
      JOIN portfolios port ON p.portfolio_id = port.id
      JOIN team_members tm ON port.team_id = tm.team_id
      WHERE p.id = icp_data.product_id AND tm.user_id = auth.uid()
    )
  );

-- Add triggers for updated_at columns
CREATE TRIGGER update_competitors_updated_at
  BEFORE UPDATE ON public.competitors
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_personas_updated_at
  BEFORE UPDATE ON public.personas
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_value_propositions_updated_at
  BEFORE UPDATE ON public.value_propositions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_messaging_frameworks_updated_at
  BEFORE UPDATE ON public.messaging_frameworks
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_missions_updated_at
  BEFORE UPDATE ON public.missions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_gtm_roadmap_updated_at
  BEFORE UPDATE ON public.gtm_roadmap
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_icp_data_updated_at
  BEFORE UPDATE ON public.icp_data
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();