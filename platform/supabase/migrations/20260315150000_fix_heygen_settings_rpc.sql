-- RPC: read HeyGen org settings without relying on session-local RLS config
CREATE OR REPLACE FUNCTION public.get_heygen_org_settings(
  p_user_id        text,
  p_organization_id uuid
)
RETURNS SETOF public.heygen_org_settings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM team_members tm
    JOIN teams t ON t.id = tm.team_id
    WHERE t.organization_id = p_organization_id
      AND tm.user_id = p_user_id
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
    SELECT * FROM public.heygen_org_settings
    WHERE organization_id = p_organization_id;
END;
$$;

-- Extend upsert to also stamp the integrations table so the grid shows Connected
CREATE OR REPLACE FUNCTION public.upsert_heygen_org_settings(
  p_user_id             text,
  p_organization_id     uuid,
  p_allowed_avatar_ids  text[],
  p_default_avatar_id   text    DEFAULT NULL,
  p_default_locale      text    DEFAULT 'en-GB',
  p_product_id          uuid    DEFAULT NULL
)
RETURNS heygen_org_settings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result_row public.heygen_org_settings;
BEGIN
  -- Auth check
  IF NOT EXISTS (
    SELECT 1 FROM team_members tm
    JOIN teams t ON t.id = tm.team_id
    WHERE t.organization_id = p_organization_id
      AND tm.user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'User does not have access to this organization';
  END IF;

  -- Upsert HeyGen settings
  INSERT INTO public.heygen_org_settings (
    organization_id, allowed_avatar_ids, default_avatar_id, default_locale
  ) VALUES (
    p_organization_id, p_allowed_avatar_ids, p_default_avatar_id, p_default_locale
  )
  ON CONFLICT (organization_id) DO UPDATE SET
    allowed_avatar_ids = EXCLUDED.allowed_avatar_ids,
    default_avatar_id  = EXCLUDED.default_avatar_id,
    default_locale     = EXCLUDED.default_locale,
    updated_at         = now()
  RETURNING * INTO result_row;

  -- Also mark as connected in the shared integrations table so the grid
  -- can show it as active (requires product_id to be passed)
  IF p_product_id IS NOT NULL THEN
    INSERT INTO public.integrations (
      product_id, integration_type, account_name, connection_data
    ) VALUES (
      p_product_id,
      'heygen',
      'HeyGen',
      jsonb_build_object('connected_at', now()::text, 'api_validated', true)
    )
    ON CONFLICT (product_id, integration_type) DO UPDATE SET
      account_name    = 'HeyGen',
      connection_data = jsonb_build_object('connected_at', now()::text, 'api_validated', true),
      updated_at      = now();
  END IF;

  RETURN result_row;
END;
$$;
