-- Create pods table for product sub-areas
CREATE TABLE public.pods (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  product_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.pods ENABLE ROW LEVEL SECURITY;

-- Create policies for pods access
CREATE POLICY "Team members can view pods" 
ON public.pods 
FOR SELECT 
USING (EXISTS (
  SELECT 1
  FROM products p
  JOIN portfolios port ON p.portfolio_id = port.id
  JOIN team_members tm ON port.team_id = tm.team_id
  WHERE p.id = pods.product_id AND tm.user_id = auth.uid()
));

CREATE POLICY "Team members can create pods" 
ON public.pods 
FOR INSERT 
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Team members can update pods" 
ON public.pods 
FOR UPDATE 
USING (EXISTS (
  SELECT 1
  FROM products p
  JOIN portfolios port ON p.portfolio_id = port.id
  JOIN team_members tm ON port.team_id = tm.team_id
  WHERE p.id = pods.product_id AND tm.user_id = auth.uid()
));

CREATE POLICY "Team members can delete pods" 
ON public.pods 
FOR DELETE 
USING (EXISTS (
  SELECT 1
  FROM products p
  JOIN portfolios port ON p.portfolio_id = port.id
  JOIN team_members tm ON port.team_id = tm.team_id
  WHERE p.id = pods.product_id AND tm.user_id = auth.uid()
));

-- Add trigger for automatic timestamp updates
CREATE TRIGGER update_pods_updated_at
BEFORE UPDATE ON public.pods
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();