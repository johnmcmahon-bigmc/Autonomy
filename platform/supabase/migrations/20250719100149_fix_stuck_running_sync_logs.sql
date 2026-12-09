-- Clean up stuck running sync logs and mark them as failed
UPDATE hubspot_sync_logs 
SET status = 'failed', 
    completed_at = now(), 
    error_message = 'Sync terminated - stuck in running state'
WHERE status = 'running' 
  AND started_at < now() - interval '10 minutes';