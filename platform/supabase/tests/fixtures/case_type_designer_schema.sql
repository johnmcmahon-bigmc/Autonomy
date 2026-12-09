CREATE TABLE IF NOT EXISTS public.star_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  canvas_data jsonb NOT NULL DEFAULT '{"nodes":[],"edges":[]}'::jsonb
);
CREATE TABLE IF NOT EXISTS public.service_area_procedures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_area_id uuid NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  star_definition_id uuid NOT NULL REFERENCES public.star_definitions(id) ON DELETE CASCADE,
  procedure_key text NOT NULL,
  status text NOT NULL DEFAULT 'draft'
);
