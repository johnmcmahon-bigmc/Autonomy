-- Add RLS policies to allow users to manage their own integrations

-- Allow users to insert integrations for their products
CREATE POLICY "Users can insert integrations for their products" 
ON public.integrations 
FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = integrations.product_id 
    AND tm.user_id = auth.uid()::text
  )
);

-- Allow users to update integrations for their products
CREATE POLICY "Users can update integrations for their products" 
ON public.integrations 
FOR UPDATE 
USING (
  EXISTS (
    SELECT 1
    FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = integrations.product_id 
    AND tm.user_id = auth.uid()::text
  )
);

-- Allow users to delete integrations for their products
CREATE POLICY "Users can delete integrations for their products" 
ON public.integrations 
FOR DELETE 
USING (
  EXISTS (
    SELECT 1
    FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = integrations.product_id 
    AND tm.user_id = auth.uid()::text
  )
);