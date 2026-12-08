-- ─────────────────────────────────────────────────────────────────────────
-- sales_enquiries — lead capture for Ultra (and any future sales-led plan)
--
-- Populated by the contact-sales edge function. Service-role only; the
-- table is not exposed to authenticated clients (RLS denies all by default
-- once enabled with no policies).
-- ─────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.sales_enquiries (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan          TEXT NOT NULL,
  name          TEXT NOT NULL,
  work_email    TEXT NOT NULL,
  company       TEXT NOT NULL,
  team_size     TEXT,
  use_case      TEXT,
  source        TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS sales_enquiries_created_idx
  ON public.sales_enquiries (created_at DESC);

ALTER TABLE public.sales_enquiries ENABLE ROW LEVEL SECURITY;
-- No policies: service-role-only access. The contact-sales edge function
-- uses the service-role key which bypasses RLS.

COMMENT ON TABLE public.sales_enquiries IS
  'Lead capture from public pricing page Ultra contact form. Populated by contact-sales edge function. Service-role only.';
