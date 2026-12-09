-- set_clerk_user_context: revert to session-level (third arg = false).
--
-- An earlier security pass (20260309162907) flipped this to transaction-local
-- (third arg = true) to avoid RLS context bleeding across pooled connections.
-- The unintended effect: PostgREST opens a new transaction per HTTP request,
-- so the GUC set by `setRLSContext()` is gone by the time the next request
-- (a SELECT, an UPDATE) runs. `get_current_clerk_user_id()` then returns NULL
-- and every RLS policy on `products`, `portfolios`, etc. evaluates to false,
-- silently returning empty results.
--
-- Real symptom: useProducts.reload() returns [] even after a successful
-- create_product_for_team RPC, so the new product never shows up in the list.
--
-- Going back to session-level is the lowest-risk fix that matches what the
-- whole `setRLSContext + direct query` pattern in the codebase was designed
-- for. The proper long-term fix is to move RLS-protected reads to SECURITY
-- DEFINER RPCs (like create_product_for_team), but that's a 32-call-site
-- refactor — out of scope here.

CREATE OR REPLACE FUNCTION public.set_clerk_user_context(p_user_id text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM set_config('app.current_user_id', p_user_id, false);
END;
$$;

NOTIFY pgrst, 'reload schema';
