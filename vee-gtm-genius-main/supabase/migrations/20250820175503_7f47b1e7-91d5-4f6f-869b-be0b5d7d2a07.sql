-- Update existing ProdPad launches to use correct source_id
UPDATE public.launches 
SET source_id = (
  SELECT pi.prodpad_id 
  FROM public.integrations i
  JOIN public.prodpad_initiatives pi ON pi.integration_id = i.id
  WHERE i.product_id = launches.product_id 
    AND i.integration_type = 'prodpad'
    AND pi.id = launches.source_id::uuid
  LIMIT 1
),
metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object('prodpad_initiative_id', (
  SELECT pi.prodpad_id 
  FROM public.integrations i
  JOIN public.prodpad_initiatives pi ON pi.integration_id = i.id
  WHERE i.product_id = launches.product_id 
    AND i.integration_type = 'prodpad'
    AND pi.id = launches.source_id::uuid
  LIMIT 1
))
WHERE source_system = 'prodpad' 
  AND source_id IS NOT NULL 
  AND source_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';