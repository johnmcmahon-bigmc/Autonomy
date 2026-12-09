INSERT INTO public.conversation_sessions (id, service_area_id) VALUES
  ('00000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001');

INSERT INTO public.conversation_tasks (id, session_id, procedure_key) VALUES
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'housing-complaints'),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'housing-complaints');

INSERT INTO public.conversation_events (id, session_id, task_id, event_type, payload, created_at) VALUES
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'journey_started', '{}', now() - interval '2 days'),
  ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'interaction_presented', '{}', now() - interval '2 days' + interval '10 seconds'),
  ('30000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'fact_resolved', '{"provenance":"model"}', now() - interval '2 days' + interval '20 seconds'),
  ('30000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'clarification_requested', '{}', now() - interval '2 days' + interval '30 seconds'),
  ('30000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'procedure_invocation_started', '{}', now() - interval '2 days' + interval '100 seconds'),
  ('30000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'procedure_invocation_succeeded', '{}', now() - interval '2 days' + interval '110 seconds'),
  ('30000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'journey_completed', '{}', now() - interval '2 days' + interval '120 seconds'),
  ('30000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 'journey_started', '{}', now() - interval '1 day'),
  ('30000000-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 'interaction_presented', '{}', now() - interval '1 day' + interval '10 seconds'),
  ('30000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 'procedure_invocation_started', '{}', now() - interval '1 day' + interval '20 seconds'),
  ('30000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 'procedure_invocation_failed', '{}', now() - interval '1 day' + interval '30 seconds');

DO $$
DECLARE
  result JSONB;
BEGIN
  result := public.get_resident_journey_performance(
    '10000000-0000-0000-0000-000000000001',
    'housing-complaints',
    30
  );

  IF (result #>> '{sample,starts}')::INTEGER <> 2 THEN
    RAISE EXCEPTION 'Expected 2 starts, got %', result #>> '{sample,starts}';
  END IF;
  IF (result #>> '{sample,completions}')::INTEGER <> 1 THEN
    RAISE EXCEPTION 'Expected 1 completion, got %', result #>> '{sample,completions}';
  END IF;
  IF (result #>> '{metrics,completionRate}')::NUMERIC <> 50.0 THEN
    RAISE EXCEPTION 'Expected completion rate 50, got %', result #>> '{metrics,completionRate}';
  END IF;
  IF (result #>> '{metrics,medianCompletionSeconds}')::NUMERIC <> 120.0 THEN
    RAISE EXCEPTION 'Expected median completion time 120 seconds, got %', result #>> '{metrics,medianCompletionSeconds}';
  END IF;
  IF (result #>> '{metrics,clarificationRate}')::NUMERIC <> 50.0 THEN
    RAISE EXCEPTION 'Expected clarification rate 50, got %', result #>> '{metrics,clarificationRate}';
  END IF;
  IF (result #>> '{metrics,procedureStartSuccess}')::NUMERIC <> 50.0 THEN
    RAISE EXCEPTION 'Expected Procedure start success 50, got %', result #>> '{metrics,procedureStartSuccess}';
  END IF;
  IF (result #>> '{sample,interactions}')::INTEGER <> 2 THEN
    RAISE EXCEPTION 'Expected 2 interactions, got %', result #>> '{sample,interactions}';
  END IF;
  IF (result #>> '{metrics,modelResolvedFactShare}')::NUMERIC <> 100.0 THEN
    RAISE EXCEPTION 'Expected model-resolved fact share 100, got %', result #>> '{metrics,modelResolvedFactShare}';
  END IF;
  IF jsonb_array_length(result -> 'series') <> 2 THEN
    RAISE EXCEPTION 'Expected two real daily data points, got %', jsonb_array_length(result -> 'series');
  END IF;
END $$;
