-- Products & Services redesign — adds the columns the new screen and the
-- GTM HQ product switcher need.
--
-- All columns are either NOT NULL with a DEFAULT or nullable, so existing
-- bootstrap inserts (`bootstrap_workspace`, `ensure_workspace_for_user_clerk`,
-- and the original product seed code) keep working unchanged.
--
-- RLS policies on `products` (defined in 20250730065125_fix_rls_policies_clerk_auth_v3.sql)
-- gate by portfolio→team_members membership and don't reference any columns,
-- so they're untouched by this migration.

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS type text NOT NULL DEFAULT 'product'
    CHECK (type IN ('product','service')),
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active','draft')),
  ADD COLUMN IF NOT EXISTS gtm_hq_enabled boolean NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS products_owner_id_idx ON public.products(owner_id);
CREATE INDEX IF NOT EXISTS products_type_idx ON public.products(type);
