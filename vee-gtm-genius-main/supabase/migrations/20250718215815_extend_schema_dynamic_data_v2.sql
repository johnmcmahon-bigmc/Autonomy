-- Phase 1: Extend schema for dynamic data management (corrected)

-- Add document storage bucket for file uploads
INSERT INTO storage.buckets (id, name, public) 
VALUES ('documents', 'documents', true)
ON CONFLICT (id) DO NOTHING;

-- Create storage policies for document uploads
CREATE POLICY "Users can upload documents to their team's folders" 
ON storage.objects 
FOR INSERT 
WITH CHECK (
  bucket_id = 'documents' AND 
  auth.uid() IS NOT NULL AND
  -- Ensure users can only upload to folders they have access to
  (storage.foldername(name))[1] IN (
    SELECT p.id::text 
    FROM products p
    JOIN portfolios port ON p.portfolio_id = port.id
    JOIN team_members tm ON port.team_id = tm.team_id
    WHERE tm.user_id = auth.uid()
  )
);

CREATE POLICY "Users can view documents from their teams" 
ON storage.objects 
FOR SELECT 
USING (
  bucket_id = 'documents' AND
  (storage.foldername(name))[1] IN (
    SELECT p.id::text 
    FROM products p
    JOIN portfolios port ON p.portfolio_id = port.id
    JOIN team_members tm ON port.team_id = tm.team_id
    WHERE tm.user_id = auth.uid()
  )
);

CREATE POLICY "Users can update documents from their teams" 
ON storage.objects 
FOR UPDATE 
USING (
  bucket_id = 'documents' AND
  (storage.foldername(name))[1] IN (
    SELECT p.id::text 
    FROM products p
    JOIN portfolios port ON p.portfolio_id = port.id
    JOIN team_members tm ON port.team_id = tm.team_id
    WHERE tm.user_id = auth.uid()
  )
);

CREATE POLICY "Users can delete documents from their teams" 
ON storage.objects 
FOR DELETE 
USING (
  bucket_id = 'documents' AND
  (storage.foldername(name))[1] IN (
    SELECT p.id::text 
    FROM products p
    JOIN portfolios port ON p.portfolio_id = port.id
    JOIN team_members tm ON port.team_id = tm.team_id
    WHERE tm.user_id = auth.uid()
  )
);

-- Extend documents table with better metadata and categorization
ALTER TABLE documents ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'general';
ALTER TABLE documents ADD COLUMN IF NOT EXISTS source_type TEXT DEFAULT 'manual'; -- manual, integration, web_scrape
ALTER TABLE documents ADD COLUMN IF NOT EXISTS source_id TEXT; -- for integration sources
ALTER TABLE documents ADD COLUMN IF NOT EXISTS tags TEXT[];
ALTER TABLE documents ADD COLUMN IF NOT EXISTS file_size BIGINT;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS processing_status TEXT DEFAULT 'pending'; -- pending, processing, completed, failed

-- Update documents policies to allow team members to update
CREATE POLICY "Team members can update documents" 
ON documents 
FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 
    FROM products p
    JOIN portfolios port ON p.portfolio_id = port.id
    JOIN team_members tm ON port.team_id = tm.team_id
    WHERE p.id = documents.product_id AND tm.user_id = auth.uid()
  )
);

CREATE POLICY "Team members can delete documents" 
ON documents 
FOR DELETE 
USING (
  EXISTS (
    SELECT 1 
    FROM products p
    JOIN portfolios port ON p.portfolio_id = port.id
    JOIN team_members tm ON port.team_id = tm.team_id
    WHERE p.id = documents.product_id AND tm.user_id = auth.uid()
  )
);

-- Create ontology tables for standardized data mapping
CREATE TABLE public.data_ontology (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL, -- sales, devops, product_feedback, product_roadmap, product_marketing, customer_enablement, sales_enablement
  subcategory TEXT,
  field_name TEXT NOT NULL,
  field_type TEXT NOT NULL, -- string, number, array, object, date
  description TEXT,
  placeholder_key TEXT UNIQUE NOT NULL, -- e.g., {{buyer_personas}}, {{competitor_analysis}}
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on ontology table
ALTER TABLE public.data_ontology ENABLE ROW LEVEL SECURITY;

-- Allow all authenticated users to read ontology (it's shared across organizations)
CREATE POLICY "All users can view ontology" 
ON public.data_ontology 
FOR SELECT 
USING (true);

-- Create integration sources tracking table
CREATE TABLE public.integration_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  integration_type TEXT NOT NULL, -- hubspot, notion, linear
  source_identifier TEXT NOT NULL, -- external ID from the source system
  source_name TEXT,
  source_url TEXT,
  last_synced_at TIMESTAMP WITH TIME ZONE,
  sync_status TEXT DEFAULT 'active', -- active, paused, error
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(product_id, integration_type, source_identifier)
);

-- Enable RLS on integration sources
ALTER TABLE public.integration_sources ENABLE ROW LEVEL SECURITY;

-- Integration sources policies
CREATE POLICY "Team members can view integration sources" 
ON public.integration_sources 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 
    FROM products p
    JOIN portfolios port ON p.portfolio_id = port.id
    JOIN team_members tm ON port.team_id = tm.team_id
    WHERE p.id = integration_sources.product_id AND tm.user_id = auth.uid()
  )
);

CREATE POLICY "Team members can create integration sources" 
ON public.integration_sources 
FOR INSERT 
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Team members can update integration sources" 
ON public.integration_sources 
FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 
    FROM products p
    JOIN portfolios port ON p.portfolio_id = port.id
    JOIN team_members tm ON port.team_id = tm.team_id
    WHERE p.id = integration_sources.product_id AND tm.user_id = auth.uid()
  )
);

CREATE POLICY "Team members can delete integration sources" 
ON public.integration_sources 
FOR DELETE 
USING (
  EXISTS (
    SELECT 1 
    FROM products p
    JOIN portfolios port ON p.portfolio_id = port.id
    JOIN team_members tm ON port.team_id = tm.team_id
    WHERE p.id = integration_sources.product_id AND tm.user_id = auth.uid()
  )
);

-- Add missing DELETE policies for existing tables (skip UPDATE policies that already exist)
DO $$
BEGIN
  -- Check if delete policy for personas exists
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'personas' AND policyname = 'Team members can delete personas') THEN
    CREATE POLICY "Team members can delete personas" 
    ON personas 
    FOR DELETE 
    USING (
      EXISTS (
        SELECT 1 
        FROM products p
        JOIN portfolios port ON p.portfolio_id = port.id
        JOIN team_members tm ON port.team_id = tm.team_id
        WHERE p.id = personas.product_id AND tm.user_id = auth.uid()
      )
    );
  END IF;

  -- Check if delete policy for competitors exists
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'competitors' AND policyname = 'Team members can delete competitors') THEN
    CREATE POLICY "Team members can delete competitors" 
    ON competitors 
    FOR DELETE 
    USING (
      EXISTS (
        SELECT 1 
        FROM products p
        JOIN portfolios port ON p.portfolio_id = port.id
        JOIN team_members tm ON port.team_id = tm.team_id
        WHERE p.id = competitors.product_id AND tm.user_id = auth.uid()
      )
    );
  END IF;
END
$$;

-- Add update triggers for new tables
CREATE TRIGGER update_integration_sources_updated_at
BEFORE UPDATE ON public.integration_sources
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_data_ontology_updated_at
BEFORE UPDATE ON public.data_ontology
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert initial ontology data for common placeholders
INSERT INTO public.data_ontology (category, subcategory, field_name, field_type, description, placeholder_key) VALUES
-- Sales Category
('sales', 'personas', 'buyer_personas', 'array', 'List of target buyer personas', '{{buyer_personas}}'),
('sales', 'personas', 'decision_makers', 'array', 'Key decision makers in target accounts', '{{decision_makers}}'),
('sales', 'process', 'sales_stages', 'array', 'Current sales pipeline stages', '{{sales_stages}}'),
('sales', 'process', 'avg_deal_size', 'number', 'Average deal size', '{{avg_deal_size}}'),
('sales', 'competitive', 'top_competitors', 'array', 'Main competitive threats', '{{top_competitors}}'),
('sales', 'competitive', 'win_loss_reasons', 'array', 'Common win/loss reasons', '{{win_loss_reasons}}'),

-- Product Feedback Category
('product_feedback', 'issues', 'top_user_issues', 'array', 'Most reported user issues', '{{top_user_issues}}'),
('product_feedback', 'requests', 'feature_requests', 'array', 'Most requested features', '{{feature_requests}}'),
('product_feedback', 'satisfaction', 'nps_score', 'number', 'Net Promoter Score', '{{nps_score}}'),
('product_feedback', 'satisfaction', 'user_sentiment', 'string', 'Overall user sentiment', '{{user_sentiment}}'),

-- Product Roadmap Category
('product_roadmap', 'features', 'upcoming_features', 'array', 'Features in development', '{{upcoming_features}}'),
('product_roadmap', 'timeline', 'next_release_date', 'date', 'Next major release date', '{{next_release_date}}'),
('product_roadmap', 'priorities', 'development_priorities', 'array', 'Current development priorities', '{{development_priorities}}'),

-- DevOps Category
('devops', 'metrics', 'deployment_frequency', 'string', 'How often deployments happen', '{{deployment_frequency}}'),
('devops', 'metrics', 'lead_time', 'string', 'Average lead time for changes', '{{lead_time}}'),
('devops', 'issues', 'critical_bugs', 'array', 'Current critical issues', '{{critical_bugs}}'),

-- Product Marketing Category
('product_marketing', 'positioning', 'value_proposition', 'string', 'Core value proposition', '{{value_proposition}}'),
('product_marketing', 'positioning', 'key_differentiators', 'array', 'What sets us apart', '{{key_differentiators}}'),
('product_marketing', 'messaging', 'core_messages', 'array', 'Key marketing messages', '{{core_messages}}'),

-- Customer Enablement Category
('customer_enablement', 'content', 'help_docs', 'array', 'Available help documentation', '{{help_docs}}'),
('customer_enablement', 'content', 'training_materials', 'array', 'Customer training resources', '{{training_materials}}'),
('customer_enablement', 'support', 'common_questions', 'array', 'Frequently asked questions', '{{common_questions}}'),

-- Sales Enablement Category
('sales_enablement', 'content', 'sales_collateral', 'array', 'Available sales materials', '{{sales_collateral}}'),
('sales_enablement', 'content', 'case_studies', 'array', 'Customer success stories', '{{case_studies}}'),
('sales_enablement', 'tools', 'sales_tools', 'array', 'Available sales tools', '{{sales_tools}}');