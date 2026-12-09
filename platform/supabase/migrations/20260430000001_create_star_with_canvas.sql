-- ─────────────────────────────────────────────────────────────────────────
-- Fix: cloning a template from Discover dropped every node but Trigger and
-- Delivery.
--
-- The client called `create_star_definition` with `p_action_chain: []` and
-- then did a second `UPDATE ... SET canvas_data = agent.canvas_data`. In
-- practice the second write landed silently — but the editor's canvas
-- loader reads `canvas_data.nodes` first and only falls back to rebuilding
-- from `action_chain` when canvas_data is empty. On the first open after a
-- clone the canvas sometimes picked up the stub (trigger + delivery only)
-- rather than the library's full multi-node layout, and the two-phase
-- write opened a race window plus skipped the Phase C node-tier validator
-- (the direct UPDATE bypassed `validate_star_canvas`).
--
-- Fix: extend `create_star_definition` to accept `p_canvas_data` and
-- `p_from_library_id` so clone = single atomic INSERT. When a caller
-- passes canvas_data, run it through `validate_star_canvas` first so
-- template cloning respects node-tier entitlements just like save does.
-- ─────────────────────────────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.create_star_definition(
  text, uuid, text, text, public.star_direction, public.star_trigger_type,
  jsonb, jsonb, jsonb, public.star_autonomy_level, text[], uuid
);

CREATE FUNCTION public.create_star_definition(
  p_user_id           text,
  p_organization_id   uuid,
  p_name              text,
  p_description       text                       DEFAULT NULL,
  p_direction         public.star_direction      DEFAULT 'cross_functional',
  p_trigger_type      public.star_trigger_type   DEFAULT 'manual',
  p_trigger_config    jsonb                      DEFAULT '{}'::jsonb,
  p_context_scope     jsonb                      DEFAULT '[]'::jsonb,
  p_action_chain      jsonb                      DEFAULT '[]'::jsonb,
  p_autonomy_level    public.star_autonomy_level DEFAULT 'approve',
  p_delivery_channels text[]                     DEFAULT '{}'::text[],
  p_product_id        uuid                       DEFAULT NULL,
  p_canvas_data       jsonb                      DEFAULT NULL,
  p_from_library_id   uuid                       DEFAULT NULL
)
RETURNS public.star_definitions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_validation jsonb;
  new_row      public.star_definitions;
BEGIN
  IF p_user_id IS NULL OR p_user_id = '' THEN
    RAISE EXCEPTION 'Authentication required: p_user_id must be provided';
  END IF;

  -- Phase C: validate every node in the template against the caller's
  -- node-tier permissions. Mirrors the check in update_star_definition.
  IF p_canvas_data IS NOT NULL THEN
    v_validation := public.validate_star_canvas(p_user_id, p_organization_id, p_canvas_data);
    IF NOT (v_validation->>'ok')::boolean THEN
      RAISE EXCEPTION 'NODE_TIER_DENIED: %', v_validation::text
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  INSERT INTO public.star_definitions (
    organization_id, product_id, name, description, direction,
    trigger_type, trigger_config, context_scope, action_chain,
    autonomy_level, delivery_channels, created_by,
    canvas_data, from_library_id
  ) VALUES (
    p_organization_id, p_product_id, p_name, p_description, p_direction,
    p_trigger_type, p_trigger_config, p_context_scope, p_action_chain,
    p_autonomy_level, p_delivery_channels, p_user_id,
    p_canvas_data, p_from_library_id
  )
  RETURNING * INTO new_row;

  RETURN new_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_star_definition(
  text, uuid, text, text, public.star_direction, public.star_trigger_type,
  jsonb, jsonb, jsonb, public.star_autonomy_level, text[], uuid,
  jsonb, uuid
) TO anon, authenticated, service_role;
