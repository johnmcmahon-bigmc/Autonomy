-- ============================================================================
-- 20260719090000_conversation_sessions.sql
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.conversation_sessions (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id        UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id        UUID NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  channel                TEXT NOT NULL CHECK (channel IN ('web', 'sms', 'whatsapp', 'phone')),
  citizen_identifier     TEXT NOT NULL,
  status                 TEXT NOT NULL DEFAULT 'active'
                          CHECK (status IN ('active', 'waiting', 'human_owned', 'closed')),
  current_procedure_key  TEXT,
  star_execution_id      UUID REFERENCES public.star_executions(id) ON DELETE SET NULL,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_conversation_sessions_org
  ON public.conversation_sessions(organization_id);
CREATE INDEX IF NOT EXISTS idx_conversation_sessions_service_area
  ON public.conversation_sessions(service_area_id);
CREATE INDEX IF NOT EXISTS idx_conversation_sessions_resume
  ON public.conversation_sessions(service_area_id, channel, citizen_identifier, status);

DROP TRIGGER IF EXISTS set_conversation_sessions_updated_at ON public.conversation_sessions;
CREATE TRIGGER set_conversation_sessions_updated_at
  BEFORE UPDATE ON public.conversation_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.conversation_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS conversation_sessions_service_bypass ON public.conversation_sessions;
CREATE POLICY conversation_sessions_service_bypass ON public.conversation_sessions
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS conversation_sessions_anon_select ON public.conversation_sessions;
CREATE POLICY conversation_sessions_anon_select ON public.conversation_sessions
  FOR SELECT TO anon
  USING (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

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

DROP POLICY IF EXISTS conversation_messages_service_bypass ON public.conversation_messages;
CREATE POLICY conversation_messages_service_bypass ON public.conversation_messages
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS conversation_messages_anon_select ON public.conversation_messages;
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

-- ============================================================================
-- 20260719110000_conversation_captured_fields.sql
-- ============================================================================
ALTER TABLE public.conversation_sessions
  ADD COLUMN IF NOT EXISTS captured_fields JSONB NOT NULL DEFAULT '{}'::jsonb;

-- ============================================================================
-- 20260719130000_knowledge_service_area_scope.sql
-- ============================================================================
ALTER TABLE public.internal_knowledge_chunks
  ADD COLUMN IF NOT EXISTS service_area_id UUID REFERENCES public.service_areas(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_internal_knowledge_service_area
  ON public.internal_knowledge_chunks (service_area_id);

CREATE OR REPLACE FUNCTION public.match_internal_knowledge(
  p_organization_id uuid,
  p_query_embedding vector(1536),
  p_match_count     int DEFAULT 5,
  p_product_id      uuid DEFAULT NULL,
  p_service_area_id uuid DEFAULT NULL
)
RETURNS TABLE (
  id           uuid,
  document_id  uuid,
  title        text,
  source       text,
  uri          text,
  content      text,
  similarity   float
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    c.id,
    c.document_id,
    c.title,
    c.source,
    c.uri,
    c.content,
    1 - (c.embedding <=> p_query_embedding) AS similarity
  FROM public.internal_knowledge_chunks c
  WHERE c.organization_id = p_organization_id
    AND (p_product_id IS NULL OR c.product_id = p_product_id OR c.product_id IS NULL)
    AND (p_service_area_id IS NULL OR c.service_area_id = p_service_area_id OR c.service_area_id IS NULL)
  ORDER BY c.embedding <=> p_query_embedding
  LIMIT p_match_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.match_internal_knowledge(uuid, vector(1536), int, uuid, uuid)
  TO service_role;

-- ============================================================================
-- 20260719140000_policy_rules_engine.sql
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.policy_rules (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id     UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  policy_key          TEXT NOT NULL,
  name                TEXT NOT NULL,
  source              TEXT NOT NULL,
  category            TEXT NOT NULL CHECK (category IN ('statutory', 'data_protection', 'safeguarding', 'financial', 'accessibility')),
  applies_to_domains  TEXT[] NOT NULL DEFAULT '{}',
  rules               TEXT[] NOT NULL DEFAULT '{}',
  severity            TEXT NOT NULL CHECK (severity IN ('advisory', 'blocking', 'critical')),
  on_violation        TEXT NOT NULL CHECK (on_violation IN ('halt', 'human_review', 'redact_and_continue')),
  created_by          TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, policy_key)
);

CREATE INDEX IF NOT EXISTS idx_policy_rules_org ON public.policy_rules(organization_id);

DROP TRIGGER IF EXISTS set_policy_rules_updated_at ON public.policy_rules;
CREATE TRIGGER set_policy_rules_updated_at
  BEFORE UPDATE ON public.policy_rules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.policy_rules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS policy_rules_service_bypass ON public.policy_rules;
CREATE POLICY policy_rules_service_bypass ON public.policy_rules
  FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS policy_rules_anon_select ON public.policy_rules;
CREATE POLICY policy_rules_anon_select ON public.policy_rules
  FOR SELECT TO anon
  USING (organization_id IN (
    SELECT t.organization_id FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  ));

DROP POLICY IF EXISTS policy_rules_anon_insert ON public.policy_rules;
CREATE POLICY policy_rules_anon_insert ON public.policy_rules
  FOR INSERT TO anon
  WITH CHECK (organization_id IN (
    SELECT t.organization_id FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  ));

DROP POLICY IF EXISTS policy_rules_anon_update ON public.policy_rules;
CREATE POLICY policy_rules_anon_update ON public.policy_rules
  FOR UPDATE TO anon
  USING (organization_id IN (
    SELECT t.organization_id FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  ));

DROP POLICY IF EXISTS policy_rules_anon_delete ON public.policy_rules;
CREATE POLICY policy_rules_anon_delete ON public.policy_rules
  FOR DELETE TO anon
  USING (organization_id IN (
    SELECT t.organization_id FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  ));

CREATE TABLE IF NOT EXISTS public.service_area_policy_bindings (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_area_id  UUID NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  policy_rule_id   UUID NOT NULL REFERENCES public.policy_rules(id) ON DELETE CASCADE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (service_area_id, policy_rule_id)
);

CREATE INDEX IF NOT EXISTS idx_service_area_policy_bindings_area
  ON public.service_area_policy_bindings(service_area_id);

ALTER TABLE public.service_area_policy_bindings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sapb_service_bypass ON public.service_area_policy_bindings;
CREATE POLICY sapb_service_bypass ON public.service_area_policy_bindings
  FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS sapb_anon_select ON public.service_area_policy_bindings;
CREATE POLICY sapb_anon_select ON public.service_area_policy_bindings
  FOR SELECT TO anon
  USING (service_area_id IN (
    SELECT sa.id FROM public.service_areas sa
    JOIN public.teams t ON t.organization_id = sa.organization_id
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  ));

DROP POLICY IF EXISTS sapb_anon_insert ON public.service_area_policy_bindings;
CREATE POLICY sapb_anon_insert ON public.service_area_policy_bindings
  FOR INSERT TO anon
  WITH CHECK (service_area_id IN (
    SELECT sa.id FROM public.service_areas sa
    JOIN public.teams t ON t.organization_id = sa.organization_id
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  ));

DROP POLICY IF EXISTS sapb_anon_delete ON public.service_area_policy_bindings;
CREATE POLICY sapb_anon_delete ON public.service_area_policy_bindings
  FOR DELETE TO anon
  USING (service_area_id IN (
    SELECT sa.id FROM public.service_areas sa
    JOIN public.teams t ON t.organization_id = sa.organization_id
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  ));

NOTIFY pgrst, 'reload schema';
