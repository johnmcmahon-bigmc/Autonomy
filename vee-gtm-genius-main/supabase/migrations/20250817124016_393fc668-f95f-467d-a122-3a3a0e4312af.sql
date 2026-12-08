-- Create table for executive summaries only
CREATE TABLE public.executive_summaries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  launch_id UUID NOT NULL,
  productboard_release_id TEXT,
  features_hash TEXT NOT NULL,
  data JSONB NOT NULL,
  generated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.executive_summaries ENABLE ROW LEVEL SECURITY;

-- Create policies for executive summaries
CREATE POLICY "Users can view executive summaries for their launches" 
ON public.executive_summaries 
FOR SELECT 
USING (EXISTS (
  SELECT 1
  FROM ((launches l
    JOIN products pr ON (pr.id = l.product_id))
    JOIN portfolios p ON (p.id = pr.portfolio_id))
    JOIN team_members tm ON (tm.team_id = p.team_id)
  WHERE l.id = executive_summaries.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can create executive summaries for their launches" 
ON public.executive_summaries 
FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1
  FROM ((launches l
    JOIN products pr ON (pr.id = l.product_id))
    JOIN portfolios p ON (p.id = pr.portfolio_id))
    JOIN team_members tm ON (tm.team_id = p.team_id)
  WHERE l.id = executive_summaries.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can update executive summaries for their launches" 
ON public.executive_summaries 
FOR UPDATE 
USING (EXISTS (
  SELECT 1
  FROM ((launches l
    JOIN products pr ON (pr.id = l.product_id))
    JOIN portfolios p ON (p.id = pr.portfolio_id))
    JOIN team_members tm ON (tm.team_id = p.team_id)
  WHERE l.id = executive_summaries.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can delete executive summaries for their launches" 
ON public.executive_summaries 
FOR DELETE 
USING (EXISTS (
  SELECT 1
  FROM ((launches l
    JOIN products pr ON (pr.id = l.product_id))
    JOIN portfolios p ON (p.id = pr.portfolio_id))
    JOIN team_members tm ON (tm.team_id = p.team_id)
  WHERE l.id = executive_summaries.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
));

-- Add trigger for updated_at
CREATE TRIGGER update_executive_summaries_updated_at
  BEFORE UPDATE ON public.executive_summaries
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();