-- Workspace branding columns on products.
--
-- Powers the Reporter node's Visualisation Engine: when generating charts and
-- HTML reports, the node reads these fields from the active product and
-- programmatically applies them to the rendered output (chart palette, email
-- header). Falls back to the Vee corp palette (#594CE8 / #323052) when unset.

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS brand_primary_hex TEXT,
  ADD COLUMN IF NOT EXISTS brand_secondary_hex TEXT,
  ADD COLUMN IF NOT EXISTS brand_logo_url TEXT;

COMMENT ON COLUMN public.products.brand_primary_hex IS
  'Workspace primary brand colour (hex, e.g. #594CE8). Used by the Reporter node for chart palettes and report headers.';
COMMENT ON COLUMN public.products.brand_secondary_hex IS
  'Workspace secondary brand colour (hex). Used as the second slot in chart palettes.';
COMMENT ON COLUMN public.products.brand_logo_url IS
  'Public URL of the workspace logo. Embedded in HTML reports.';
