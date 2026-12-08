-- Create launch_release_items table to store normalized release items from all sources
CREATE TABLE public.launch_release_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  launch_id UUID NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('linear', 'productboard', 'prodpad')),
  source_id TEXT NOT NULL,
  source_identifier TEXT, -- For Linear identifier, Productboard feature ID, etc.
  title TEXT NOT NULL,
  description TEXT,
  status TEXT,
  priority TEXT,
  assignee_name TEXT,
  assignee_email TEXT,
  due_date DATE,
  estimate NUMERIC,
  url TEXT,
  team_name TEXT,
  labels TEXT[],
  raw_data JSONB, -- Store the complete raw data from source
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  synced_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.launch_release_items ENABLE ROW LEVEL SECURITY;

-- Create policies for launch_release_items
CREATE POLICY "Users can view launch_release_items for their launches" 
ON public.launch_release_items 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM launches l
  JOIN products pr ON pr.id = l.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE l.id = launch_release_items.launch_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can create launch_release_items for their launches" 
ON public.launch_release_items 
FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1 FROM launches l
  JOIN products pr ON pr.id = l.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE l.id = launch_release_items.launch_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can update launch_release_items for their launches" 
ON public.launch_release_items 
FOR UPDATE 
USING (EXISTS (
  SELECT 1 FROM launches l
  JOIN products pr ON pr.id = l.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE l.id = launch_release_items.launch_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can delete launch_release_items for their launches" 
ON public.launch_release_items 
FOR DELETE 
USING (EXISTS (
  SELECT 1 FROM launches l
  JOIN products pr ON pr.id = l.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE l.id = launch_release_items.launch_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- Service role can manage all
CREATE POLICY "Service role can manage launch_release_items" 
ON public.launch_release_items 
FOR ALL 
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

-- Create indexes for better performance
CREATE INDEX idx_launch_release_items_launch_id ON public.launch_release_items(launch_id);
CREATE INDEX idx_launch_release_items_source ON public.launch_release_items(source_type, source_id);
CREATE INDEX idx_launch_release_items_synced_at ON public.launch_release_items(synced_at);

-- Create unique constraint to prevent duplicates
CREATE UNIQUE INDEX idx_launch_release_items_unique 
ON public.launch_release_items(launch_id, source_type, source_id);

-- Add trigger for updated_at
CREATE TRIGGER update_launch_release_items_updated_at
BEFORE UPDATE ON public.launch_release_items
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();