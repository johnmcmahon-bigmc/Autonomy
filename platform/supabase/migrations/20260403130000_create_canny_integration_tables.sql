-- ╭──────────────────────────────────────────────────────────────────────╮
-- │ Canny Integration Tables                                           │
-- │ Mirrors the pattern from linear_* and hubspot_* tables.            │
-- ╰──────────────────────────────────────────────────────────────────────╯

-- ── Boards ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.canny_boards (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id UUID NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  canny_id      TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  post_count    INTEGER DEFAULT 0,
  url           TEXT,
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_canny_boards_integration
  ON public.canny_boards(integration_id);

-- ── Posts (Feature Requests) ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.canny_posts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id  UUID NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  canny_id        TEXT NOT NULL UNIQUE,
  board_id        TEXT,
  title           TEXT NOT NULL,
  details         TEXT,
  status          TEXT DEFAULT 'open',
  score           INTEGER DEFAULT 0,
  comment_count   INTEGER DEFAULT 0,
  author_name     TEXT,
  url             TEXT,
  canny_created_at TIMESTAMPTZ,
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_canny_posts_integration
  ON public.canny_posts(integration_id);
CREATE INDEX IF NOT EXISTS idx_canny_posts_board
  ON public.canny_posts(board_id);
CREATE INDEX IF NOT EXISTS idx_canny_posts_status
  ON public.canny_posts(status);

-- ── Sync Logs ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.canny_sync_logs (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id    UUID NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  sync_type         TEXT NOT NULL DEFAULT 'full',
  status            TEXT NOT NULL DEFAULT 'running',
  records_processed INTEGER DEFAULT 0,
  records_created   INTEGER DEFAULT 0,
  records_updated   INTEGER DEFAULT 0,
  error_message     TEXT,
  started_at        TIMESTAMPTZ DEFAULT now(),
  completed_at      TIMESTAMPTZ,
  created_at        TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_canny_sync_logs_integration
  ON public.canny_sync_logs(integration_id);

-- ── RLS Policies ────────────────────────────────────────────────────────
ALTER TABLE public.canny_boards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canny_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canny_sync_logs ENABLE ROW LEVEL SECURITY;

-- Service role bypass (edge functions)
CREATE POLICY "service_role_all_canny_boards"
  ON public.canny_boards FOR ALL
  USING (auth.role() = 'service_role');

CREATE POLICY "service_role_all_canny_posts"
  ON public.canny_posts FOR ALL
  USING (auth.role() = 'service_role');

CREATE POLICY "service_role_all_canny_sync_logs"
  ON public.canny_sync_logs FOR ALL
  USING (auth.role() = 'service_role');

-- User read access via integration → product → portfolio → team_members chain
CREATE POLICY "Users can view canny_boards for their integrations"
  ON public.canny_boards FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM integrations i
      JOIN products pr ON pr.id = i.product_id
      JOIN portfolios p ON p.id = pr.portfolio_id
      JOIN team_members tm ON tm.team_id = p.team_id
      WHERE i.id = canny_boards.integration_id
        AND tm.user_id = auth.uid()::text
    )
  );

CREATE POLICY "Users can view canny_posts for their integrations"
  ON public.canny_posts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM integrations i
      JOIN products pr ON pr.id = i.product_id
      JOIN portfolios p ON p.id = pr.portfolio_id
      JOIN team_members tm ON tm.team_id = p.team_id
      WHERE i.id = canny_posts.integration_id
        AND tm.user_id = auth.uid()::text
    )
  );

CREATE POLICY "Users can view canny_sync_logs for their integrations"
  ON public.canny_sync_logs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM integrations i
      JOIN products pr ON pr.id = i.product_id
      JOIN portfolios p ON p.id = pr.portfolio_id
      JOIN team_members tm ON tm.team_id = p.team_id
      WHERE i.id = canny_sync_logs.integration_id
        AND tm.user_id = auth.uid()::text
    )
  );

-- Auto-update updated_at triggers
CREATE OR REPLACE FUNCTION public.trigger_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_canny_boards_updated_at
  BEFORE UPDATE ON public.canny_boards
  FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();

CREATE TRIGGER set_canny_posts_updated_at
  BEFORE UPDATE ON public.canny_posts
  FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();
