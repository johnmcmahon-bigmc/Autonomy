-- Add sync_source column to hubspot_sync_logs
ALTER TABLE public.hubspot_sync_logs
  ADD COLUMN IF NOT EXISTS sync_source text DEFAULT 'manual';

-- Create pipeline_snapshot column for storing per-sync pipeline breakdown
ALTER TABLE public.hubspot_sync_logs
  ADD COLUMN IF NOT EXISTS pipeline_snapshot jsonb DEFAULT NULL;

-- Create RPC to fetch sync logs bypassing RLS (Clerk auth doesn't set auth.uid())
CREATE OR REPLACE FUNCTION public.get_hubspot_sync_logs(p_integration_id uuid)
RETURNS SETOF hubspot_sync_logs
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT *
  FROM public.hubspot_sync_logs
  WHERE integration_id = p_integration_id
  ORDER BY started_at DESC
  LIMIT 30;
$$;