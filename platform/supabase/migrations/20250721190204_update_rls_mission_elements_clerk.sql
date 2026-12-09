-- Update RLS policies for mission_elements to work with Clerk authentication
-- Drop existing policies
DROP POLICY IF EXISTS "Users can create mission elements for their products" ON public.mission_elements;
DROP POLICY IF EXISTS "Users can view mission elements for their products" ON public.mission_elements;
DROP POLICY IF EXISTS "Users can update mission elements for their products" ON public.mission_elements;
DROP POLICY IF EXISTS "Users can delete mission elements for their products" ON public.mission_elements;

-- Create updated policies that use get_current_clerk_user_id()
CREATE POLICY "Users can create mission elements for their products" 
ON public.mission_elements 
FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM ((products pr
      JOIN portfolios p ON ((p.id = pr.portfolio_id)))
      JOIN team_members tm ON ((tm.team_id = p.team_id)))
    WHERE ((pr.id = mission_elements.product_id) AND (tm.user_id = get_current_clerk_user_id()))
  )
);

CREATE POLICY "Users can view mission elements for their products" 
ON public.mission_elements 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1
    FROM ((products pr
      JOIN portfolios p ON ((p.id = pr.portfolio_id)))
      JOIN team_members tm ON ((tm.team_id = p.team_id)))
    WHERE ((pr.id = mission_elements.product_id) AND (tm.user_id = get_current_clerk_user_id()))
  )
);

CREATE POLICY "Users can update mission elements for their products" 
ON public.mission_elements 
FOR UPDATE 
USING (
  EXISTS (
    SELECT 1
    FROM ((products pr
      JOIN portfolios p ON ((p.id = pr.portfolio_id)))
      JOIN team_members tm ON ((tm.team_id = p.team_id)))
    WHERE ((pr.id = mission_elements.product_id) AND (tm.user_id = get_current_clerk_user_id()))
  )
);

CREATE POLICY "Users can delete mission elements for their products" 
ON public.mission_elements 
FOR DELETE 
USING (
  EXISTS (
    SELECT 1
    FROM ((products pr
      JOIN portfolios p ON ((p.id = pr.portfolio_id)))
      JOIN team_members tm ON ((tm.team_id = p.team_id)))
    WHERE ((pr.id = mission_elements.product_id) AND (tm.user_id = get_current_clerk_user_id()))
  )
);