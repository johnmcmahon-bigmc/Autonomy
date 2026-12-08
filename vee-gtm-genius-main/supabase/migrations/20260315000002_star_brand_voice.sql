-- Add UK English brand voice flag to STAR definitions
ALTER TABLE star_definitions
  ADD COLUMN IF NOT EXISTS brand_voice_uk BOOLEAN NOT NULL DEFAULT false;
