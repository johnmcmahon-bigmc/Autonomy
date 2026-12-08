-- Create table for organization-level HeyGen settings
CREATE TABLE public.heygen_org_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID NOT NULL,
  allowed_avatar_ids TEXT[] NOT NULL DEFAULT '{}',
  default_avatar_id TEXT,
  default_locale TEXT NOT NULL DEFAULT 'en-GB',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(organization_id)
);

-- Enable RLS
ALTER TABLE public.heygen_org_settings ENABLE ROW LEVEL SECURITY;

-- Create policies for organization members
CREATE POLICY "Users can view heygen_org_settings for their organization"
  ON public.heygen_org_settings
  FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM team_members tm
    JOIN teams t ON t.id = tm.team_id
    WHERE t.organization_id = heygen_org_settings.organization_id
    AND tm.user_id = get_current_clerk_user_id()
  ));

CREATE POLICY "Users can insert heygen_org_settings for their organization"
  ON public.heygen_org_settings
  FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM team_members tm
    JOIN teams t ON t.id = tm.team_id
    WHERE t.organization_id = heygen_org_settings.organization_id
    AND tm.user_id = get_current_clerk_user_id()
  ));

CREATE POLICY "Users can update heygen_org_settings for their organization"
  ON public.heygen_org_settings
  FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM team_members tm
    JOIN teams t ON t.id = tm.team_id
    WHERE t.organization_id = heygen_org_settings.organization_id
    AND tm.user_id = get_current_clerk_user_id()
  ));

-- Create RPC function for upserting settings
CREATE OR REPLACE FUNCTION public.upsert_heygen_org_settings(
  p_user_id TEXT,
  p_organization_id UUID,
  p_allowed_avatar_ids TEXT[],
  p_default_avatar_id TEXT DEFAULT NULL,
  p_default_locale TEXT DEFAULT 'en-GB'
) RETURNS heygen_org_settings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  result_row public.heygen_org_settings;
BEGIN
  -- Set RLS context
  PERFORM set_config('app.current_user_id', p_user_id, true);
  
  -- Upsert the settings
  INSERT INTO public.heygen_org_settings (
    organization_id,
    allowed_avatar_ids,
    default_avatar_id,
    default_locale
  ) VALUES (
    p_organization_id,
    p_allowed_avatar_ids,
    p_default_avatar_id,
    p_default_locale
  )
  ON CONFLICT (organization_id)
  DO UPDATE SET
    allowed_avatar_ids = EXCLUDED.allowed_avatar_ids,
    default_avatar_id = EXCLUDED.default_avatar_id,
    default_locale = EXCLUDED.default_locale,
    updated_at = now()
  RETURNING * INTO result_row;
  
  RETURN result_row;
END;
$$;

-- Add trigger for updated_at
CREATE TRIGGER update_heygen_org_settings_updated_at
  BEFORE UPDATE ON public.heygen_org_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();