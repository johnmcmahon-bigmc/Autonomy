
-- 1) Launch owner: add Slack user id to launches
ALTER TABLE public.launches
ADD COLUMN IF NOT EXISTS launch_owner_id text NULL;

-- 2) Stage ownership: create launch_stages table
CREATE TABLE IF NOT EXISTS public.launch_stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  launch_id uuid NOT NULL REFERENCES public.launches(id) ON DELETE CASCADE,
  stage_key text NOT NULL CHECK (stage_key IN ('pre_launch','launch','post_launch')),
  name text NOT NULL,
  stage_owner_id text NULL, -- Slack user id (nullable per spec)
  sort_order int NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (launch_id, stage_key)
);

-- Index for performance
CREATE INDEX IF NOT EXISTS idx_launch_stages_launch_id ON public.launch_stages(launch_id);

-- Enable RLS
ALTER TABLE public.launch_stages ENABLE ROW LEVEL SECURITY;

-- RLS: users can select launch_stages for their products
CREATE POLICY IF NOT EXISTS "Users can view launch_stages for their products"
ON public.launch_stages
FOR SELECT
USING (EXISTS (
  SELECT 1
  FROM public.launches l
  JOIN public.products pr ON pr.id = l.product_id
  JOIN public.portfolios p ON p.id = pr.portfolio_id
  JOIN public.team_members tm ON tm.team_id = p.team_id
  WHERE l.id = launch_stages.launch_id AND tm.user_id = get_current_clerk_user_id()
));

-- RLS: users can create launch_stages for their products
CREATE POLICY IF NOT EXISTS "Users can create launch_stages for their products"
ON public.launch_stages
FOR INSERT
WITH CHECK (EXISTS (
  SELECT 1
  FROM public.launches l
  JOIN public.products pr ON pr.id = l.product_id
  JOIN public.portfolios p ON p.id = pr.portfolio_id
  JOIN public.team_members tm ON tm.team_id = p.team_id
  WHERE l.id = launch_stages.launch_id AND tm.user_id = get_current_clerk_user_id()
));

-- RLS: users can update launch_stages for their products
CREATE POLICY IF NOT EXISTS "Users can update launch_stages for their products"
ON public.launch_stages
FOR UPDATE
USING (EXISTS (
  SELECT 1
  FROM public.launches l
  JOIN public.products pr ON pr.id = l.product_id
  JOIN public.portfolios p ON p.id = pr.portfolio_id
  JOIN public.team_members tm ON tm.team_id = p.team_id
  WHERE l.id = launch_stages.launch_id AND tm.user_id = get_current_clerk_user_id()
));

-- RLS: users can delete launch_stages for their products
CREATE POLICY IF NOT EXISTS "Users can delete launch_stages for their products"
ON public.launch_stages
FOR DELETE
USING (EXISTS (
  SELECT 1
  FROM public.launches l
  JOIN public.products pr ON pr.id = l.product_id
  JOIN public.portfolios p ON p.id = pr.portfolio_id
  JOIN public.team_members tm ON tm.team_id = p.team_id
  WHERE l.id = launch_stages.launch_id AND tm.user_id = get_current_clerk_user_id()
));

-- Trigger to maintain updated_at
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'update_launch_stages_updated_at'
  ) THEN
    CREATE TRIGGER update_launch_stages_updated_at
      BEFORE UPDATE ON public.launch_stages
      FOR EACH ROW
      EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END$$;

-- 3) Task owner: add task_owner_id (Slack user id) to launch_tasks and backfill
ALTER TABLE public.launch_tasks
ADD COLUMN IF NOT EXISTS task_owner_id text NULL;

-- Backfill task_owner_id from existing owner_id when present
UPDATE public.launch_tasks
SET task_owner_id = owner_id
WHERE task_owner_id IS NULL AND owner_id IS NOT NULL;

-- Optional: add a partial index to find unassigned tasks quickly (for future enforcement/cleanup)
CREATE INDEX IF NOT EXISTS idx_launch_tasks_unassigned_owner
ON public.launch_tasks(launch_id)
WHERE task_owner_id IS NULL;

-- 4) Slack directory cache table
CREATE TABLE IF NOT EXISTS public.slack_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  slack_user_id text NOT NULL,
  display_name text,
  email text,
  avatar_url text,
  is_bot boolean DEFAULT false,
  is_deleted boolean DEFAULT false,
  timezone text NULL,
  profile jsonb NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (integration_id, slack_user_id)
);

-- Indexes for lookup
CREATE INDEX IF NOT EXISTS idx_slack_users_integration ON public.slack_users(integration_id);
CREATE INDEX IF NOT EXISTS idx_slack_users_email ON public.slack_users(email);

-- Enable RLS
ALTER TABLE public.slack_users ENABLE ROW LEVEL SECURITY;

-- Service role manages the directory (edge function will use service role)
CREATE POLICY IF NOT EXISTS "Service role can manage slack_users"
ON public.slack_users
FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

-- Team members can view slack_users for their integration
CREATE POLICY IF NOT EXISTS "Users can view slack_users for their integrations"
ON public.slack_users
FOR SELECT
USING (EXISTS (
  SELECT 1
  FROM public.integrations i
  JOIN public.products pr ON pr.id = i.product_id
  JOIN public.portfolios p ON p.id = pr.portfolio_id
  JOIN public.team_members tm ON tm.team_id = p.team_id
  WHERE i.id = slack_users.integration_id
    AND tm.user_id = get_current_clerk_user_id()
));

-- Trigger to maintain updated_at
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'update_slack_users_updated_at'
  ) THEN
    CREATE TRIGGER update_slack_users_updated_at
      BEFORE UPDATE ON public.slack_users
      FOR EACH ROW
      EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END$$;

-- 5) Seed default stages for all existing launches if missing
INSERT INTO public.launch_stages (launch_id, stage_key, name, sort_order)
SELECT l.id,
       s.stage_key,
       initcap(replace(s.stage_key, '_', ' ')) AS name,
       s.sort_order
FROM public.launches l
CROSS JOIN (VALUES
  ('pre_launch', 1),
  ('launch', 2),
  ('post_launch', 3)
) AS s(stage_key, sort_order)
LEFT JOIN public.launch_stages ls
  ON ls.launch_id = l.id AND ls.stage_key = s.stage_key
WHERE ls.id IS NULL;
