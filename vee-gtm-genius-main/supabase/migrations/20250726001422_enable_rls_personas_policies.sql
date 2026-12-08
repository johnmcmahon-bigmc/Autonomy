-- Enable RLS on personas table and create policies
ALTER TABLE public.personas ENABLE ROW LEVEL SECURITY;

-- Create policies for personas table
CREATE POLICY "Users can view personas for their products" 
ON public.personas 
FOR SELECT 
USING (EXISTS (
  SELECT 1 
  FROM products pr 
  JOIN portfolios p ON p.id = pr.portfolio_id 
  JOIN team_members tm ON tm.team_id = p.team_id 
  WHERE pr.id = personas.product_id AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can create personas for their products" 
ON public.personas 
FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1 
  FROM products pr 
  JOIN portfolios p ON p.id = pr.portfolio_id 
  JOIN team_members tm ON tm.team_id = p.team_id 
  WHERE pr.id = personas.product_id AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can update personas for their products" 
ON public.personas 
FOR UPDATE 
USING (EXISTS (
  SELECT 1 
  FROM products pr 
  JOIN portfolios p ON p.id = pr.portfolio_id 
  JOIN team_members tm ON tm.team_id = p.team_id 
  WHERE pr.id = personas.product_id AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can delete personas for their products" 
ON public.personas 
FOR DELETE 
USING (EXISTS (
  SELECT 1 
  FROM products pr 
  JOIN portfolios p ON p.id = pr.portfolio_id 
  JOIN team_members tm ON tm.team_id = p.team_id 
  WHERE pr.id = personas.product_id AND tm.user_id = get_current_clerk_user_id()
));