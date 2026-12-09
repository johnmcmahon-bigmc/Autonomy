-- Drop existing constraint on launches.source_system
ALTER TABLE public.launches DROP CONSTRAINT IF EXISTS launches_source_system_check;

-- Add new constraint that includes 'prodpad'
ALTER TABLE public.launches ADD CONSTRAINT launches_source_system_check 
CHECK (source_system IN ('linear', 'productboard', 'prodpad', 'manual'));