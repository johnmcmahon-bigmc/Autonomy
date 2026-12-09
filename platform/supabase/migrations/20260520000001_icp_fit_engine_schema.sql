-- ─────────────────────────────────────────────────────────────────────────────
-- ICP Fit Engine — agent-first, evidence-led ICP system.
--
-- Backs the /icp-fit-engine experience shipped in 025c8386 (currently mock-only).
-- One engine per product. Header + 11 child tables capture the evidence-aware,
-- scoring-aware, delta-aware shape that every screen and downstream agent reads.
--
-- RLS follows the same pattern as vee_suggestions / icp_data: products →
-- portfolios → team_members, gated by get_current_clerk_user_id().
--
-- The denormalised payload that the frontend consumes is exposed via
-- get_icp_fit_engine_for_product(p_product_id) — SECURITY DEFINER so the
-- frontend never has to issue 12 round-trips and join client-side.
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. icp_fit_engines — header row, one per product (one ICP variant for now;
--    a product can have many engines once variants are supported).
CREATE TABLE IF NOT EXISTS public.icp_fit_engines (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id              UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  organization_id         UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name                    TEXT NOT NULL,
  description             TEXT,
  status                  TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('active','draft','needs_review')),
  version                 TEXT NOT NULL DEFAULT '1.0.0',
  confidence_score        NUMERIC(4,3) NOT NULL DEFAULT 0,    -- 0–1
  market_fit_score        NUMERIC(4,3) NOT NULL DEFAULT 0,    -- 0–1
  completeness_score      NUMERIC(4,3) NOT NULL DEFAULT 0,    -- 0–1
  health_score            NUMERIC(4,3) NOT NULL DEFAULT 0,    -- 0–1
  addressable_accounts    INTEGER NOT NULL DEFAULT 0,
  win_rate_uplift         NUMERIC(6,2) NOT NULL DEFAULT 0,    -- percent
  revenue_influenced      BIGINT NOT NULL DEFAULT 0,
  agents_powered          INTEGER NOT NULL DEFAULT 0,
  what_vee_learned        TEXT[] NOT NULL DEFAULT '{}'::text[],
  signals_tracked         BIGINT NOT NULL DEFAULT 0,
  data_freshness          TEXT,
  sources_active          INTEGER NOT NULL DEFAULT 0,
  model_version           TEXT,
  last_refreshed          TIMESTAMPTZ,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_icp_fit_engines_product
  ON public.icp_fit_engines (product_id);
CREATE INDEX IF NOT EXISTS ix_icp_fit_engines_org
  ON public.icp_fit_engines (organization_id);

-- 2. icp_sections — 8 fixed section types per engine, ordered.
CREATE TABLE IF NOT EXISTS public.icp_sections (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  icp_id                  UUID NOT NULL REFERENCES public.icp_fit_engines(id) ON DELETE CASCADE,
  type                    TEXT NOT NULL
    CHECK (type IN (
      'firmographics','technographics','pain_motivation','buying_committee',
      'buying_triggers','disqualification','competitive_alternatives','channels_influence'
    )),
  title                   TEXT NOT NULL,
  summary                 TEXT,
  confidence              NUMERIC(4,3) NOT NULL DEFAULT 0,
  completeness            NUMERIC(4,3) NOT NULL DEFAULT 0,
  impact_on_fit_score     NUMERIC(4,3) NOT NULL DEFAULT 0,
  position                INTEGER NOT NULL DEFAULT 0,
  last_updated            TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (icp_id, type)
);

CREATE INDEX IF NOT EXISTS ix_icp_sections_icp
  ON public.icp_sections (icp_id, position);

-- 3. icp_fields — evidence-bearing fields inside a section.
CREATE TABLE IF NOT EXISTS public.icp_fields (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id              UUID NOT NULL REFERENCES public.icp_sections(id) ON DELETE CASCADE,
  name                    TEXT NOT NULL,
  value                   JSONB NOT NULL DEFAULT '""'::jsonb,  -- string | string[]
  priority                TEXT NOT NULL DEFAULT 'medium'
    CHECK (priority IN ('high','medium','low')),
  confidence              NUMERIC(4,3) NOT NULL DEFAULT 0,
  evidence_type           TEXT NOT NULL DEFAULT 'assumed'
    CHECK (evidence_type IN ('direct','indirect','model_based','user_provided','assumed')),
  evidence_count          INTEGER NOT NULL DEFAULT 0,
  reasoning               TEXT,
  source_references       TEXT[] NOT NULL DEFAULT '{}'::text[],
  locked                  BOOLEAN NOT NULL DEFAULT FALSE,
  user_override           BOOLEAN NOT NULL DEFAULT FALSE,
  position                INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS ix_icp_fields_section
  ON public.icp_fields (section_id, position);

-- 4. icp_scoring_models — one per engine (versioned overall scoring).
CREATE TABLE IF NOT EXISTS public.icp_scoring_models (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  icp_id                  UUID NOT NULL REFERENCES public.icp_fit_engines(id) ON DELETE CASCADE,
  version                 TEXT NOT NULL DEFAULT '1.0.0',
  overall_score           NUMERIC(5,2) NOT NULL DEFAULT 0,    -- 0–100
  top_positive_signals    TEXT[] NOT NULL DEFAULT '{}'::text[],
  top_negative_signals    TEXT[] NOT NULL DEFAULT '{}'::text[],
  last_recalculated       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (icp_id, version)
);

CREATE INDEX IF NOT EXISTS ix_icp_scoring_models_icp
  ON public.icp_scoring_models (icp_id);

-- 5. icp_scoring_dimensions — weighted dimensions of a scoring model.
CREATE TABLE IF NOT EXISTS public.icp_scoring_dimensions (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scoring_model_id        UUID NOT NULL REFERENCES public.icp_scoring_models(id) ON DELETE CASCADE,
  name                    TEXT NOT NULL,
  weight                  NUMERIC(4,3) NOT NULL DEFAULT 0,    -- 0–1
  current_score           NUMERIC(6,2) NOT NULL DEFAULT 0,
  max_score               NUMERIC(6,2) NOT NULL DEFAULT 0,
  confidence              TEXT NOT NULL DEFAULT 'medium'
    CHECK (confidence IN ('high','medium','low')),
  evidence_summary        TEXT,
  positive_signals        TEXT[] NOT NULL DEFAULT '{}'::text[],
  negative_signals        TEXT[] NOT NULL DEFAULT '{}'::text[],
  position                INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS ix_icp_scoring_dimensions_model
  ON public.icp_scoring_dimensions (scoring_model_id, position);

-- 6. icp_evidence_sources — the data sources active for the engine.
CREATE TABLE IF NOT EXISTS public.icp_evidence_sources (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  icp_id                  UUID NOT NULL REFERENCES public.icp_fit_engines(id) ON DELETE CASCADE,
  type                    TEXT NOT NULL
    CHECK (type IN (
      'crm_closed_won','crm_closed_lost','website','uploaded_doc',
      'connected_app','enrichment','manual','market_research'
    )),
  name                    TEXT NOT NULL,
  record_count            INTEGER NOT NULL DEFAULT 0,
  last_synced             TIMESTAMPTZ,
  last_synced_label       TEXT                                  -- human label "3 min ago" — optional override
);

CREATE INDEX IF NOT EXISTS ix_icp_evidence_sources_icp
  ON public.icp_evidence_sources (icp_id);

-- 7. icp_evidence_items — individual evidence rows pinned to fields.
CREATE TABLE IF NOT EXISTS public.icp_evidence_items (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  icp_id                  UUID NOT NULL REFERENCES public.icp_fit_engines(id) ON DELETE CASCADE,
  field_id                UUID REFERENCES public.icp_fields(id) ON DELETE CASCADE,
  source_id               UUID REFERENCES public.icp_evidence_sources(id) ON DELETE SET NULL,
  source_type             TEXT NOT NULL,
  source_name             TEXT NOT NULL,
  classification          TEXT NOT NULL DEFAULT 'direct'
    CHECK (classification IN ('direct','indirect','model_based','user_provided','assumed')),
  strength                TEXT NOT NULL DEFAULT 'moderate'
    CHECK (strength IN ('strong','moderate','weak')),
  summary                 TEXT NOT NULL,
  confidence_contribution NUMERIC(4,3) NOT NULL DEFAULT 0,
  conflicting             BOOLEAN NOT NULL DEFAULT FALSE,
  freshness               NUMERIC(4,3) NOT NULL DEFAULT 0,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_icp_evidence_items_icp_field
  ON public.icp_evidence_items (icp_id, field_id);

-- 8. icp_matched_accounts — accounts scored against the engine.
CREATE TABLE IF NOT EXISTS public.icp_matched_accounts (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  icp_id                  UUID NOT NULL REFERENCES public.icp_fit_engines(id) ON DELETE CASCADE,
  external_account_id     TEXT,                                  -- optional FK to CRM
  name                    TEXT NOT NULL,
  segment                 TEXT,
  employee_range          TEXT,
  fit_score               NUMERIC(5,2) NOT NULL DEFAULT 0,       -- 0–100
  fit_band                TEXT NOT NULL DEFAULT 'medium'
    CHECK (fit_band IN ('excellent','strong','medium','weak')),
  top_signals             TEXT[] NOT NULL DEFAULT '{}'::text[],
  recommended_agent       TEXT,
  status                  TEXT NOT NULL DEFAULT 'ready'
    CHECK (status IN ('ready','needs_data','in_progress','pushed')),
  priority                TEXT NOT NULL DEFAULT 'medium'
    CHECK (priority IN ('high','medium','low')),
  scored_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_icp_matched_accounts_icp_score
  ON public.icp_matched_accounts (icp_id, fit_score DESC);

-- 9. icp_powered_agents — agents activated for the engine.
CREATE TABLE IF NOT EXISTS public.icp_powered_agents (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  icp_id                  UUID NOT NULL REFERENCES public.icp_fit_engines(id) ON DELETE CASCADE,
  star_id                 UUID REFERENCES public.star_definitions(id) ON DELETE SET NULL,
  name                    TEXT NOT NULL,
  category                TEXT NOT NULL DEFAULT 'ops'
    CHECK (category IN ('targeting','persona','messaging','sales','ops','analysis')),
  description             TEXT,
  fields_used             TEXT[] NOT NULL DEFAULT '{}'::text[],
  status                  TEXT NOT NULL DEFAULT 'available'
    CHECK (status IN ('active','available','paused')),
  expected_value          TEXT
);

CREATE INDEX IF NOT EXISTS ix_icp_powered_agents_icp
  ON public.icp_powered_agents (icp_id);

-- 10. icp_next_actions — prioritised recommendations.
CREATE TABLE IF NOT EXISTS public.icp_next_actions (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  icp_id                  UUID NOT NULL REFERENCES public.icp_fit_engines(id) ON DELETE CASCADE,
  title                   TEXT NOT NULL,
  description             TEXT,
  impact                  TEXT NOT NULL DEFAULT 'medium'
    CHECK (impact IN ('high','medium','low')),
  confidence_gain         NUMERIC(5,2) NOT NULL DEFAULT 0,
  recommended_now         BOOLEAN NOT NULL DEFAULT FALSE,
  cta                     TEXT,
  position                INTEGER NOT NULL DEFAULT 0,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_icp_next_actions_icp
  ON public.icp_next_actions (icp_id, position);

-- 11. icp_delta_changesets — proposed changes from continuous learning.
CREATE TABLE IF NOT EXISTS public.icp_delta_changesets (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  icp_id                  UUID NOT NULL REFERENCES public.icp_fit_engines(id) ON DELETE CASCADE,
  summary                 TEXT NOT NULL,
  recommended_action      TEXT NOT NULL DEFAULT 'minor_update'
    CHECK (recommended_action IN ('no_change','minor_update','major_update','create_variant','human_review')),
  confidence_before       NUMERIC(4,3) NOT NULL DEFAULT 0,
  confidence_after        NUMERIC(4,3) NOT NULL DEFAULT 0,
  fit_score_before        NUMERIC(5,2) NOT NULL DEFAULT 0,
  fit_score_after         NUMERIC(5,2) NOT NULL DEFAULT 0,
  high_fit_accounts_before INTEGER NOT NULL DEFAULT 0,
  high_fit_accounts_after  INTEGER NOT NULL DEFAULT 0,
  detected_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  status                  TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','applied','dismissed')),
  applied_at              TIMESTAMPTZ,
  applied_by              TEXT
);

CREATE INDEX IF NOT EXISTS ix_icp_delta_changesets_icp_status
  ON public.icp_delta_changesets (icp_id, status, detected_at DESC);

-- 12. icp_delta_changes — individual change rows in a changeset.
CREATE TABLE IF NOT EXISTS public.icp_delta_changes (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  changeset_id            UUID NOT NULL REFERENCES public.icp_delta_changesets(id) ON DELETE CASCADE,
  field_path              TEXT NOT NULL,
  change_type             TEXT NOT NULL
    CHECK (change_type IN ('add','remove','narrow','broaden','reweight','confidence_up','confidence_down')),
  current_value           TEXT,
  proposed_value          TEXT,
  reason                  TEXT,
  confidence_delta        NUMERIC(5,2) NOT NULL DEFAULT 0,
  evidence                TEXT[] NOT NULL DEFAULT '{}'::text[],
  requires_approval       BOOLEAN NOT NULL DEFAULT TRUE,
  status                  TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','approved','rejected'))
);

CREATE INDEX IF NOT EXISTS ix_icp_delta_changes_changeset
  ON public.icp_delta_changes (changeset_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- RLS — every table is gated through icp_fit_engines.product_id, which gates
-- through products → portfolios → team_members (same pattern as vee_suggestions).
-- ─────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.icp_fit_engines       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.icp_sections          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.icp_fields            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.icp_scoring_models    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.icp_scoring_dimensions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.icp_evidence_sources  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.icp_evidence_items    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.icp_matched_accounts  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.icp_powered_agents    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.icp_next_actions      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.icp_delta_changesets  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.icp_delta_changes     ENABLE ROW LEVEL SECURITY;

-- Helper: a CTE-able predicate. Inlined per table for readability.

-- icp_fit_engines — direct product check
CREATE POLICY icp_fit_engines_team_select ON public.icp_fit_engines
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.products pr
      JOIN public.portfolios p   ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = icp_fit_engines.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY icp_fit_engines_team_write ON public.icp_fit_engines
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.products pr
      JOIN public.portfolios p   ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = icp_fit_engines.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.products pr
      JOIN public.portfolios p   ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE pr.id = icp_fit_engines.product_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- For child tables we gate by joining back up to icp_fit_engines.
-- A single FOR ALL policy covers SELECT/INSERT/UPDATE/DELETE.

CREATE POLICY icp_sections_team_all ON public.icp_sections
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.icp_fit_engines e
      JOIN public.products pr     ON pr.id = e.product_id
      JOIN public.portfolios p    ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE e.id = icp_sections.icp_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY icp_fields_team_all ON public.icp_fields
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.icp_sections s
      JOIN public.icp_fit_engines e ON e.id = s.icp_id
      JOIN public.products pr       ON pr.id = e.product_id
      JOIN public.portfolios p      ON p.id = pr.portfolio_id
      JOIN public.team_members tm   ON tm.team_id = p.team_id
      WHERE s.id = icp_fields.section_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY icp_scoring_models_team_all ON public.icp_scoring_models
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.icp_fit_engines e
      JOIN public.products pr     ON pr.id = e.product_id
      JOIN public.portfolios p    ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE e.id = icp_scoring_models.icp_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY icp_scoring_dimensions_team_all ON public.icp_scoring_dimensions
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.icp_scoring_models m
      JOIN public.icp_fit_engines e ON e.id = m.icp_id
      JOIN public.products pr       ON pr.id = e.product_id
      JOIN public.portfolios p      ON p.id = pr.portfolio_id
      JOIN public.team_members tm   ON tm.team_id = p.team_id
      WHERE m.id = icp_scoring_dimensions.scoring_model_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY icp_evidence_sources_team_all ON public.icp_evidence_sources
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.icp_fit_engines e
      JOIN public.products pr     ON pr.id = e.product_id
      JOIN public.portfolios p    ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE e.id = icp_evidence_sources.icp_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY icp_evidence_items_team_all ON public.icp_evidence_items
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.icp_fit_engines e
      JOIN public.products pr     ON pr.id = e.product_id
      JOIN public.portfolios p    ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE e.id = icp_evidence_items.icp_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY icp_matched_accounts_team_all ON public.icp_matched_accounts
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.icp_fit_engines e
      JOIN public.products pr     ON pr.id = e.product_id
      JOIN public.portfolios p    ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE e.id = icp_matched_accounts.icp_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY icp_powered_agents_team_all ON public.icp_powered_agents
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.icp_fit_engines e
      JOIN public.products pr     ON pr.id = e.product_id
      JOIN public.portfolios p    ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE e.id = icp_powered_agents.icp_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY icp_next_actions_team_all ON public.icp_next_actions
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.icp_fit_engines e
      JOIN public.products pr     ON pr.id = e.product_id
      JOIN public.portfolios p    ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE e.id = icp_next_actions.icp_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY icp_delta_changesets_team_all ON public.icp_delta_changesets
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.icp_fit_engines e
      JOIN public.products pr     ON pr.id = e.product_id
      JOIN public.portfolios p    ON p.id = pr.portfolio_id
      JOIN public.team_members tm ON tm.team_id = p.team_id
      WHERE e.id = icp_delta_changesets.icp_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY icp_delta_changes_team_all ON public.icp_delta_changes
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.icp_delta_changesets cs
      JOIN public.icp_fit_engines e ON e.id = cs.icp_id
      JOIN public.products pr       ON pr.id = e.product_id
      JOIN public.portfolios p      ON p.id = pr.portfolio_id
      JOIN public.team_members tm   ON tm.team_id = p.team_id
      WHERE cs.id = icp_delta_changes.changeset_id
        AND tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- get_icp_fit_engine_for_product — denormalised snapshot in a single round-trip.
-- Returns the JSONB payload shape the frontend's ICPFitEngine type expects.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_icp_fit_engine_for_product(p_product_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_engine public.icp_fit_engines%ROWTYPE;
  v_user_id TEXT := public.get_current_clerk_user_id();
  v_authorized BOOLEAN;
  v_result JSONB;
BEGIN
  -- Authorisation: same predicate as the RLS policy.
  SELECT EXISTS (
    SELECT 1
    FROM public.products pr
    JOIN public.portfolios p   ON p.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = p_product_id
      AND tm.user_id = v_user_id
  ) INTO v_authorized;

  IF NOT v_authorized THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_engine
  FROM public.icp_fit_engines
  WHERE product_id = p_product_id
  ORDER BY updated_at DESC
  LIMIT 1;

  IF v_engine.id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_build_object(
    'id',                  v_engine.id,
    'name',                v_engine.name,
    'description',         COALESCE(v_engine.description, ''),
    'status',              v_engine.status,
    'version',             v_engine.version,
    'confidenceScore',     v_engine.confidence_score,
    'marketFitScore',      v_engine.market_fit_score,
    'completenessScore',   v_engine.completeness_score,
    'healthScore',         v_engine.health_score,
    'addressableAccounts', v_engine.addressable_accounts,
    'winRateUplift',       v_engine.win_rate_uplift,
    'revenueInfluenced',   v_engine.revenue_influenced,
    'agentsPowered',       v_engine.agents_powered,
    'whatVeeLearned',      COALESCE(to_jsonb(v_engine.what_vee_learned), '[]'::jsonb),
    'signalsTracked',      v_engine.signals_tracked,
    'dataFreshness',       COALESCE(v_engine.data_freshness, ''),
    'sourcesActive',       v_engine.sources_active,
    'modelVersion',        COALESCE(v_engine.model_version, ''),
    'lastRefreshed',       v_engine.last_refreshed,
    'sections', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id',                 s.id,
        'type',               s.type,
        'title',              s.title,
        'summary',            COALESCE(s.summary, ''),
        'confidence',         s.confidence,
        'completeness',       s.completeness,
        'impactOnFitScore',   s.impact_on_fit_score,
        'lastUpdated',        s.last_updated,
        'fields', (
          SELECT COALESCE(jsonb_agg(jsonb_build_object(
            'id',               f.id,
            'name',             f.name,
            'value',            f.value,
            'priority',         f.priority,
            'confidence',       f.confidence,
            'evidenceType',     f.evidence_type,
            'evidenceCount',    f.evidence_count,
            'reasoning',        COALESCE(f.reasoning, ''),
            'sourceReferences', COALESCE(to_jsonb(f.source_references), '[]'::jsonb),
            'locked',           f.locked,
            'userOverride',     f.user_override
          ) ORDER BY f.position), '[]'::jsonb)
          FROM public.icp_fields f
          WHERE f.section_id = s.id
        )
      ) ORDER BY s.position), '[]'::jsonb)
      FROM public.icp_sections s
      WHERE s.icp_id = v_engine.id
    ),
    'scoringModel', (
      SELECT jsonb_build_object(
        'id',                  m.id,
        'version',             m.version,
        'overallScore',        m.overall_score,
        'lastRecalculated',    m.last_recalculated,
        'topPositiveSignals',  COALESCE(to_jsonb(m.top_positive_signals), '[]'::jsonb),
        'topNegativeSignals',  COALESCE(to_jsonb(m.top_negative_signals), '[]'::jsonb),
        'dimensions', (
          SELECT COALESCE(jsonb_agg(jsonb_build_object(
            'name',             d.name,
            'weight',           d.weight,
            'currentScore',     d.current_score,
            'maxScore',         d.max_score,
            'confidence',       d.confidence,
            'evidenceSummary',  COALESCE(d.evidence_summary, ''),
            'positiveSignals',  COALESCE(to_jsonb(d.positive_signals), '[]'::jsonb),
            'negativeSignals',  COALESCE(to_jsonb(d.negative_signals), '[]'::jsonb)
          ) ORDER BY d.position), '[]'::jsonb)
          FROM public.icp_scoring_dimensions d
          WHERE d.scoring_model_id = m.id
        )
      )
      FROM public.icp_scoring_models m
      WHERE m.icp_id = v_engine.id
      ORDER BY m.last_recalculated DESC
      LIMIT 1
    ),
    'evidenceSources', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id',          es.id,
        'type',        es.type,
        'name',        es.name,
        'recordCount', es.record_count,
        'lastSynced',  COALESCE(es.last_synced_label, to_char(es.last_synced, 'YYYY-MM-DD HH24:MI:SSOF'))
      )), '[]'::jsonb)
      FROM public.icp_evidence_sources es
      WHERE es.icp_id = v_engine.id
    ),
    'matchedAccounts', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id',               ma.id,
        'name',             ma.name,
        'segment',          COALESCE(ma.segment, ''),
        'employeeRange',    COALESCE(ma.employee_range, ''),
        'fitScore',         ma.fit_score,
        'fitBand',          ma.fit_band,
        'topSignals',       COALESCE(to_jsonb(ma.top_signals), '[]'::jsonb),
        'recommendedAgent', COALESCE(ma.recommended_agent, ''),
        'status',           ma.status,
        'priority',         ma.priority
      ) ORDER BY ma.fit_score DESC), '[]'::jsonb)
      FROM public.icp_matched_accounts ma
      WHERE ma.icp_id = v_engine.id
    ),
    'agents', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id',            pa.id,
        'name',          pa.name,
        'category',      pa.category,
        'description',   COALESCE(pa.description, ''),
        'fieldsUsed',    COALESCE(to_jsonb(pa.fields_used), '[]'::jsonb),
        'status',        pa.status,
        'expectedValue', COALESCE(pa.expected_value, '')
      )), '[]'::jsonb)
      FROM public.icp_powered_agents pa
      WHERE pa.icp_id = v_engine.id
    ),
    'nextActions', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id',              na.id,
        'title',           na.title,
        'description',     COALESCE(na.description, ''),
        'impact',          na.impact,
        'confidenceGain',  na.confidence_gain,
        'recommendedNow',  na.recommended_now,
        'cta',             COALESCE(na.cta, '')
      ) ORDER BY na.position), '[]'::jsonb)
      FROM public.icp_next_actions na
      WHERE na.icp_id = v_engine.id
    ),
    'pendingDelta', (
      SELECT jsonb_build_object(
        'id',                       cs.id,
        'summary',                  cs.summary,
        'recommendedAction',        cs.recommended_action,
        'confidenceBefore',         cs.confidence_before,
        'confidenceAfter',          cs.confidence_after,
        'fitScoreBefore',           cs.fit_score_before,
        'fitScoreAfter',            cs.fit_score_after,
        'highFitAccountsBefore',    cs.high_fit_accounts_before,
        'highFitAccountsAfter',     cs.high_fit_accounts_after,
        'detectedAt',               cs.detected_at,
        'changes', (
          SELECT COALESCE(jsonb_agg(jsonb_build_object(
            'id',                dc.id,
            'fieldPath',         dc.field_path,
            'changeType',        dc.change_type,
            'currentValue',      COALESCE(dc.current_value, ''),
            'proposedValue',     COALESCE(dc.proposed_value, ''),
            'reason',            COALESCE(dc.reason, ''),
            'confidenceDelta',   dc.confidence_delta,
            'evidence',          COALESCE(to_jsonb(dc.evidence), '[]'::jsonb),
            'requiresApproval',  dc.requires_approval
          )), '[]'::jsonb)
          FROM public.icp_delta_changes dc
          WHERE dc.changeset_id = cs.id
        )
      )
      FROM public.icp_delta_changesets cs
      WHERE cs.icp_id = v_engine.id
        AND cs.status = 'pending'
      ORDER BY cs.detected_at DESC
      LIMIT 1
    )
  ) INTO v_result;

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_icp_fit_engine_for_product(UUID) TO authenticated, anon;

COMMENT ON FUNCTION public.get_icp_fit_engine_for_product IS
  'Returns the denormalised ICP Fit Engine snapshot for a product. Powers /icp-fit-engine.';

NOTIFY pgrst, 'reload schema';
