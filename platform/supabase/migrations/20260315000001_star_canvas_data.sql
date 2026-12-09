-- Add canvas_data column to persist React Flow node/edge layout
ALTER TABLE star_definitions ADD COLUMN IF NOT EXISTS canvas_data JSONB DEFAULT NULL;
