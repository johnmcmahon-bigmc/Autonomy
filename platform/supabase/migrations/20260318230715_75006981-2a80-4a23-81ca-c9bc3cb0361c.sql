-- Fix create_star_definition: use p_user_id parameter directly instead of
-- get_current_clerk_user_id() which is transaction-local and always NULL
-- in a separate REST call.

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

  -- Verify user belongs to the organization
  IF NOT EXISTS (
    SELECT 1 FROM public.team_members tm
    JOIN public.teams t ON t.id = tm.team_id
    WHERE t.organization_id = p_organization_id
      AND tm.user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'Access denied: user is not a member of this organization';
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