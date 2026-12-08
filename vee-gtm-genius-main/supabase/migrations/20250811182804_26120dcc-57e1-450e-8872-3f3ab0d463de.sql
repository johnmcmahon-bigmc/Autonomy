BEGIN;

-- RLS policies for value_pillars
-- Ensure RLS is enabled (safe if already enabled)
ALTER TABLE public.value_pillars ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any to avoid duplicates
DROP POLICY IF EXISTS "Service role can manage value_pillars" ON public.value_pillars;
DROP POLICY IF EXISTS "Users can view value_pillars for their products" ON public.value_pillars;
DROP POLICY IF EXISTS "Users can insert value_pillars for their products" ON public.value_pillars;
DROP POLICY IF EXISTS "Users can update value_pillars for their products" ON public.value_pillars;
DROP POLICY IF EXISTS "Users can delete value_pillars for their products" ON public.value_pillars;

-- Service role full access
CREATE POLICY "Service role can manage value_pillars" ON public.value_pillars
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Helper condition: pillar belongs to a product the user is a member of
-- Implemented inline via EXISTS

-- SELECT
CREATE POLICY "Users can view value_pillars for their products" ON public.value_pillars
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.pillars pi
      JOIN public.products pr ON pr.id = pi.product_id
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pi.id = value_pillars.pillar_id
        AND tm.user_id = get_current_clerk_user_id()
    )
  );

-- INSERT
CREATE POLICY "Users can insert value_pillars for their products" ON public.value_pillars
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.pillars pi
      JOIN public.products pr ON pr.id = pi.product_id
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pi.id = value_pillars.pillar_id
        AND tm.user_id = get_current_clerk_user_id()
    )
  );

-- UPDATE
CREATE POLICY "Users can update value_pillars for their products" ON public.value_pillars
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1
      FROM public.pillars pi
      JOIN public.products pr ON pr.id = pi.product_id
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pi.id = value_pillars.pillar_id
        AND tm.user_id = get_current_clerk_user_id()
    )
  );

-- DELETE
CREATE POLICY "Users can delete value_pillars for their products" ON public.value_pillars
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1
      FROM public.pillars pi
      JOIN public.products pr ON pr.id = pi.product_id
      JOIN public.portfolios p ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pi.id = value_pillars.pillar_id
        AND tm.user_id = get_current_clerk_user_id()
    )
  );

COMMIT;