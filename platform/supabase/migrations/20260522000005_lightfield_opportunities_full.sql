-- Migration: expand lightfield_opportunities columns to capture the full
-- payload Lightfield returns for each opportunity.
--
-- Original schema (migration 20260522000001) covered the obvious scalars
-- — name, stage, value, close_date, etc. — and lumped everything else
-- into the `raw` jsonb column. After confirming the actual API shape
-- against a live workspace, the following fields are worth promoting to
-- typed columns because they're used either by the NL filter parser or
-- by downstream agents:
--
--   * next_step / close_reason / ai_summary / external_url — useful for
--     filtering and surfacing in previews
--   * external_id — for joining against the user's own CRM if they
--     migrated from another system
--   * owner_member_id / created_by_member_id — the raw Lightfield member
--     IDs (owner_email / owner_name are resolved via /v1/members at sync
--     time)
--   * contact_lightfield_ids / meeting_lightfield_ids /
--     note_lightfield_ids / task_lightfield_ids — array of related entity
--     IDs so agents can fan out without re-hitting the API
--   * buying_committee — { champion: [...], evaluator: [...],
--     procurement: [...], budget_holder: [...], contract_signer: [...],
--     final_decision_maker: [...], implementation_partner: [...],
--     legal: [...] } — keyed by canonical role name

ALTER TABLE public.lightfield_opportunities
  ADD COLUMN IF NOT EXISTS next_step             text,
  ADD COLUMN IF NOT EXISTS close_reason          text,
  ADD COLUMN IF NOT EXISTS ai_summary            text,
  ADD COLUMN IF NOT EXISTS external_url          text,
  ADD COLUMN IF NOT EXISTS external_id           text,
  ADD COLUMN IF NOT EXISTS owner_member_id       text,
  ADD COLUMN IF NOT EXISTS created_by_member_id  text,
  ADD COLUMN IF NOT EXISTS contact_lightfield_ids text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS meeting_lightfield_ids text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS note_lightfield_ids    text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS task_lightfield_ids    text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS buying_committee       jsonb  DEFAULT '{}'::jsonb;

-- Also expose external_url / external_id / owner_member_id on the other
-- record tables we sync. These are universal Lightfield fields (httpLink
-- and externalId appear on every object) — no harm in capturing them.
ALTER TABLE public.lightfield_accounts
  ADD COLUMN IF NOT EXISTS external_url           text,
  ADD COLUMN IF NOT EXISTS external_id            text,
  ADD COLUMN IF NOT EXISTS owner_member_id        text,
  ADD COLUMN IF NOT EXISTS ai_summary             text,
  ADD COLUMN IF NOT EXISTS contact_lightfield_ids     text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS opportunity_lightfield_ids text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS meeting_lightfield_ids     text[] DEFAULT '{}';

ALTER TABLE public.lightfield_contacts
  ADD COLUMN IF NOT EXISTS external_url           text,
  ADD COLUMN IF NOT EXISTS external_id            text,
  ADD COLUMN IF NOT EXISTS linkedin_url           text,
  ADD COLUMN IF NOT EXISTS phone                  text,
  ADD COLUMN IF NOT EXISTS opportunity_lightfield_ids text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS meeting_lightfield_ids     text[] DEFAULT '{}';

ALTER TABLE public.lightfield_meetings
  ADD COLUMN IF NOT EXISTS external_url           text,
  ADD COLUMN IF NOT EXISTS external_id            text,
  ADD COLUMN IF NOT EXISTS owner_member_id        text;

ALTER TABLE public.lightfield_notes
  ADD COLUMN IF NOT EXISTS external_url           text,
  ADD COLUMN IF NOT EXISTS external_id            text,
  ADD COLUMN IF NOT EXISTS author_member_id       text;

ALTER TABLE public.lightfield_tasks
  ADD COLUMN IF NOT EXISTS external_url           text,
  ADD COLUMN IF NOT EXISTS external_id            text,
  ADD COLUMN IF NOT EXISTS owner_member_id        text;

CREATE INDEX IF NOT EXISTS lightfield_opportunities_owner_idx
  ON public.lightfield_opportunities (integration_id, owner_member_id);
