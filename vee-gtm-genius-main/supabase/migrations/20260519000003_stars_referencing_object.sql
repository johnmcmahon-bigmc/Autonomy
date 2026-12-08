-- ─────────────────────────────────────────────────────────────────────────────
-- stars_referencing_object — reverse-lookup RPC for the GTM HQ
-- "Used by Agents" discoverability surface.
--
-- Given a VeeObjectKey, returns every star_definition whose canvas_data
-- contains either:
--   - a dataSourceNode reading that object (source='vee', primaryObject=key)
--   - a systemUpdateNode writing to that object (channel='vee', primaryObject=key)
--
-- The function relies on jsonb_path_query_array which is fast on indexed
-- jsonb columns. A GIN index on canvas_data is added below for sane perf.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS ix_star_definitions_canvas_data_gin
  ON public.star_definitions USING GIN (canvas_data jsonb_path_ops);

CREATE OR REPLACE FUNCTION public.stars_referencing_object(
  p_object_key TEXT,
  p_product_id UUID DEFAULT NULL
)
RETURNS TABLE (
  star_id UUID,
  star_name TEXT,
  organization_id UUID,
  product_id UUID,
  enabled BOOLEAN,
  trigger_type TEXT,
  reads BOOLEAN,
  writes BOOLEAN,
  last_execution_at TIMESTAMPTZ,
  last_execution_status TEXT
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH user_orgs AS (
    SELECT DISTINCT t.organization_id
    FROM public.team_members tm
    JOIN public.teams t ON t.id = tm.team_id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  ),
  matching AS (
    SELECT
      sd.id,
      sd.name,
      sd.organization_id,
      sd.product_id,
      sd.enabled,
      sd.trigger_type::text AS trigger_type,
      -- Reads: any dataSourceNode with source='vee' and matching primaryObject
      EXISTS (
        SELECT 1 FROM jsonb_array_elements(COALESCE(sd.canvas_data -> 'nodes', '[]'::jsonb)) AS n
        WHERE n ->> 'type' = 'dataSourceNode'
          AND LOWER(COALESCE(n -> 'data' ->> 'source', '')) = 'vee'
          AND (
            COALESCE(n -> 'data' -> 'veeQueryConfig' ->> 'object', '') = p_object_key
            OR COALESCE(n -> 'data' ->> 'primaryObject', '') = p_object_key
            OR COALESCE(n -> 'data' ->> 'objectType', '') = p_object_key
          )
      ) AS reads,
      -- Writes: any systemUpdateNode with channel='vee' and matching primaryObject
      EXISTS (
        SELECT 1 FROM jsonb_array_elements(COALESCE(sd.canvas_data -> 'nodes', '[]'::jsonb)) AS n
        WHERE n ->> 'type' = 'systemUpdateNode'
          AND LOWER(COALESCE(n -> 'data' ->> 'channel', '')) = 'vee'
          AND COALESCE(n -> 'data' ->> 'primaryObject', '') = p_object_key
      ) AS writes
    FROM public.star_definitions sd
    WHERE sd.organization_id IN (SELECT organization_id FROM user_orgs)
      AND (p_product_id IS NULL OR sd.product_id = p_product_id)
  )
  SELECT
    m.id AS star_id,
    m.name AS star_name,
    m.organization_id,
    m.product_id,
    m.enabled,
    m.trigger_type,
    m.reads,
    m.writes,
    (
      SELECT MAX(se.created_at)
      FROM public.star_executions se
      WHERE se.star_id = m.id
    ) AS last_execution_at,
    (
      SELECT se.status::text
      FROM public.star_executions se
      WHERE se.star_id = m.id
      ORDER BY se.created_at DESC
      LIMIT 1
    ) AS last_execution_status
  FROM matching m
  WHERE m.reads OR m.writes;
$$;

GRANT EXECUTE ON FUNCTION public.stars_referencing_object(TEXT, UUID) TO authenticated, anon;

COMMENT ON FUNCTION public.stars_referencing_object IS
  'Returns all stars in the caller''s organisation that read or write the given VeeObjectKey. Powers the GTM HQ Used by Agents panel.';
