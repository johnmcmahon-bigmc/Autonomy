-- Journey-level performance is derived only from real conversation_events emitted
-- by the resident runtime. No seed rows, synthetic samples or showcase values.

CREATE INDEX IF NOT EXISTS idx_conversation_events_task_type_created
  ON public.conversation_events(task_id, event_type, created_at);

CREATE OR REPLACE FUNCTION public.get_resident_journey_performance(
  p_service_area_id UUID,
  p_procedure_key TEXT,
  p_days INTEGER DEFAULT 30
)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
WITH bounds AS (
  SELECT
    GREATEST(1, LEAST(COALESCE(p_days, 30), 365))::INTEGER AS days,
    now() AS window_end,
    now() - make_interval(days => GREATEST(1, LEAST(COALESCE(p_days, 30), 365))) AS window_start
),
started AS (
  SELECT
    e.task_id,
    MIN(e.created_at) AS started_at
  FROM public.conversation_events e
  JOIN public.conversation_tasks t ON t.id = e.task_id
  JOIN public.conversation_sessions s ON s.id = t.session_id
  CROSS JOIN bounds b
  WHERE s.service_area_id = p_service_area_id
    AND t.procedure_key = p_procedure_key
    AND e.event_type = 'journey_started'
    AND e.created_at >= b.window_start
    AND e.created_at <= b.window_end
  GROUP BY e.task_id
),
task_rollup AS (
  SELECT
    st.task_id,
    st.started_at,
    MAX(e.created_at) FILTER (WHERE e.event_type = 'journey_completed') AS completed_at,
    COUNT(*) FILTER (WHERE e.event_type = 'interaction_presented')::INTEGER AS interactions,
    COUNT(*) FILTER (WHERE e.event_type = 'fact_resolved')::INTEGER AS facts_resolved,
    COUNT(*) FILTER (
      WHERE e.event_type = 'fact_resolved'
        AND COALESCE(e.payload ->> 'provenance', '') = 'model'
    )::INTEGER AS model_facts_resolved,
    BOOL_OR(e.event_type = 'clarification_requested') AS clarification_used,
    BOOL_OR(e.event_type = 'procedure_invocation_started') AS procedure_invocation_started,
    BOOL_OR(e.event_type = 'procedure_invocation_succeeded') AS procedure_invocation_succeeded,
    BOOL_OR(e.event_type = 'procedure_invocation_failed') AS procedure_invocation_failed
  FROM started st
  LEFT JOIN public.conversation_events e ON e.task_id = st.task_id
  GROUP BY st.task_id, st.started_at
),
summary AS (
  SELECT
    COUNT(*)::INTEGER AS starts,
    COUNT(*) FILTER (WHERE completed_at IS NOT NULL)::INTEGER AS completions,
    COUNT(*) FILTER (WHERE clarification_used)::INTEGER AS clarification_journeys,
    COUNT(*) FILTER (WHERE procedure_invocation_started)::INTEGER AS procedure_invocations,
    COUNT(*) FILTER (WHERE procedure_invocation_succeeded)::INTEGER AS procedure_successes,
    COUNT(*) FILTER (WHERE procedure_invocation_failed)::INTEGER AS procedure_failures,
    COALESCE(SUM(interactions), 0)::INTEGER AS interactions,
    COALESCE(SUM(facts_resolved), 0)::INTEGER AS facts_resolved,
    COALESCE(SUM(model_facts_resolved), 0)::INTEGER AS model_facts_resolved,
    percentile_cont(0.5) WITHIN GROUP (
      ORDER BY EXTRACT(EPOCH FROM (completed_at - started_at))
    ) FILTER (WHERE completed_at IS NOT NULL) AS median_completion_seconds
  FROM task_rollup
),
daily AS (
  SELECT
    started_at::date AS day,
    COUNT(*)::INTEGER AS starts,
    COUNT(*) FILTER (WHERE completed_at IS NOT NULL)::INTEGER AS completions,
    COUNT(*) FILTER (WHERE clarification_used)::INTEGER AS clarification_journeys,
    COUNT(*) FILTER (WHERE procedure_invocation_started)::INTEGER AS procedure_invocations,
    COUNT(*) FILTER (WHERE procedure_invocation_succeeded)::INTEGER AS procedure_successes,
    percentile_cont(0.5) WITHIN GROUP (
      ORDER BY EXTRACT(EPOCH FROM (completed_at - started_at))
    ) FILTER (WHERE completed_at IS NOT NULL) AS median_completion_seconds
  FROM task_rollup
  GROUP BY started_at::date
  ORDER BY started_at::date
),
daily_json AS (
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'date', day,
        'starts', starts,
        'completions', completions,
        'completionRate', CASE WHEN starts > 0 THEN ROUND((completions::numeric / starts::numeric) * 100, 1) ELSE NULL END,
        'clarificationRate', CASE WHEN starts > 0 THEN ROUND((clarification_journeys::numeric / starts::numeric) * 100, 1) ELSE NULL END,
        'procedureStartSuccess', CASE WHEN procedure_invocations > 0 THEN ROUND((procedure_successes::numeric / procedure_invocations::numeric) * 100, 1) ELSE NULL END,
        'medianCompletionSeconds', CASE WHEN median_completion_seconds IS NULL THEN NULL ELSE ROUND(median_completion_seconds::numeric, 1) END
      )
      ORDER BY day
    ),
    '[]'::jsonb
  ) AS series
  FROM daily
)
SELECT jsonb_build_object(
  'windowDays', b.days,
  'windowStart', b.window_start,
  'windowEnd', b.window_end,
  'sample', jsonb_build_object(
    'starts', s.starts,
    'completions', s.completions,
    'clarificationJourneys', s.clarification_journeys,
    'procedureInvocations', s.procedure_invocations,
    'procedureSuccesses', s.procedure_successes,
    'procedureFailures', s.procedure_failures,
    'interactions', s.interactions,
    'factsResolved', s.facts_resolved,
    'modelFactsResolved', s.model_facts_resolved
  ),
  'metrics', jsonb_build_object(
    'completionRate', CASE WHEN s.starts > 0 THEN ROUND((s.completions::numeric / s.starts::numeric) * 100, 1) ELSE NULL END,
    'medianCompletionSeconds', CASE WHEN s.median_completion_seconds IS NULL THEN NULL ELSE ROUND(s.median_completion_seconds::numeric, 1) END,
    'clarificationRate', CASE WHEN s.starts > 0 THEN ROUND((s.clarification_journeys::numeric / s.starts::numeric) * 100, 1) ELSE NULL END,
    'procedureStartSuccess', CASE WHEN s.procedure_invocations > 0 THEN ROUND((s.procedure_successes::numeric / s.procedure_invocations::numeric) * 100, 1) ELSE NULL END,
    'interactionsPerCompletion', CASE WHEN s.completions > 0 THEN ROUND((s.interactions::numeric / s.completions::numeric), 1) ELSE NULL END,
    'modelResolvedFactShare', CASE WHEN s.facts_resolved > 0 THEN ROUND((s.model_facts_resolved::numeric / s.facts_resolved::numeric) * 100, 1) ELSE NULL END
  ),
  'series', d.series
)
FROM bounds b
CROSS JOIN summary s
CROSS JOIN daily_json d;
$$;

COMMENT ON FUNCTION public.get_resident_journey_performance(UUID, TEXT, INTEGER) IS
  'Returns journey-level performance derived from real resident runtime events. Security-invoker semantics preserve conversation RLS; no raw resident content is returned.';

GRANT EXECUTE ON FUNCTION public.get_resident_journey_performance(UUID, TEXT, INTEGER) TO anon;
GRANT EXECUTE ON FUNCTION public.get_resident_journey_performance(UUID, TEXT, INTEGER) TO authenticated;
