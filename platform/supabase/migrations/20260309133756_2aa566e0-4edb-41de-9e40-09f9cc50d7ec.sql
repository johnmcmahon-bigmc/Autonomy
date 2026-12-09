
-- Create closed_lost_analyses table
CREATE TABLE public.closed_lost_analyses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  integration_id uuid NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  deal_hubspot_id text NOT NULL,
  deal_name text,
  loss_category text NOT NULL DEFAULT 'other',
  loss_summary text,
  ai_recommendation text,
  productboard_pushed boolean NOT NULL DEFAULT false,
  slack_notified boolean NOT NULL DEFAULT false,
  analyzed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Index for daily lookups
CREATE INDEX idx_closed_lost_analyses_org ON public.closed_lost_analyses(organization_id);
CREATE INDEX idx_closed_lost_analyses_analyzed ON public.closed_lost_analyses(analyzed_at DESC);

-- Enable RLS
ALTER TABLE public.closed_lost_analyses ENABLE ROW LEVEL SECURITY;

-- RLS policy: org members can read
CREATE POLICY "org_members_read_closed_lost"
  ON public.closed_lost_analyses
  FOR SELECT
  TO authenticated
  USING (
    organization_id IN (
      SELECT t.organization_id
      FROM public.team_members tm
      JOIN public.teams t ON t.id = tm.team_id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- Service role can insert (edge function uses service role key)
CREATE POLICY "service_insert_closed_lost"
  ON public.closed_lost_analyses
  FOR INSERT
  WITH CHECK (true);

-- Updated at trigger
CREATE TRIGGER set_closed_lost_analyses_updated_at
  BEFORE UPDATE ON public.closed_lost_analyses
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
