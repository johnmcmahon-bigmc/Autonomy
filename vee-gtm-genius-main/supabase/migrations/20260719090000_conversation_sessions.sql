-- ============================================================================
-- Autonomy platform — Phase 5a: conversation schema for the citizen-facing
-- runtime (PRD-03 Conversation/Interaction, scoped down for the stub).
-- ============================================================================
-- Genuinely new tables — no existing table fits. `agent_conversations`/
-- `agent_messages` exist but are typed for the internal GTM workspace chat
-- (`conversation_type DEFAULT 'launch_agent'`), a different actor entirely.
--
-- Auth model is deliberately different from every other Autonomy table so
-- far. Everything up to this point (service_areas, service_area_procedures)
-- is read/written by Clerk-authenticated STAFF via the anon+Clerk-JWT RLS
-- bridge. A citizen filling in a web chat or texting an SMS number carries
-- no Clerk session at all — there is no user to resolve via
-- get_current_clerk_user_id(). So:
--   - citizen-driven writes happen ONLY through the procedure-orchestrator
--     edge function, using its service-role client (RLS bypass by design —
--     the function is the trust boundary, same pattern as contact-sales
--     accepting anonymous public submissions).
--   - anon+Clerk RLS exists only for SELECT, so staff (caseworkers,
--     Witness Care Officers) can read a transcript in the internal app,
--     scoped by service_area_id -> organization_id -> team membership,
--     the same pattern as service_area_procedures.
--   - there is deliberately NO anon INSERT/UPDATE/DELETE policy — citizens
--     never get one, and staff mutating a live conversation from the
--     internal app is out of scope until a human-handover phase exists.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.conversation_sessions (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id        UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id        UUID NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  channel                TEXT NOT NULL CHECK (channel IN ('web', 'sms', 'whatsapp', 'phone')),
  -- Channel-specific handle (browser session token, phone number, etc.) —
  -- never a Clerk user id. Used to resume a conversation on the next
  -- inbound message from the same citizen/channel.
  citizen_identifier     TEXT NOT NULL,
  status                 TEXT NOT NULL DEFAULT 'active'
                          CHECK (status IN ('active', 'waiting', 'human_owned', 'closed')),
  -- Which procedure_key (service_area_procedures) this session is currently
  -- running, if any. Null while just answering questions / before a
  -- procedure has been invoked.
  current_procedure_key  TEXT,
  star_execution_id      UUID REFERENCES public.star_executions(id) ON DELETE SET NULL,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_conversation_sessions_org
  ON public.conversation_sessions(organization_id);
CREATE INDEX IF NOT EXISTS idx_conversation_sessions_service_area
  ON public.conversation_sessions(service_area_id);
-- Resuming a session: look up by channel + citizen identifier, most recent
-- non-closed session first.
CREATE INDEX IF NOT EXISTS idx_conversation_sessions_resume
  ON public.conversation_sessions(service_area_id, channel, citizen_identifier, status);

CREATE TRIGGER set_conversation_sessions_updated_at
  BEFORE UPDATE ON public.conversation_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.conversation_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY conversation_sessions_service_bypass ON public.conversation_sessions
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);

CREATE POLICY conversation_sessions_anon_select ON public.conversation_sessions
  FOR SELECT TO anon
  USING (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- ── conversation_messages ────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.conversation_messages (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  UUID NOT NULL REFERENCES public.conversation_sessions(id) ON DELETE CASCADE,
  direction   TEXT NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  channel     TEXT NOT NULL CHECK (channel IN ('web', 'sms', 'whatsapp', 'phone')),
  content     TEXT NOT NULL,
  metadata    JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_conversation_messages_session
  ON public.conversation_messages(session_id, created_at);

ALTER TABLE public.conversation_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY conversation_messages_service_bypass ON public.conversation_messages
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);

CREATE POLICY conversation_messages_anon_select ON public.conversation_messages
  FOR SELECT TO anon
  USING (
    session_id IN (
      SELECT cs.id FROM public.conversation_sessions cs
      WHERE cs.organization_id IN (
        SELECT t.organization_id FROM public.teams t
        JOIN public.team_members tm ON tm.team_id = t.id
        WHERE tm.user_id = public.get_current_clerk_user_id()
      )
    )
  );
