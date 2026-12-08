-- ============================================================================
-- Autonomy platform — Phase 5c: capture/clarify state.
-- ============================================================================
-- Multi-turn slot-filling needs somewhere to accumulate what's been captured
-- across several inbound messages before a procedure has enough information
-- to proceed. This lives on conversation_sessions rather than riding on
-- node_executions/star_executions — those only exist once a procedure has
-- actually been invoked (Phase 5e), and capture happens *before* invocation,
-- while still deciding whether enough is known to invoke at all. Once 5e
-- lands, captured_fields is exactly what gets handed to the procedure
-- invocation as its input snapshot.
-- ============================================================================

ALTER TABLE public.conversation_sessions
  ADD COLUMN IF NOT EXISTS captured_fields JSONB NOT NULL DEFAULT '{}'::jsonb;
