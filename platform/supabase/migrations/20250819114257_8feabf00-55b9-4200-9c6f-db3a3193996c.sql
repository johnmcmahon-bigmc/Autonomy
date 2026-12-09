
-- Ensure RLS is enabled (safe if already enabled)
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- Clerk-aware policy: view teams you belong to via team_members
CREATE POLICY "Clerk users can view teams"
  ON public.teams
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.team_members tm
      WHERE tm.team_id = teams.id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- Clerk-aware policy: view portfolios for teams you belong to
CREATE POLICY "Clerk users can view portfolios"
  ON public.portfolios
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.team_members tm
      WHERE tm.team_id = portfolios.team_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- Clerk-aware policy: view products for portfolios on teams you belong to
CREATE POLICY "Clerk users can view products"
  ON public.products
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.portfolios p
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE p.id = products.portfolio_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );
