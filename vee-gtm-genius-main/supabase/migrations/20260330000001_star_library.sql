-- Migration: Create star_library table for the public Discover marketplace
-- This table holds the 154 pre-built agents. It is GLOBAL (no org_id) and
-- read-only for end users. Public SELECT RLS allows pre-login browsing.

CREATE TABLE public.star_library (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id            text NOT NULL UNIQUE,          -- stable ID, e.g. "mkt_001"
  name                text NOT NULL,
  description         text,
  category            text NOT NULL,                 -- "Market Intelligence & Base Enrichment"
  direction           text NOT NULL,                 -- free text, e.g. "CRM -> Internal"
  trigger_type        text NOT NULL,                 -- "schedule" | "webhook" | "event"
  primary_beneficiary text,
  builder             text NOT NULL DEFAULT 'Vee',   -- "Vee" | "Community"
  context_scope       jsonb DEFAULT '[]',            -- GET data source platform names
  action_chain        jsonb DEFAULT '[]',            -- legacy compat / structured steps
  canvas_data         jsonb DEFAULT NULL,            -- React Flow {nodes, edges}
  delivery_channels   text[] DEFAULT '{}',
  is_featured         boolean NOT NULL DEFAULT false,
  value_score         integer NOT NULL DEFAULT 0,    -- 0-154, higher = shown first
  created_at          timestamptz NOT NULL DEFAULT now()
);

-- Public read access — no auth required (powers pre-login Discover page)
ALTER TABLE public.star_library ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view star_library"
  ON public.star_library FOR SELECT
  TO public USING (true);

-- Service role manages library (for seeding via migrations and admin ops)
CREATE POLICY "Service role manages star_library"
  ON public.star_library FOR ALL
  TO service_role USING (true);

-- Index for common query patterns on the Discover page
CREATE INDEX idx_star_library_category    ON public.star_library (category);
CREATE INDEX idx_star_library_value_score ON public.star_library (value_score DESC);
CREATE INDEX idx_star_library_builder     ON public.star_library (builder);
