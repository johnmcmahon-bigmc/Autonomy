UPDATE public.autonomy_service_generation_runs
SET status = 'failed',
    error_message = 'The AI workspace credit limit was reached, so the Service Architect could not complete. Raise the workspace limit and generate again.',
    completed_at = COALESCE(completed_at, now())
WHERE status = 'running' AND created_at < now() - interval '5 minutes';