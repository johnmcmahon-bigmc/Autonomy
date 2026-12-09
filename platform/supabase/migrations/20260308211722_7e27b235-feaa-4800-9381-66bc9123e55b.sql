
-- Enums for STAR definitions
CREATE TYPE public.star_direction AS ENUM (
  'product_to_sales',
  'sales_to_product',
  'marketing_to_product',
  'product_to_marketing',
  'cross_functional'
);

CREATE TYPE public.star_trigger_type AS ENUM (
  'webhook',
  'schedule',
  'manual',
  'event'
);

CREATE TYPE public.star_autonomy_level AS ENUM (
  'auto',
  'notify',
  'approve'
);

CREATE TYPE public.star_event_status AS ENUM (
  'pending',
  'matched',
  'ignored'
);

CREATE TYPE public.star_execution_status AS ENUM (
  'queued',
  'running',
  'awaiting_approval',
  'approved',
  'completed',
  'failed'
);

-- star_definitions table
CREATE TABLE public.star_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  name text NOT NULL,
  description text,
  direction star_direction NOT NULL DEFAULT 'cross_functional',
  trigger_type star_trigger_type NOT NULL DEFAULT 'manual',
  trigger_config jsonb DEFAULT '{}'::jsonb,
  context_scope jsonb DEFAULT '[]'::jsonb,
  action_chain jsonb DEFAULT '[]'::jsonb,
  autonomy_level star_autonomy_level NOT NULL DEFAULT 'approve',
  delivery_channels text[] DEFAULT '{}',
  enabled boolean NOT NULL DEFAULT true,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- star_events table
CREATE TABLE public.star_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  source text NOT NULL,
  event_type text NOT NULL,
  event_data jsonb DEFAULT '{}'::jsonb,
  matched_star_id uuid REFERENCES public.star_definitions(id) ON DELETE SET NULL,
  status star_event_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- star_executions table
CREATE TABLE public.star_executions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  star_id uuid NOT NULL REFERENCES public.star_definitions(id) ON DELETE CASCADE,
  trigger_event_id uuid REFERENCES public.star_events(id) ON DELETE SET NULL,
  status star_execution_status NOT NULL DEFAULT 'queued',
  outputs jsonb DEFAULT '{}'::jsonb,
  approval_decision text,
  approved_by text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX idx_star_definitions_org ON public.star_definitions(organization_id);
CREATE INDEX idx_star_events_org ON public.star_events(organization_id);
CREATE INDEX idx_star_events_status ON public.star_events(status);
CREATE INDEX idx_star_executions_star ON public.star_executions(star_id);
CREATE INDEX idx_star_executions_status ON public.star_executions(status);

-- Updated_at triggers
CREATE TRIGGER set_star_definitions_updated_at
  BEFORE UPDATE ON public.star_definitions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Enable RLS
ALTER TABLE public.star_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.star_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.star_executions ENABLE ROW LEVEL SECURITY;

-- RLS policies using existing clerk user pattern
CREATE POLICY "Users can view star_definitions in their org"
  ON public.star_definitions FOR SELECT TO authenticated
  USING (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY "Users can insert star_definitions in their org"
  ON public.star_definitions FOR INSERT TO authenticated
  WITH CHECK (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY "Users can update star_definitions in their org"
  ON public.star_definitions FOR UPDATE TO authenticated
  USING (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY "Users can delete star_definitions in their org"
  ON public.star_definitions FOR DELETE TO authenticated
  USING (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY "Users can view star_events in their org"
  ON public.star_events FOR SELECT TO authenticated
  USING (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY "Users can insert star_events in their org"
  ON public.star_events FOR INSERT TO authenticated
  WITH CHECK (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY "Users can view star_executions for their org"
  ON public.star_executions FOR SELECT TO authenticated
  USING (
    star_id IN (
      SELECT sd.id FROM public.star_definitions sd
      WHERE sd.organization_id IN (
        SELECT t.organization_id FROM public.teams t
        JOIN public.team_members tm ON tm.team_id = t.id
        WHERE tm.user_id = public.get_current_clerk_user_id()
      )
    )
  );

CREATE POLICY "Users can update star_executions for their org"
  ON public.star_executions FOR UPDATE TO authenticated
  USING (
    star_id IN (
      SELECT sd.id FROM public.star_definitions sd
      WHERE sd.organization_id IN (
        SELECT t.organization_id FROM public.teams t
        JOIN public.team_members tm ON tm.team_id = t.id
        WHERE tm.user_id = public.get_current_clerk_user_id()
      )
    )
  );
