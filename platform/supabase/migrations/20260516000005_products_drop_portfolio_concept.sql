-- Drops the "portfolio" concept from the products UX layer.
--
-- Portfolio was an extra hierarchy level (team → portfolio → product) that we
-- no longer want surfaced anywhere — products and services are the primary
-- container. The portfolios table stays around because the workspace
-- bootstrap RPCs (`bootstrap_workspace`, `ensure_workspace_for_user_clerk`)
-- still create a default portfolio when seeding a new account, and other
-- legacy code paths read it. Future work can drop the table entirely.
--
-- This migration moves products to be team-scoped directly:
--   - adds products.team_id (nullable initially, backfilled from portfolios)
--   - drops the NOT NULL on products.portfolio_id so new inserts can omit it
--   - adds RLS policies that gate by team_id, alongside the existing
--     portfolio-based policies (Postgres OR's policies for the same command,
--     so legacy rows that have portfolio_id but no team_id still pass).

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS team_id uuid REFERENCES public.teams(id) ON DELETE CASCADE;

-- Backfill team_id from the linked portfolio.
UPDATE public.products p
SET team_id = pf.team_id
FROM public.portfolios pf
WHERE p.portfolio_id = pf.id
  AND p.team_id IS NULL;

-- Allow new products to be created without a portfolio.
ALTER TABLE public.products
  ALTER COLUMN portfolio_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS products_team_id_idx ON public.products(team_id);

-- Add team-scoped RLS policies. These are additive — the existing
-- portfolio-scoped policies (created in 20250730065125) remain in place so
-- bootstrap-seeded rows that still have portfolio_id continue to be
-- accessible. New inserts can satisfy either policy.

CREATE POLICY "Users can view products for their teams" ON public.products
FOR SELECT USING (
  team_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.team_members tm
    WHERE tm.team_id = products.team_id
      AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can create products for their teams" ON public.products
FOR INSERT WITH CHECK (
  team_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.team_members tm
    WHERE tm.team_id = products.team_id
      AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can update products for their teams" ON public.products
FOR UPDATE USING (
  team_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.team_members tm
    WHERE tm.team_id = products.team_id
      AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can delete products for their teams" ON public.products
FOR DELETE USING (
  team_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.team_members tm
    WHERE tm.team_id = products.team_id
      AND tm.user_id = get_current_clerk_user_id()
  )
);
