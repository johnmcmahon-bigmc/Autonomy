-- HubSpot custom object support + unified sync_source column on peer sync log tables.
--
-- Why: The user's HubSpot portal contains Service pipelines (Customer Support, Customer
-- Success, Implementation and Projects, Customer Insight Reports) as well as potential
-- custom objects. The app currently has no way to store arbitrary HubSpot custom objects,
-- and only hubspot_sync_logs distinguishes manual vs automated_nightly. This migration
-- closes both gaps.

-- ── 1. hubspot_custom_object_records ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.hubspot_custom_object_records (
  id                 uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id     uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  object_type_id     text        NOT NULL,           -- e.g. "2-1234567" or "companies" for standard objects
  object_name        text        NOT NULL,           -- human readable, e.g. "Customer Insight Report"
  hubspot_id         text        NOT NULL,
  properties         jsonb       NOT NULL DEFAULT '{}'::jsonb,
  hubspot_created_at timestamptz,
  hubspot_updated_at timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hubspot_custom_object_records_unique
    UNIQUE (integration_id, object_type_id, hubspot_id)
);

CREATE INDEX IF NOT EXISTS hubspot_custom_object_records_integration_type_idx
  ON public.hubspot_custom_object_records (integration_id, object_type_id);

ALTER TABLE public.hubspot_custom_object_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role bypass for hubspot_custom_object_records"
  ON public.hubspot_custom_object_records;
CREATE POLICY "Service role bypass for hubspot_custom_object_records"
  ON public.hubspot_custom_object_records FOR ALL
  TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Team members can view hubspot_custom_object_records"
  ON public.hubspot_custom_object_records;
CREATE POLICY "Team members can view hubspot_custom_object_records"
  ON public.hubspot_custom_object_records FOR SELECT
  TO authenticated
  USING (
    integration_id IN (
      SELECT i.id FROM public.integrations i
      JOIN public.products p ON p.id = i.product_id
      JOIN public.portfolios pf ON pf.id = p.portfolio_id
      JOIN public.team_members tm ON tm.team_id = pf.team_id
      WHERE tm.user_id = auth.uid()::text
    )
  );

-- ── 2. Add sync_source column to peer integration sync log tables ──────────
-- Mirrors hubspot_sync_logs.sync_source (values: 'manual' | 'automated_nightly').
-- Wrapped in DO blocks so the migration is idempotent even if some peer tables
-- haven't been created yet in older environments.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='linear_sync_logs') THEN
    ALTER TABLE public.linear_sync_logs
      ADD COLUMN IF NOT EXISTS sync_source text NOT NULL DEFAULT 'manual';
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='productboard_sync_logs') THEN
    ALTER TABLE public.productboard_sync_logs
      ADD COLUMN IF NOT EXISTS sync_source text NOT NULL DEFAULT 'manual';
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='canny_sync_logs') THEN
    ALTER TABLE public.canny_sync_logs
      ADD COLUMN IF NOT EXISTS sync_source text NOT NULL DEFAULT 'manual';
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='prodpad_sync_logs') THEN
    ALTER TABLE public.prodpad_sync_logs
      ADD COLUMN IF NOT EXISTS sync_source text NOT NULL DEFAULT 'manual';
  END IF;
END $$;
