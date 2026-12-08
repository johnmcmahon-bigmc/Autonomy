DO $$ BEGIN CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE public.star_executions
  ADD COLUMN IF NOT EXISTS star_id uuid,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'queued',
  ADD COLUMN IF NOT EXISTS outputs jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS awaiting_async_node text,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS started_at timestamptz,
  ADD COLUMN IF NOT EXISTS completed_at timestamptz;
ALTER TABLE public.node_executions
  ADD COLUMN IF NOT EXISTS node_type text NOT NULL DEFAULT 'triggerNode',
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS input_snapshot jsonb,
  ADD COLUMN IF NOT EXISTS output_snapshot jsonb,
  ADD COLUMN IF NOT EXISTS error_message text,
  ADD COLUMN IF NOT EXISTS started_at timestamptz,
  ADD COLUMN IF NOT EXISTS completed_at timestamptz;

CREATE TABLE public.star_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  canvas_data jsonb NOT NULL DEFAULT '{"nodes":[],"edges":[]}'::jsonb
);
ALTER TABLE public.star_executions ADD CONSTRAINT star_executions_star_fk FOREIGN KEY(star_id) REFERENCES public.star_definitions(id);
CREATE TABLE public.service_area_procedures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_area_id uuid NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  star_definition_id uuid NOT NULL REFERENCES public.star_definitions(id) ON DELETE CASCADE,
  procedure_key text NOT NULL,
  status text NOT NULL DEFAULT 'draft'
);

CREATE OR REPLACE FUNCTION public.get_node_executions_for_user(p_user_id text,p_execution_id uuid)
RETURNS SETOF public.node_executions LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
  SELECT ne.* FROM public.node_executions ne
  JOIN public.star_executions se ON se.id=ne.execution_id
  JOIN public.star_definitions sd ON sd.id=se.star_id
  WHERE ne.execution_id=p_execution_id
    AND sd.organization_id IN (
      SELECT t.organization_id FROM public.teams t JOIN public.team_members tm ON tm.team_id=t.id WHERE tm.user_id=p_user_id
    );
$$;
