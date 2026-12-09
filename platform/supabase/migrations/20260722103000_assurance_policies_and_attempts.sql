CREATE TABLE IF NOT EXISTS public.assurance_policies (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id    UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  policy_key         TEXT NOT NULL,
  name               TEXT NOT NULL,
  level              TEXT NOT NULL CHECK (level IN ('anonymous','property_match','account_step_up','strong_identity')),
  scopes             TEXT[] NOT NULL DEFAULT '{}',
  methods            JSONB NOT NULL DEFAULT '[]'::jsonb,
  ttl_seconds        INTEGER NOT NULL DEFAULT 900,
  max_attempts       INTEGER NOT NULL DEFAULT 3,
  status             TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','retired')),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, policy_key)
);

CREATE TABLE IF NOT EXISTS public.assurance_attempts (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id         UUID NOT NULL REFERENCES public.conversation_sessions(id) ON DELETE CASCADE,
  task_id            UUID REFERENCES public.conversation_tasks(id) ON DELETE CASCADE,
  policy_id          UUID NOT NULL REFERENCES public.assurance_policies(id) ON DELETE RESTRICT,
  method             TEXT NOT NULL,
  status             TEXT NOT NULL CHECK (status IN ('pending','verified','failed','locked')),
  verified_scopes    TEXT[] NOT NULL DEFAULT '{}',
  provider_reference TEXT,
  failure_reason     TEXT,
  expires_at         TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at       TIMESTAMPTZ
);

ALTER TABLE public.assurance_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assurance_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY assurance_policies_service_bypass ON public.assurance_policies FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY assurance_attempts_service_bypass ON public.assurance_attempts FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY assurance_policies_staff_select ON public.assurance_policies FOR SELECT TO anon USING (
  organization_id IN (
    SELECT t.organization_id FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE tm.user_id = public.get_current_clerk_user_id()
  )
);

CREATE TRIGGER set_assurance_policies_updated_at BEFORE UPDATE ON public.assurance_policies
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

COMMENT ON TABLE public.assurance_policies IS 'Organisation-defined, scoped and time-limited assurance requirements.';
COMMENT ON TABLE public.assurance_attempts IS 'Auditable verification attempts without storing resident secrets in conversation messages.';
