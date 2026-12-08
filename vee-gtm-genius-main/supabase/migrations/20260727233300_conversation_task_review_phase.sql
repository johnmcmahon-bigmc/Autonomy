-- The resident runtime has an explicit review-before-submit state. The shared
-- TypeScript phase contract and database constraint must permit the same value.
-- Some migration regression fixtures intentionally expose only the columns
-- required by their own feature, so keep this additive migration safe when the
-- conversation task phase column is not present yet.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'conversation_tasks'
      AND column_name = 'phase'
  ) THEN
    ALTER TABLE public.conversation_tasks
      DROP CONSTRAINT IF EXISTS conversation_tasks_phase_check;

    ALTER TABLE public.conversation_tasks
      ADD CONSTRAINT conversation_tasks_phase_check CHECK (phase IN (
        'routing','collecting','authenticating','reviewing','executing',
        'waiting_for_input','waiting_for_external_event','awaiting_human',
        'completed','failed','cancelled'
      ));
  END IF;
END;
$$;
