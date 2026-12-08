-- Only expose resident capabilities that can actually be started.
-- A live/discoverable Procedure without a published invocation contract is an
-- authoring readiness gap, not a runnable resident option.

CREATE OR REPLACE FUNCTION public.list_runnable_resident_capabilities(
  p_service_area_id uuid,
  p_channel text,
  p_user_id text
)
RETURNS TABLE(
  procedure_key text,
  resident_label text,
  resident_description text,
  icon_key text,
  featured boolean,
  sort_order integer,
  supported_channels text[],
  intent_examples text[],
  contract_id uuid,
  contract_version integer,
  star_definition jsonb
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_organization_id uuid;
BEGIN
  IF p_user_id IS NULL OR btrim(p_user_id) = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;

  SELECT sa.organization_id
    INTO v_organization_id
  FROM public.service_areas sa
  WHERE sa.id = p_service_area_id;

  IF v_organization_id IS NULL THEN
    RETURN;
  END IF;

  IF NOT public.autonomy_user_is_org_member(p_user_id, v_organization_id) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT
      sap.procedure_key,
      sap.resident_label,
      sap.resident_description,
      sap.icon_key,
      sap.featured,
      sap.sort_order,
      COALESCE(sap.supported_channels, ARRAY['web']::text[]),
      COALESCE(sap.intent_examples, ARRAY[]::text[]),
      contract.id AS contract_id,
      contract.version AS contract_version,
      CASE WHEN sd.id IS NULL THEN NULL ELSE jsonb_build_object(
        'name', sd.name,
        'description', sd.description,
        'enabled', sd.enabled
      ) END AS star_definition
    FROM public.service_area_procedures sap
    JOIN LATERAL (
      SELECT pic.id, pic.version
      FROM public.procedure_invocation_contracts pic
      WHERE pic.service_area_procedure_id = sap.id
        AND pic.status = 'published'
      ORDER BY pic.version DESC
      LIMIT 1
    ) contract ON true
    JOIN public.star_definitions sd
      ON sd.id = sap.star_definition_id
     AND sd.enabled = true
    WHERE sap.service_area_id = p_service_area_id
      AND sap.status = 'live'
      AND sap.discoverable = true
      AND COALESCE(sap.supported_channels, ARRAY['web']::text[]) @> ARRAY[COALESCE(NULLIF(p_channel, ''), 'web')]::text[]
    ORDER BY sap.featured DESC, sap.sort_order ASC, sap.procedure_key ASC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.list_runnable_resident_capabilities(uuid, text, text)
  TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
