-- ============================================================
-- Jira Sync Tables + Credentials
-- Creates storage for the Board-First sync engine (PRD §3–4)
-- and inserts Atlassian OAuth app credentials into app_secrets.
-- ============================================================

-- ── jira_boards ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.jira_boards (
  id             uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  jira_board_id  text        NOT NULL,
  name           text        NOT NULL,
  type           text,          -- 'scrum' | 'kanban'
  project_key    text,
  synced_at      timestamptz DEFAULT now(),
  UNIQUE (integration_id, jira_board_id)
);

-- ── jira_releases (Agile versions/milestones) ───────────────
CREATE TABLE IF NOT EXISTS public.jira_releases (
  id               uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id   uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  board_id         text        NOT NULL,
  jira_release_id  text        NOT NULL,
  name             text        NOT NULL,
  status           text,          -- 'unreleased' | 'released' | 'archived'
  release_date     text,
  description      text,
  synced_at        timestamptz DEFAULT now(),
  UNIQUE (integration_id, jira_release_id)
);

-- ── jira_epics ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.jira_epics (
  id             uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  board_id       text        NOT NULL,
  jira_epic_id   text        NOT NULL,
  jira_epic_key  text,
  name           text        NOT NULL,
  summary        text,
  status         text,
  synced_at      timestamptz DEFAULT now(),
  UNIQUE (integration_id, jira_epic_id)
);

-- ── jira_stories ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.jira_stories (
  id              uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id  uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  board_id        text        NOT NULL,
  epic_id         text,          -- jira_epic_id of parent epic (nullable)
  jira_story_id   text        NOT NULL,
  jira_story_key  text,
  summary         text        NOT NULL,
  status          text,
  priority        text,
  description     text,
  synced_at       timestamptz DEFAULT now(),
  UNIQUE (integration_id, jira_story_id)
);

-- ── RLS (service-role-only access; all reads go via edge functions) ──
ALTER TABLE public.jira_boards   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jira_releases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jira_epics    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jira_stories  ENABLE ROW LEVEL SECURITY;

-- Service role bypass (edge functions run as service role)
CREATE POLICY "service role full access" ON public.jira_boards
  USING (true) WITH CHECK (true);
CREATE POLICY "service role full access" ON public.jira_releases
  USING (true) WITH CHECK (true);
CREATE POLICY "service role full access" ON public.jira_epics
  USING (true) WITH CHECK (true);
CREATE POLICY "service role full access" ON public.jira_stories
  USING (true) WITH CHECK (true);

-- ── Jira OAuth App Credentials ──────────────────────────────
-- Upsert so re-running the migration is safe.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.app_secrets WHERE name = 'JIRA_CLIENT_ID') THEN
    UPDATE public.app_secrets SET secret = 'yZpj9RdJuYREu5Kjs7nLv6fa4WpMEb2I' WHERE name = 'JIRA_CLIENT_ID';
  ELSE
    INSERT INTO public.app_secrets (name, secret) VALUES ('JIRA_CLIENT_ID', 'yZpj9RdJuYREu5Kjs7nLv6fa4WpMEb2I');
  END IF;

  IF EXISTS (SELECT 1 FROM public.app_secrets WHERE name = 'JIRA_CLIENT_SECRET') THEN
    UPDATE public.app_secrets SET secret = 'ATOA0EkvKg4d-KPz0A8T1xrWU1-4vujwqMNDOKm1YNsDaCSZ5AiKF7ki_1Iwv0K86QuJ51161523' WHERE name = 'JIRA_CLIENT_SECRET';
  ELSE
    INSERT INTO public.app_secrets (name, secret) VALUES ('JIRA_CLIENT_SECRET', 'ATOA0EkvKg4d-KPz0A8T1xrWU1-4vujwqMNDOKm1YNsDaCSZ5AiKF7ki_1Iwv0K86QuJ51161523');
  END IF;
END $$;
