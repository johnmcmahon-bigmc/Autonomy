-- Ensure RLS is enabled on integrations
ALTER TABLE public.integrations ENABLE ROW LEVEL SECURITY;

-- Drop existing user-facing policies that rely on auth.uid()
DROP POLICY IF EXISTS "Users can view integrations for their products" ON public.integrations;
DROP POLICY IF EXISTS "Users can insert integrations for their products" ON public.integrations;
DROP POLICY IF EXISTS "Users can update integrations for their products" ON public.integrations;
DROP POLICY IF EXISTS "Users can delete integrations for their products" ON public.integrations;

-- Recreate policies using get_current_clerk_user_id() to align with app RLS context
CREATE POLICY "Users can view integrations for their products"
ON public.integrations
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM public.products pr
    JOIN public.portfolios p ON p.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = integrations.product_id
      AND tm.user_id = public.get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can insert integrations for their products"
ON public.integrations
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.products pr
    JOIN public.portfolios p ON p.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = integrations.product_id
      AND tm.user_id = public.get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can update integrations for their products"
ON public.integrations
FOR UPDATE
USING (
  EXISTS (
    SELECT 1
    FROM public.products pr
    JOIN public.portfolios p ON p.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = integrations.product_id
      AND tm.user_id = public.get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can delete integrations for their products"
ON public.integrations
FOR DELETE
USING (
  EXISTS (
    SELECT 1
    FROM public.products pr
    JOIN public.portfolios p ON p.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = integrations.product_id
      AND tm.user_id = public.get_current_clerk_user_id()
  )
);
