-- list_products_for_user: SECURITY DEFINER RPC for the Products & Services
-- list page.
--
-- Why this exists: useProducts.reload() previously did
--   setRLSContext()  -> sets the Clerk GUC on connection X
--   from('team_members').select(...)
--   from('portfolios').select(...)
--   from('products').select(...)
--   from('profiles').select(...).in('id', ownerIds)
-- Each call is a separate HTTP request → PostgREST may grab a different
-- pooled connection for each one. When a query lands on a connection that
-- doesn't have the GUC set, get_current_clerk_user_id() returns NULL, every
-- RLS policy evaluates to false, and the call returns []. Symptom: a freshly
-- created product not appearing in the list until several refreshes happen
-- to land all the queries on the same connection.
--
-- Doing the whole join in one SECURITY DEFINER function eliminates the
-- pooled-connection dependency entirely — same pattern as
-- get_integrations_for_product, create_product_for_team, etc.
--
-- Returns a single JSONB blob with two keys:
--   teams    : [{ id, name }, ...]
--   products : [{ id, name, description, team_id, portfolio_id, type,
--                 category, status, gtm_hq_enabled, owner_id, owner,
--                 created_at }, ...]
-- where `owner` is null or { id, display_name, email, avatar_url }.

CREATE OR REPLACE FUNCTION public.list_products_for_user(p_user_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
STABLE
AS $$
DECLARE
  v_result jsonb;
BEGIN
  IF p_user_id IS NULL OR p_user_id = '' THEN
    RAISE EXCEPTION 'Authentication required: p_user_id must be provided';
  END IF;

  WITH user_team_ids AS (
    SELECT DISTINCT tm.team_id
      FROM public.team_members tm
     WHERE tm.user_id = p_user_id
  ),
  user_teams AS (
    SELECT t.id, t.name
      FROM public.teams t
      JOIN user_team_ids uti ON uti.team_id = t.id
  ),
  user_portfolios AS (
    SELECT pf.id, pf.team_id
      FROM public.portfolios pf
      JOIN user_team_ids uti ON uti.team_id = pf.team_id
  ),
  user_products AS (
    SELECT pr.id,
           pr.name,
           pr.description,
           COALESCE(pr.team_id, upf.team_id) AS team_id,
           pr.portfolio_id,
           pr.type,
           pr.category,
           pr.status,
           pr.gtm_hq_enabled,
           pr.owner_id,
           pr.created_at
      FROM public.products pr
      LEFT JOIN user_portfolios upf ON upf.id = pr.portfolio_id
     WHERE pr.team_id IN (SELECT team_id FROM user_team_ids)
        OR pr.portfolio_id IN (SELECT id FROM user_portfolios)
  )
  SELECT jsonb_build_object(
    'teams', COALESCE(
      (SELECT jsonb_agg(jsonb_build_object('id', id, 'name', name) ORDER BY name)
         FROM user_teams),
      '[]'::jsonb
    ),
    'products', COALESCE(
      (SELECT jsonb_agg(
        jsonb_build_object(
          'id',             up.id,
          'name',           up.name,
          'description',    up.description,
          'team_id',        up.team_id,
          'portfolio_id',   up.portfolio_id,
          'type',           up.type,
          'category',       up.category,
          'status',         up.status,
          'gtm_hq_enabled', up.gtm_hq_enabled,
          'owner_id',       up.owner_id,
          'created_at',     up.created_at,
          'owner',          (
            SELECT jsonb_build_object(
              'id',           pf.id,
              'display_name', pf.full_name,
              'email',        pf.email,
              'avatar_url',   pf.avatar_url
            )
              FROM public.profiles pf
             WHERE pf.id = up.owner_id
          )
        ) ORDER BY up.created_at DESC
      )
      FROM user_products up),
      '[]'::jsonb
    )
  ) INTO v_result;

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.list_products_for_user(text) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
