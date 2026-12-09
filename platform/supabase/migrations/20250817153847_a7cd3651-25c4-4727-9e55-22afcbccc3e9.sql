-- Fix launches.source_id to use proper Productboard release IDs
UPDATE launches 
SET source_id = pr.productboard_id
FROM productboard_releases pr
WHERE launches.source_system = 'productboard' 
  AND (pr.id::text LIKE launches.source_id || '%' OR pr.productboard_id = launches.source_id)