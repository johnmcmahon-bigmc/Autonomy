-- Resident-facing capability catalogue metadata.
-- Procedures remain the executable unit; these fields control discovery and presentation.
ALTER TABLE public.service_area_procedures
  ADD COLUMN IF NOT EXISTS resident_label TEXT,
  ADD COLUMN IF NOT EXISTS resident_description TEXT,
  ADD COLUMN IF NOT EXISTS icon_key TEXT,
  ADD COLUMN IF NOT EXISTS discoverable BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS supported_channels TEXT[] NOT NULL DEFAULT ARRAY['web']::TEXT[],
  ADD COLUMN IF NOT EXISTS intent_examples TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS exclusion_examples TEXT[] NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS idx_service_area_procedures_resident_catalogue
  ON public.service_area_procedures(service_area_id, status, discoverable, featured, sort_order);

COMMENT ON COLUMN public.service_area_procedures.resident_label IS
  'Plain-English action label shown to residents. Falls back to the linked STAR name.';
COMMENT ON COLUMN public.service_area_procedures.discoverable IS
  'Whether the capability can be found through browse, search or suggestions.';
COMMENT ON COLUMN public.service_area_procedures.featured IS
  'Editorial signal for the small set of high-value opening shortcuts.';
COMMENT ON COLUMN public.service_area_procedures.intent_examples IS
  'Approved utterance examples used by bounded intent retrieval and evaluation.';
COMMENT ON COLUMN public.service_area_procedures.exclusion_examples IS
  'Approved near-miss examples that must not route to this procedure.';
