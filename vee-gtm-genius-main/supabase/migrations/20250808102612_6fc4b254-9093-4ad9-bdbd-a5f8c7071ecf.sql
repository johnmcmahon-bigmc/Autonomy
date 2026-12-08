
-- Enforce only one vision and only one mission per product via partial unique indexes

-- One vision per product
CREATE UNIQUE INDEX IF NOT EXISTS unique_vision_per_product
  ON public.mission_elements (product_id)
  WHERE element_type = 'vision';

-- One mission per product
CREATE UNIQUE INDEX IF NOT EXISTS unique_mission_per_product
  ON public.mission_elements (product_id)
  WHERE element_type = 'mission';
