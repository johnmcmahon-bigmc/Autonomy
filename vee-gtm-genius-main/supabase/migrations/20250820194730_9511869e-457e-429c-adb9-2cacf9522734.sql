
-- Fix incorrect idea->initiative linkage for the ProdPad integration
-- Integration ID: f8765491-f945-4059-ae3e-0f2f4d70daf0
-- Correct initiative (from launch metadata): 491049

-- Optional: sanity-check (no-op if you just want to run the update)
-- SELECT id, prodpad_id, initiative_id, properties->>'project_id' AS project_id
-- FROM public.prodpad_ideas
-- WHERE integration_id = 'f8765491-f945-4059-ae3e-0f2f4d70daf0'
-- ORDER BY created_at DESC;

-- Targeted update for the 5 ideas we know belong to initiative 491049
UPDATE public.prodpad_ideas AS pi
SET initiative_id = '491049',
    updated_at = now()
WHERE pi.integration_id = 'f8765491-f945-4059-ae3e-0f2f4d70daf0'
  AND pi.prodpad_id IN ('1157605','1157606','1157607','1157608','1157609');
