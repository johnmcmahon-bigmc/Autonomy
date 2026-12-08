-- Add 'archived' as an allowed status for launches
ALTER TABLE public.launches 
DROP CONSTRAINT IF EXISTS launches_status_check;

ALTER TABLE public.launches 
ADD CONSTRAINT launches_status_check 
CHECK (status IN ('draft', 'locked', 'in_progress', 'completed', 'cancelled', 'archived'));