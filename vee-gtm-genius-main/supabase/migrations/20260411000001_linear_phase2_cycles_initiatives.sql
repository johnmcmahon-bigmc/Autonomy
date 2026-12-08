-- ─────────────────────────────────────────────────────────────────────────────
-- Linear Phase 2: Cycles (linear_releases) + Initiatives schema extensions
-- ─────────────────────────────────────────────────────────────────────────────

-- ── 1. Extend linear_releases for Cycle fields ───────────────────────────────
ALTER TABLE linear_releases
  ADD COLUMN IF NOT EXISTS team_id  TEXT,
  ADD COLUMN IF NOT EXISTS number   INTEGER,
  ADD COLUMN IF NOT EXISTS progress NUMERIC;

-- ── 2. Extend linear_issues for cycle link + state type + due date ────────────
ALTER TABLE linear_issues
  ADD COLUMN IF NOT EXISTS cycle_id   TEXT,
  -- Linear state.type enum: backlog | unstarted | started | completed | cancelled
  ADD COLUMN IF NOT EXISTS state_type TEXT,
  ADD COLUMN IF NOT EXISTS due_date   DATE;

-- ── 3. Create linear_initiatives ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS linear_initiatives (
  id             UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id UUID        NOT NULL,
  linear_id      TEXT        NOT NULL,
  name           TEXT        NOT NULL,
  description    TEXT,
  status         TEXT,
  target_date    DATE,
  completed_at   TIMESTAMPTZ,
  progress       NUMERIC,
  owner_name     TEXT,
  created_at     TIMESTAMPTZ DEFAULT now(),
  updated_at     TIMESTAMPTZ DEFAULT now(),
  UNIQUE(integration_id, linear_id)
);

ALTER TABLE linear_initiatives ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view linear_initiatives for their integrations"
ON linear_initiatives FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM   integrations   i
    JOIN   products       pr ON pr.id = i.product_id
    JOIN   portfolios     p  ON p.id  = pr.portfolio_id
    JOIN   team_members   tm ON tm.team_id = p.team_id
    WHERE  i.id = linear_initiatives.integration_id
    AND    tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Service role can manage linear_initiatives"
ON linear_initiatives FOR ALL
USING      (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');
