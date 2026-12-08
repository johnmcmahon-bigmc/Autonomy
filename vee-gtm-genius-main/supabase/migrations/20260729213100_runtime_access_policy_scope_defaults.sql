-- PRD 06 supports inherited defaults at organisation and service-area level.
-- The initial table check accidentally required a connector, dataset or
-- capability whenever service_area_id was present. Remove that restriction so
-- a service-area default can be published and overridden by more specific
-- connector, dataset, capability or field policies.

ALTER TABLE public.runtime_capability_access_policies
  DROP CONSTRAINT IF EXISTS runtime_capability_access_policies_check;
