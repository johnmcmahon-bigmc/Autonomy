-- Service Authoring v2 deliberately has no target Resident Experience component
-- count. Remove readiness findings persisted by the legacy completeness rule so
-- old plans cannot continue to claim that (for example) eight interactions are
-- required after the rule has been retired.

CREATE OR REPLACE FUNCTION public._strip_legacy_resident_count_blockers(p_readiness jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_readiness IS NULL THEN NULL
    WHEN jsonb_typeof(p_readiness -> 'blocking') <> 'array' THEN p_readiness
    ELSE jsonb_set(
      p_readiness,
      '{blocking}',
      COALESCE((
        SELECT jsonb_agg(item)
        FROM jsonb_array_elements(p_readiness -> 'blocking') AS item
        WHERE NOT (
          COALESCE(item ->> 'code', '') = 'resident_journey_incomplete'
          OR lower(item::text) ~ 'at least [0-9]+ meaningful interactions'
          OR lower(item::text) LIKE '%minimum%resident%interaction%count%'
        )
      ), '[]'::jsonb),
      true
    )
  END;
$$;

UPDATE public.autonomy_services
SET
  readiness = public._strip_legacy_resident_count_blockers(readiness),
  setup_state = CASE
    WHEN setup_state #> '{servicePlan,readiness}' IS NULL THEN setup_state
    ELSE jsonb_set(
      setup_state,
      '{servicePlan,readiness}',
      public._strip_legacy_resident_count_blockers(setup_state #> '{servicePlan,readiness}'),
      true
    )
  END,
  updated_at = now()
WHERE
  COALESCE(readiness -> 'blocking', '[]'::jsonb) @> '[{"code":"resident_journey_incomplete"}]'::jsonb
  OR lower(COALESCE(readiness -> 'blocking', '[]'::jsonb)::text) ~ 'at least [0-9]+ meaningful interactions'
  OR lower(COALESCE(setup_state #> '{servicePlan,readiness,blocking}', '[]'::jsonb)::text) ~ 'at least [0-9]+ meaningful interactions'
  OR COALESCE(setup_state #> '{servicePlan,readiness,blocking}', '[]'::jsonb) @> '[{"code":"resident_journey_incomplete"}]'::jsonb;

DROP FUNCTION public._strip_legacy_resident_count_blockers(jsonb);
