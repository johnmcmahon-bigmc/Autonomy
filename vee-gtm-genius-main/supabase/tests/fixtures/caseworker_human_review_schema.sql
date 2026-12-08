ALTER TABLE public.star_executions
  ADD COLUMN IF NOT EXISTS star_id uuid,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'queued',
  ADD COLUMN IF NOT EXISTS outputs jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS awaiting_async_node text,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.node_executions
  ADD COLUMN IF NOT EXISTS node_type text NOT NULL DEFAULT 'gatekeeperNode',
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS output_snapshot jsonb,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS public.star_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT 'Procedure',
  canvas_data jsonb NOT NULL DEFAULT '{"nodes":[],"edges":[]}'::jsonb
);
ALTER TABLE public.star_executions
  ADD CONSTRAINT star_executions_star_id_fkey
  FOREIGN KEY (star_id) REFERENCES public.star_definitions(id) ON DELETE CASCADE;

CREATE TABLE IF NOT EXISTS public.conversation_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid,
  service_area_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.conversation_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.conversation_sessions(id) ON DELETE CASCADE,
  star_execution_id uuid REFERENCES public.star_executions(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.case_conversation_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES public.service_cases(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.conversation_sessions(id) ON DELETE CASCADE,
  task_id uuid REFERENCES public.conversation_tasks(id) ON DELETE SET NULL,
  relationship text NOT NULL DEFAULT 'originated',
  created_at timestamptz NOT NULL DEFAULT now()
);
