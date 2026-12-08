-- A Service Preview must be runnable before its Procedure is promoted live.
--
-- Generated Service Procedures are deliberately created with their backing
-- star_definitions row disabled (create_service_area_procedure sets enabled=false).
-- The Preview discovery RPC added in 20260810150000 incorrectly reused the
-- live STAR enablement gate (`sd.enabled = true`), so an otherwise valid,
-- immutable Preview release resolved to zero resident capabilities.
--
-- Preview authority comes from the immutable release manifest and its pinned
-- Resident Experience contract, not from the mutable live/enabled flag on the
-- backing STAR. Live discovery remains unchanged and continues to enforce its
-- normal live/discoverable safety boundary.

CREATE OR REPLACE FUNCTION public.list_preview_resident_capabilities(
  p_service_area_id uuid,
  p_service_id uuid,
  p_release_id uuid,
  p_procedure_id uuid,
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
SET search_path = public
AS $$
DECLARE
  v_release public.autonomy_service_releases%ROWTYPE;
  v_channel text := COALESCE(NULLIF(btrim(p_channel), ''), 'web');
BEGIN
  IF p_user_id IS NULL OR btrim(p_user_id) = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;

  SELECT release.*
  INTO v_release
  FROM public.autonomy_service_releases release
  WHERE release.id = p_release_id
    AND release.service_id = p_service_id
    AND release.service_area_id = p_service_area_id
    AND release.status IN ('preview', 'published');

  IF v_release.id IS NULL THEN
    RAISE EXCEPTION 'Preview release not found for this Service'
      USING ERRCODE = '42704';
  END IF;

  IF NOT public.autonomy_user_is_org_member(p_user_id, v_release.organization_id) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation'
      USING ERRCODE = '42501';
  END IF;

  IF jsonb_typeof(COALESCE(v_release.manifest -> 'procedures', '[]'::jsonb)) <> 'array' THEN
    RAISE EXCEPTION 'Preview release has an invalid Procedure manifest'
      USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  WITH pinned AS (
    SELECT procedure_item.value AS manifest_procedure
    FROM jsonb_array_elements(COALESCE(v_release.manifest -> 'procedures', '[]'::jsonb)) procedure_item(value)
  )
  SELECT
    -- The runtime key carries the immutable release pin through every turn.
    format('preview:%s:%s', v_release.id, sap.procedure_key)::text AS procedure_key,
    sap.resident_label,
    sap.resident_description,
    sap.icon_key,
    COALESCE(sap.featured, false) AS featured,
    COALESCE(sap.sort_order, 100) AS sort_order,
    COALESCE(sap.supported_channels, ARRAY['web']::text[]) AS supported_channels,
    COALESCE(sap.intent_examples, ARRAY[]::text[]) AS intent_examples,
    pic.id AS contract_id,
    pic.version AS contract_version,
    jsonb_build_object(
      'name', sd.name,
      'description', sd.description,
      -- Exposed for diagnostics only. A Preview is intentionally permitted to
      -- run while this is false; live discovery remains responsible for the
      -- production enablement boundary.
      'enabled', sd.enabled
    ) AS star_definition
  FROM pinned
  JOIN public.service_area_procedures sap
    ON sap.id::text = pinned.manifest_procedure ->> 'serviceProcedureId'
   AND sap.service_area_id = p_service_area_id
  JOIN public.star_definitions sd
    ON sd.id = sap.star_definition_id
  JOIN public.procedure_invocation_contracts pic
    ON pic.id::text = pinned.manifest_procedure #>> '{publishedResidentContract,id}'
   AND pic.service_area_procedure_id = sap.id
  WHERE (p_procedure_id IS NULL OR sap.id = p_procedure_id)
    AND COALESCE(sap.supported_channels, ARRAY['web']::text[]) @> ARRAY[v_channel]::text[]
  ORDER BY
    CASE WHEN COALESCE((pinned.manifest_procedure ->> 'primary')::boolean, false) THEN 0 ELSE 1 END,
    COALESCE((pinned.manifest_procedure ->> 'displayOrder')::integer, sap.sort_order, 100),
    sap.procedure_key;
END;
$$;

REVOKE ALL ON FUNCTION public.list_preview_resident_capabilities(uuid, uuid, uuid, uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_preview_resident_capabilities(uuid, uuid, uuid, uuid, text, text)
  TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
