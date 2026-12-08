ALTER TABLE public.hubspot_deals 
  ADD COLUMN IF NOT EXISTS deal_stage_label text,
  ADD COLUMN IF NOT EXISTS pipeline_label text;