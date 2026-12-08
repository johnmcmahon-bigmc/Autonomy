-- Migration: Add from_library_id tracking column to star_definitions
-- Allows us to know which library template an agent was created from.

ALTER TABLE public.star_definitions
  ADD COLUMN IF NOT EXISTS from_library_id uuid REFERENCES public.star_library(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.star_definitions.from_library_id IS
  'References the star_library entry this agent was instantiated from via "Use Template". NULL for hand-crafted agents.';
