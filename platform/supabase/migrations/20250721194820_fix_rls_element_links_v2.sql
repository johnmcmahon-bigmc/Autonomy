
-- Fix RLS policies for element_links to use get_current_clerk_user_id() instead of auth.uid()
-- This will resolve the 401 authorization errors when creating element links

-- Drop existing policies
DROP POLICY IF EXISTS "Users can create element links for their products" ON public.element_links;
DROP POLICY IF EXISTS "Users can view element links for their products" ON public.element_links;
DROP POLICY IF EXISTS "Users can update element links for their products" ON public.element_links;
DROP POLICY IF EXISTS "Users can delete element links for their products" ON public.element_links;

-- Create updated policies that use get_current_clerk_user_id() to match mission_elements policies
CREATE POLICY "Users can create element links for their products" 
ON public.element_links 
FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM (((mission_elements me
      JOIN products pr ON ((pr.id = me.product_id)))
      JOIN portfolios p ON ((p.id = pr.portfolio_id)))
      JOIN team_members tm ON ((tm.team_id = p.team_id)))
    WHERE ((me.id = element_links.parent_element_id) AND (tm.user_id = get_current_clerk_user_id()))
  )
);

CREATE POLICY "Users can view element links for their products" 
ON public.element_links 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1
    FROM (((mission_elements me
      JOIN products pr ON ((pr.id = me.product_id)))
      JOIN portfolios p ON ((p.id = pr.portfolio_id)))
      JOIN team_members tm ON ((tm.team_id = p.team_id)))
    WHERE ((me.id = element_links.parent_element_id) AND (tm.user_id = get_current_clerk_user_id()))
  )
);

CREATE POLICY "Users can update element links for their products" 
ON public.element_links 
FOR UPDATE 
USING (
  EXISTS (
    SELECT 1
    FROM (((mission_elements me
      JOIN products pr ON ((pr.id = me.product_id)))
      JOIN portfolios p ON ((p.id = pr.portfolio_id)))
      JOIN team_members tm ON ((tm.team_id = p.team_id)))
    WHERE ((me.id = element_links.parent_element_id) AND (tm.user_id = get_current_clerk_user_id()))
  )
);

CREATE POLICY "Users can delete element links for their products" 
ON public.element_links 
FOR DELETE 
USING (
  EXISTS (
    SELECT 1
    FROM (((mission_elements me
      JOIN products pr ON ((pr.id = me.product_id)))
      JOIN portfolios p ON ((p.id = pr.portfolio_id)))
      JOIN team_members tm ON ((tm.team_id = p.team_id)))
    WHERE ((me.id = element_links.parent_element_id) AND (tm.user_id = get_current_clerk_user_id()))
  )
);

-- Also fix narrative_updates policies to use get_current_clerk_user_id() for consistency
DROP POLICY IF EXISTS "Users can create narrative updates for their products" ON public.narrative_updates;
DROP POLICY IF EXISTS "Users can view narrative updates for their products" ON public.narrative_updates;

CREATE POLICY "Users can create narrative updates for their products" 
ON public.narrative_updates 
FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM (((mission_elements me
      JOIN products pr ON ((pr.id = me.product_id)))
      JOIN portfolios p ON ((p.id = pr.portfolio_id)))
      JOIN team_members tm ON ((tm.team_id = p.team_id)))
    WHERE ((me.id = narrative_updates.element_id) AND (tm.user_id = get_current_clerk_user_id()))
  )
);

CREATE POLICY "Users can view narrative updates for their products" 
ON public.narrative_updates 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1
    FROM (((mission_elements me
      JOIN products pr ON ((pr.id = me.product_id)))
      JOIN portfolios p ON ((p.id = pr.portfolio_id)))
      JOIN team_members tm ON ((tm.team_id = p.team_id)))
    WHERE ((me.id = narrative_updates.element_id) AND (tm.user_id = get_current_clerk_user_id()))
  )
);
