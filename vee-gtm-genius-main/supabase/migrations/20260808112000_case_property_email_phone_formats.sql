-- Service Authoring v2 / Slice E
-- First-class Email and Phone case-property formats plus shared server-side
-- validation. Existing case data is not migrated or rewritten.

CREATE OR REPLACE FUNCTION public.normalise_case_properties(
  p_case_type_version_id uuid,
  p_properties jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_schema jsonb;
  v_property jsonb;
  v_result jsonb := COALESCE(p_properties, '{}'::jsonb);
  v_key text;
  v_type text;
  v_value jsonb;
  v_text text;
BEGIN
  SELECT schema INTO v_schema
  FROM public.case_type_versions
  WHERE id = p_case_type_version_id;

  IF v_schema IS NULL THEN
    RAISE EXCEPTION 'Case type version not found';
  END IF;
  IF jsonb_typeof(v_result) <> 'object' THEN
    RAISE EXCEPTION 'Case properties must be a JSON object';
  END IF;

  FOR v_property IN
    SELECT value FROM jsonb_array_elements(COALESCE(v_schema -> 'properties', '[]'::jsonb))
  LOOP
    v_key := v_property ->> 'key';
    v_type := lower(COALESCE(v_property ->> 'dataType', 'short_text'));
    v_value := v_result -> v_key;

    -- Email and phone preserve the user's entered representation except for
    -- surrounding whitespace. We never invent a country code or region.
    IF v_type IN ('email', 'phone')
       AND v_value IS NOT NULL
       AND jsonb_typeof(v_value) = 'string' THEN
      v_text := trim(v_value #>> '{}');
      v_result := jsonb_set(v_result, ARRAY[v_key], to_jsonb(v_text), true);
    END IF;
  END LOOP;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_case_properties(
  p_case_type_version_id uuid,
  p_properties jsonb
)
RETURNS void
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_schema jsonb;
  v_property jsonb;
  v_key text;
  v_label text;
  v_type text;
  v_pattern text;
  v_message text;
  v_value jsonb;
  v_text text;
  v_digits text;
BEGIN
  SELECT schema INTO v_schema
  FROM public.case_type_versions
  WHERE id = p_case_type_version_id;

  IF v_schema IS NULL THEN
    RAISE EXCEPTION 'Case type version not found';
  END IF;
  IF jsonb_typeof(COALESCE(p_properties, '{}'::jsonb)) <> 'object' THEN
    RAISE EXCEPTION 'Case properties must be a JSON object';
  END IF;

  FOR v_property IN
    SELECT value FROM jsonb_array_elements(COALESCE(v_schema -> 'properties', '[]'::jsonb))
  LOOP
    v_key := v_property ->> 'key';
    v_label := COALESCE(NULLIF(v_property ->> 'label', ''), v_key);
    v_type := lower(COALESCE(v_property ->> 'dataType', 'short_text'));
    v_pattern := NULLIF(v_property ->> 'pattern', '');
    v_message := NULLIF(v_property ->> 'validationMessage', '');
    v_value := COALESCE(p_properties, '{}'::jsonb) -> v_key;

    IF COALESCE((v_property ->> 'required')::boolean, false)
       AND (
         v_value IS NULL
         OR jsonb_typeof(v_value) = 'null'
         OR (jsonb_typeof(v_value) = 'string' AND trim(v_value #>> '{}') = '')
         OR (jsonb_typeof(v_value) = 'array' AND jsonb_array_length(v_value) = 0)
       ) THEN
      RAISE EXCEPTION '% is required for this case type', v_label;
    END IF;

    IF v_value IS NULL OR jsonb_typeof(v_value) = 'null' THEN
      CONTINUE;
    END IF;

    -- New type constraints apply only to the new Email and Phone property
    -- formats. Existing reference/location/evidence property representations
    -- keep their historical semantics and are deliberately not coerced here.
    IF v_type IN ('email','phone') AND jsonb_typeof(v_value) <> 'string' THEN
      RAISE EXCEPTION '% must be text', v_label;
    END IF;

    IF jsonb_typeof(v_value) = 'string' THEN
      v_text := trim(v_value #>> '{}');

      IF v_type = 'email'
         AND v_text !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN
        RAISE EXCEPTION '%', COALESCE(v_message, format('%s must be a valid email address', v_label));
      END IF;

      IF v_type = 'phone' THEN
        v_digits := regexp_replace(v_text, '[^0-9]', '', 'g');
        IF v_text !~ '^\+?[0-9][0-9 ()\.\-]*[0-9]$'
           OR length(v_digits) < 7
           OR length(v_digits) > 15
           OR length(v_text) - length(replace(v_text, '+', '')) > 1
           OR (position('+' in v_text) > 1) THEN
          RAISE EXCEPTION '%', COALESCE(v_message, format('%s must be a valid phone number', v_label));
        END IF;
      END IF;

      IF v_pattern IS NOT NULL AND v_text !~ v_pattern THEN
        RAISE EXCEPTION '%', COALESCE(v_message, format('%s does not match the required format', v_label));
      END IF;
    ELSIF v_pattern IS NOT NULL THEN
      RAISE EXCEPTION '%', COALESCE(v_message, format('%s does not match the required format', v_label));
    END IF;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_case_type_definition(
  p_schema jsonb,
  p_status_model jsonb,
  p_sla_model jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_errors text[] := '{}';
  v_keys text[];
  v_status_keys text[];
  v_property jsonb;
  v_transition jsonb;
  v_type text;
  v_pattern text;
BEGIN
  IF jsonb_typeof(COALESCE(p_schema -> 'properties', '[]'::jsonb)) <> 'array' THEN
    v_errors := array_append(v_errors, 'schema.properties must be an array');
  END IF;

  SELECT array_agg(value ->> 'key') INTO v_keys
  FROM jsonb_array_elements(COALESCE(p_schema -> 'properties', '[]'::jsonb));
  IF EXISTS (SELECT 1 FROM unnest(COALESCE(v_keys, '{}')) k WHERE trim(COALESCE(k, '')) = '') THEN
    v_errors := array_append(v_errors, 'Every property requires an immutable key');
  END IF;
  IF cardinality(COALESCE(v_keys, '{}')) <> cardinality(ARRAY(SELECT DISTINCT unnest(COALESCE(v_keys, '{}')))) THEN
    v_errors := array_append(v_errors, 'Property keys must be unique');
  END IF;

  FOR v_property IN
    SELECT value FROM jsonb_array_elements(COALESCE(p_schema -> 'properties', '[]'::jsonb))
  LOOP
    v_type := lower(COALESCE(v_property ->> 'dataType', ''));
    IF v_type NOT IN (
      'short_text','long_text','email','phone','integer','decimal','currency','boolean','date','datetime','duration',
      'single_select','multi_select','party_reference','organisation_reference','location','case_reference',
      'external_reference','evidence_reference','user','team','computed'
    ) THEN
      v_errors := array_append(v_errors, format('Unsupported property type for %s: %s', COALESCE(v_property ->> 'key', '?'), v_type));
    END IF;

    v_pattern := NULLIF(v_property ->> 'pattern', '');
    IF v_pattern IS NOT NULL THEN
      BEGIN
        PERFORM '' ~ v_pattern;
      EXCEPTION WHEN invalid_regular_expression THEN
        v_errors := array_append(v_errors, format('Invalid validation pattern for %s', COALESCE(v_property ->> 'key', '?')));
      END;
    END IF;
  END LOOP;

  SELECT array_agg(value ->> 'key') INTO v_status_keys
  FROM jsonb_array_elements(COALESCE(p_status_model -> 'statuses', '[]'::jsonb));
  IF cardinality(COALESCE(v_status_keys, '{}')) = 0 THEN
    v_errors := array_append(v_errors, 'At least one case status is required');
  END IF;
  IF NOT COALESCE(p_status_model ->> 'initialStatus', '') = ANY(COALESCE(v_status_keys, '{}')) THEN
    v_errors := array_append(v_errors, 'initialStatus must match a configured status');
  END IF;

  FOR v_transition IN
    SELECT value FROM jsonb_array_elements(COALESCE(p_status_model -> 'transitions', '[]'::jsonb))
  LOOP
    IF NOT COALESCE(v_transition ->> 'from', '') = ANY(COALESCE(v_status_keys, '{}'))
       OR NOT COALESCE(v_transition ->> 'to', '') = ANY(COALESCE(v_status_keys, '{}')) THEN
      v_errors := array_append(v_errors, 'Every transition must reference configured from/to statuses');
    END IF;
  END LOOP;

  IF jsonb_typeof(COALESCE(p_sla_model -> 'deadlines', '[]'::jsonb)) <> 'array' THEN
    v_errors := array_append(v_errors, 'sla_model.deadlines must be an array');
  END IF;

  RETURN jsonb_build_object('valid', cardinality(v_errors) = 0, 'errors', to_jsonb(v_errors));
END;
$$;

-- Apply the same canonical normalisation and validation to every persistence
-- route: staff UI RPCs, autonomy-cases connector writes, Procedure-created cases
-- and direct service-role writes. This avoids duplicated edge/UI rule sets.
CREATE OR REPLACE FUNCTION public.enforce_service_case_property_formats()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.properties := public.normalise_case_properties(NEW.case_type_version_id, COALESCE(NEW.properties, '{}'::jsonb));
  PERFORM public.validate_case_properties(NEW.case_type_version_id, NEW.properties);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_service_case_property_formats ON public.service_cases;
CREATE TRIGGER enforce_service_case_property_formats
BEFORE INSERT OR UPDATE OF properties, case_type_version_id
ON public.service_cases
FOR EACH ROW
EXECUTE FUNCTION public.enforce_service_case_property_formats();

-- JSON Schema projection for integrations/agent contracts that consume case
-- property definitions. Existing raw case-type schema remains backward compatible.
CREATE OR REPLACE FUNCTION public.case_type_schema_json_schema(p_schema jsonb)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_property jsonb;
  v_key text;
  v_type text;
  v_json_type text;
  v_item jsonb;
  v_properties jsonb := '{}'::jsonb;
  v_required jsonb := '[]'::jsonb;
BEGIN
  FOR v_property IN
    SELECT value FROM jsonb_array_elements(COALESCE(p_schema -> 'properties', '[]'::jsonb))
  LOOP
    v_key := v_property ->> 'key';
    v_type := lower(COALESCE(v_property ->> 'dataType', 'short_text'));
    v_json_type := CASE
      WHEN v_type = 'integer' THEN 'integer'
      WHEN v_type IN ('decimal','currency') THEN 'number'
      WHEN v_type = 'boolean' THEN 'boolean'
      WHEN v_type = 'multi_select' THEN 'array'
      ELSE 'string'
    END;
    v_item := jsonb_build_object('type', v_json_type);
    IF v_type = 'multi_select' THEN v_item := v_item || jsonb_build_object('items', jsonb_build_object('type','string')); END IF;
    IF v_type = 'email' THEN v_item := v_item || jsonb_build_object('format','email'); END IF;
    IF v_type = 'date' THEN v_item := v_item || jsonb_build_object('format','date'); END IF;
    IF v_type = 'datetime' THEN v_item := v_item || jsonb_build_object('format','date-time'); END IF;
    IF NULLIF(v_property ->> 'pattern','') IS NOT NULL THEN v_item := v_item || jsonb_build_object('pattern', v_property ->> 'pattern'); END IF;
    IF jsonb_typeof(v_property -> 'allowedValues') = 'array' THEN v_item := v_item || jsonb_build_object('enum', v_property -> 'allowedValues'); END IF;
    IF NULLIF(v_property ->> 'description','') IS NOT NULL THEN v_item := v_item || jsonb_build_object('description', v_property ->> 'description'); END IF;
    v_properties := v_properties || jsonb_build_object(v_key, v_item);
    IF COALESCE((v_property ->> 'required')::boolean, false) THEN v_required := v_required || to_jsonb(v_key); END IF;
  END LOOP;
  RETURN jsonb_build_object('type','object','properties',v_properties,'required',v_required,'additionalProperties',true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.normalise_case_properties(uuid, jsonb) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.validate_case_properties(uuid, jsonb) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.case_type_schema_json_schema(jsonb) TO anon, authenticated, service_role;

COMMENT ON FUNCTION public.validate_case_properties(uuid, jsonb) IS
  'Authoritative case-property validator for required values, Email, Phone and optional regex Pattern constraints.';
COMMENT ON FUNCTION public.normalise_case_properties(uuid, jsonb) IS
  'Trims Email/Phone display values without case-folding or inventing a country code.';
COMMENT ON FUNCTION public.case_type_schema_json_schema(jsonb) IS
  'Projects case-type property metadata into JSON Schema, including format=email and custom pattern.';

NOTIFY pgrst, 'reload schema';
