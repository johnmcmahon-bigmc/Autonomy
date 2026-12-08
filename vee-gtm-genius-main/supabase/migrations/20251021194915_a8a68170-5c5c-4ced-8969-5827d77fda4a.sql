-- Fix search_path for the timestamp update function (replace without dropping)
CREATE OR REPLACE FUNCTION update_comp_orchestrator_cache_timestamp()
RETURNS TRIGGER 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;