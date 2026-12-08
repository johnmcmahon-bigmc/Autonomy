-- Fix create_star_definition: derive user_id from get_current_clerk_user_id() instead of parameter
CREATE OR REPLACE FUNCTION public.create_star_definition(
  p_user_id text,
  p_organization_id uuid,
  p_name text,
  p_description text DEFAULT NULL,
  p_direction star_direction DEFAULT 'cross_functional',
  p_trigger_type star_trigger_type DEFAULT 'manual',
  p_trigger_config jsonb DEFAULT '{}',
  p_context_scope jsonb DEFAULT '[]',
  p_action_chain jsonb DEFAULT '[]',
  p_autonomy_level star_autonomy_level DEFAULT 'approve',
  p_delivery_channels text[] DEFAULT '{}',
  p_product_id uuid DEFAULT NULL
)
RETURNS star_definitions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  new_row public.star_definitions;
  verified_user_id text;
BEGIN
  -- Ignore p_user_id parameter; derive from verified identity instead
  verified_user_id := public.get_current_clerk_user_id();
  
  IF verified_user_id IS NULL OR verified_user_id = '' THEN
    RAISE EXCEPTION 'Authentication required: no verified user identity';
  END IF;

  INSERT INTO public.star_definitions (
    organization_id, product_id, name, description, direction,
    trigger_type, trigger_config, context_scope, action_chain,
    autonomy_level, delivery_channels, created_by
  ) VALUES (
    p_organization_id, p_product_id, p_name, p_description, p_direction,
    p_trigger_type, p_trigger_config, p_context_scope, p_action_chain,
    p_autonomy_level, p_delivery_channels, verified_user_id
  )
  RETURNING * INTO new_row;

  RETURN new_row;
END;
$$;