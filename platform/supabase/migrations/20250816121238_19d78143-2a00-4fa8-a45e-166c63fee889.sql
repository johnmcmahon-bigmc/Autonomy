-- Create launches table
CREATE TABLE public.launches (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID NOT NULL,
  source_system TEXT CHECK (source_system IN ('linear', 'productboard', 'manual')),
  source_id TEXT,
  name TEXT NOT NULL,
  description TEXT,
  launch_date DATE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'locked', 'in_progress', 'completed', 'cancelled')),
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create launch_tasks table
CREATE TABLE public.launch_tasks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  launch_id UUID NOT NULL REFERENCES public.launches(id) ON DELETE CASCADE,
  stage TEXT NOT NULL CHECK (stage IN ('pre_launch', 'launch', 'post_launch')),
  sub_stage TEXT CHECK (sub_stage IN ('planning', 'content_assets', 'channels_motions', 'enablement', 'monitoring', 'retro')),
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done')),
  due_date DATE,
  owner_id TEXT,
  notify BOOLEAN DEFAULT false,
  notify_channel_id TEXT,
  ai_suggested BOOLEAN DEFAULT false,
  sort_order INTEGER,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on both tables
ALTER TABLE public.launches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.launch_tasks ENABLE ROW LEVEL SECURITY;

-- RLS policies for launches table
CREATE POLICY "Users can view launches for their products" 
ON public.launches 
FOR SELECT 
USING (EXISTS (
  SELECT 1
  FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = launches.product_id AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can create launches for their products" 
ON public.launches 
FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1
  FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = launches.product_id AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can update launches for their products" 
ON public.launches 
FOR UPDATE 
USING (EXISTS (
  SELECT 1
  FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = launches.product_id AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can delete launches for their products" 
ON public.launches 
FOR DELETE 
USING (EXISTS (
  SELECT 1
  FROM products pr
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE pr.id = launches.product_id AND tm.user_id = get_current_clerk_user_id()
));

-- RLS policies for launch_tasks table
CREATE POLICY "Users can view launch_tasks for their products" 
ON public.launch_tasks 
FOR SELECT 
USING (EXISTS (
  SELECT 1
  FROM launches l
  JOIN products pr ON pr.id = l.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE l.id = launch_tasks.launch_id AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can create launch_tasks for their products" 
ON public.launch_tasks 
FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1
  FROM launches l
  JOIN products pr ON pr.id = l.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE l.id = launch_tasks.launch_id AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can update launch_tasks for their products" 
ON public.launch_tasks 
FOR UPDATE 
USING (EXISTS (
  SELECT 1
  FROM launches l
  JOIN products pr ON pr.id = l.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE l.id = launch_tasks.launch_id AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can delete launch_tasks for their products" 
ON public.launch_tasks 
FOR DELETE 
USING (EXISTS (
  SELECT 1
  FROM launches l
  JOIN products pr ON pr.id = l.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE l.id = launch_tasks.launch_id AND tm.user_id = get_current_clerk_user_id()
));

-- Add indexes for performance
CREATE INDEX idx_launches_product_status_date ON public.launches(product_id, status, launch_date);
CREATE INDEX idx_launch_tasks_launch_stage_status ON public.launch_tasks(launch_id, stage, status, due_date);

-- Add trigger for updating updated_at timestamps
CREATE TRIGGER update_launches_updated_at
  BEFORE UPDATE ON public.launches
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_launch_tasks_updated_at
  BEFORE UPDATE ON public.launch_tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();