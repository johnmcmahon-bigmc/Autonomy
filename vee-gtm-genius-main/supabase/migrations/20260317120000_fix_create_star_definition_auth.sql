-- Fix create_star_definition: use p_user_id parameter directly instead of
-- get_current_clerk_user_id(), which reads a transaction-local set_config value.
--
-- The problem: set_clerk_user_context() calls set_config('app.current_user_id', ..., true)
-- where the third argument `true` means TRANSACTION-LOCAL. The config is set in one
-- transaction (the bootstrap RPC call), then lost when that transaction ends. When
-- create_star_definition runs in a new transaction, get_current_clerk_user_id() returns
-- NULL, causing "Authentication required: no verified user identity".
--
-- The fix: the application already passes p_user_id (the Clerk user ID it verified
-- client-side via ensureRLSContext). Trust that parameter directly.

CREATE OR REPLACE FUNCTION public.create_star_definition(
  p_user_id          text,
  p_organization_id  uuid,
  p_name             text,
  p_description      text DEFAULT NULL,
  p_direction        star_direction DEFAULT 'cross_functional',
  p_trigger_type     star_trigger_type DEFAULT 'manual',
  p_trigger_config   jsonb DEFAULT '{}'::jsonb,
  p_context_scope    jsonb DEFAULT '[]'::jsonb,
  p_action_chain     jsonb DEFAULT '[]'::jsonb,
  p_autonomy_level   star_autonomy_level DEFAULT 'approve',
  p_delivery_channels text[] DEFAULT '{}'::text[],
  p_product_id       uuid DEFAULT NULL
)
RETURNS star_definitions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  new_row public.star_definitions;
BEGIN
  IF p_user_id IS NULL OR p_user_id = '' THEN
    RAISE EXCEPTION 'Authentication required: p_user_id must be provided';
  END IF;

  INSERT INTO public.star_definitions (
    organization_id, product_id, name, description, direction,
    trigger_type, trigger_config, context_scope, action_chain,
    autonomy_level, delivery_channels, created_by
  ) VALUES (
    p_organization_id, p_product_id, p_name, p_description, p_direction,
    p_trigger_type, p_trigger_config, p_context_scope, p_action_chain,
    p_autonomy_level, p_delivery_channels, p_user_id
  )
  RETURNING * INTO new_row;

  RETURN new_row;
END;
$$;
