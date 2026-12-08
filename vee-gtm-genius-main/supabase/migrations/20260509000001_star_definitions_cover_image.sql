-- Adds nullable cover image so future 3D renders can drop in without
-- a refactor. Procedural gradients render whenever the column is null.
ALTER TABLE public.star_definitions
  ADD COLUMN IF NOT EXISTS cover_image_url TEXT DEFAULT NULL;
