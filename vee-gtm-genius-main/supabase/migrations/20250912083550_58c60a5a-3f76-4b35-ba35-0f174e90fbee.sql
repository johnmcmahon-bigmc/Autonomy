-- Phase 1: Enhanced Data Model & Database Schema

-- First, let's extend the existing launch_messages table with new fields
ALTER TABLE public.launch_messages 
ADD COLUMN IF NOT EXISTS title text,
ADD COLUMN IF NOT EXISTS tags text[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS status text DEFAULT 'active',
ADD COLUMN IF NOT EXISTS include_in_digest boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS ai_summary text,
ADD COLUMN IF NOT EXISTS extracted_actions jsonb DEFAULT '[]',
ADD COLUMN IF NOT EXISTS attachments jsonb DEFAULT '[]',
ADD COLUMN IF NOT EXISTS edited_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS edit_count integer DEFAULT 0;

-- Update the message types to include the new ones from the spec
-- First check if the type uses an enum, if so we need to handle it properly
-- For now, let's make sure the type column can handle the new values

-- Create launch_post_replies for threaded conversations
CREATE TABLE IF NOT EXISTS public.launch_post_replies (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  message_id uuid NOT NULL REFERENCES public.launch_messages(id) ON DELETE CASCADE,
  parent_reply_id uuid REFERENCES public.launch_post_replies(id) ON DELETE CASCADE,
  author_id text NOT NULL,
  content text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  edited_at timestamp with time zone,
  edit_count integer DEFAULT 0,
  attachments jsonb DEFAULT '[]'
);

-- Create launch_post_tasks for tasks created from posts
CREATE TABLE IF NOT EXISTS public.launch_post_tasks (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  message_id uuid NOT NULL REFERENCES public.launch_messages(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  assignee_id text,
  assignee_role text,
  status text DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'completed', 'cancelled')),
  priority text DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  due_date date,
  created_by text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  completed_at timestamp with time zone
);

-- Create launch_post_mentions for @user/@role mentions
CREATE TABLE IF NOT EXISTS public.launch_post_mentions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  message_id uuid REFERENCES public.launch_messages(id) ON DELETE CASCADE,
  reply_id uuid REFERENCES public.launch_post_replies(id) ON DELETE CASCADE,
  mentioned_user_id text,
  mentioned_role text,
  mention_type text NOT NULL CHECK (mention_type IN ('user', 'role', 'channel')),
  notified_at timestamp with time zone,
  read_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT mention_target_check CHECK (
    (mentioned_user_id IS NOT NULL AND mentioned_role IS NULL) OR
    (mentioned_user_id IS NULL AND mentioned_role IS NOT NULL)
  )
);

-- Create launch_post_attachments for file uploads
CREATE TABLE IF NOT EXISTS public.launch_post_attachments (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  message_id uuid REFERENCES public.launch_messages(id) ON DELETE CASCADE,
  reply_id uuid REFERENCES public.launch_post_replies(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  file_type text NOT NULL,
  file_size bigint,
  storage_path text NOT NULL,
  preview_url text,
  uploaded_by text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Create post_edit_history for audit trail
CREATE TABLE IF NOT EXISTS public.post_edit_history (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  message_id uuid REFERENCES public.launch_messages(id) ON DELETE CASCADE,
  reply_id uuid REFERENCES public.launch_post_replies(id) ON DELETE CASCADE,
  edited_by text NOT NULL,
  previous_content text NOT NULL,
  edit_reason text,
  edited_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Create launch_digests for daily digest storage
CREATE TABLE IF NOT EXISTS public.launch_digests (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  launch_id uuid NOT NULL,
  digest_date date NOT NULL DEFAULT CURRENT_DATE,
  status text DEFAULT 'draft' CHECK (status IN ('draft', 'pending_approval', 'approved', 'delivered')),
  content_json jsonb NOT NULL DEFAULT '{}',
  ai_summary text,
  risks jsonb DEFAULT '[]',
  opportunities jsonb DEFAULT '[]',
  actions jsonb DEFAULT '[]',
  created_by text,
  approved_by text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  approved_at timestamp with time zone,
  delivered_at timestamp with time zone,
  UNIQUE(launch_id, digest_date)
);

-- Create digest_recipients for delivery tracking
CREATE TABLE IF NOT EXISTS public.digest_recipients (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  digest_id uuid NOT NULL REFERENCES public.launch_digests(id) ON DELETE CASCADE,
  recipient_id text NOT NULL,
  delivery_channel text NOT NULL CHECK (delivery_channel IN ('in_app', 'slack', 'email')),
  delivered_at timestamp with time zone,
  read_at timestamp with time zone,
  clicked_at timestamp with time zone,
  delivery_status text DEFAULT 'pending' CHECK (delivery_status IN ('pending', 'delivered', 'failed', 'bounced')),
  error_message text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Create digest_feedback for user ratings
CREATE TABLE IF NOT EXISTS public.digest_feedback (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  digest_id uuid NOT NULL REFERENCES public.launch_digests(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  rating integer CHECK (rating BETWEEN 1 AND 5),
  feedback_text text,
  usefulness_rating integer CHECK (usefulness_rating BETWEEN 1 AND 5),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(digest_id, user_id)
);

-- Enable RLS on all new tables
ALTER TABLE public.launch_post_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.launch_post_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.launch_post_mentions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.launch_post_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_edit_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.launch_digests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.digest_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.digest_feedback ENABLE ROW LEVEL SECURITY;

-- RLS Policies for launch_post_replies
CREATE POLICY "Users can view replies for their launches" 
ON public.launch_post_replies FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM launch_messages lm
  JOIN launches l ON l.id = lm.launch_id
  JOIN products pr ON pr.id = l.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE lm.id = launch_post_replies.message_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can create replies for their launches" 
ON public.launch_post_replies FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1 FROM launch_messages lm
  JOIN launches l ON l.id = lm.launch_id
  JOIN products pr ON pr.id = l.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE lm.id = launch_post_replies.message_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can update their own replies" 
ON public.launch_post_replies FOR UPDATE 
USING (author_id = get_current_clerk_user_id());

CREATE POLICY "Users can delete their own replies" 
ON public.launch_post_replies FOR DELETE 
USING (author_id = get_current_clerk_user_id());

-- RLS Policies for launch_post_tasks
CREATE POLICY "Users can manage tasks for their launches" 
ON public.launch_post_tasks FOR ALL 
USING (EXISTS (
  SELECT 1 FROM launch_messages lm
  JOIN launches l ON l.id = lm.launch_id
  JOIN products pr ON pr.id = l.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE lm.id = launch_post_tasks.message_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- RLS Policies for launch_post_mentions
CREATE POLICY "Users can view mentions for their launches" 
ON public.launch_post_mentions FOR SELECT 
USING (
  mentioned_user_id = get_current_clerk_user_id() OR
  EXISTS (
    SELECT 1 FROM launch_messages lm
    JOIN launches l ON l.id = lm.launch_id
    JOIN products pr ON pr.id = l.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE lm.id = launch_post_mentions.message_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can create mentions for their launches" 
ON public.launch_post_mentions FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1 FROM launch_messages lm
  JOIN launches l ON l.id = lm.launch_id
  JOIN products pr ON pr.id = l.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE lm.id = launch_post_mentions.message_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- RLS Policies for launch_post_attachments
CREATE POLICY "Users can manage attachments for their launches" 
ON public.launch_post_attachments FOR ALL 
USING (EXISTS (
  SELECT 1 FROM launch_messages lm
  JOIN launches l ON l.id = lm.launch_id
  JOIN products pr ON pr.id = l.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE lm.id = launch_post_attachments.message_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- RLS Policies for post_edit_history
CREATE POLICY "Users can view edit history for their launches" 
ON public.post_edit_history FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM launch_messages lm
  JOIN launches l ON l.id = lm.launch_id
  JOIN products pr ON pr.id = l.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE lm.id = post_edit_history.message_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- RLS Policies for launch_digests
CREATE POLICY "Users can view digests for their launches" 
ON public.launch_digests FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM launches l
  JOIN products pr ON pr.id = l.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE l.id = launch_digests.launch_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can manage digests for their launches" 
ON public.launch_digests FOR ALL 
USING (EXISTS (
  SELECT 1 FROM launches l
  JOIN products pr ON pr.id = l.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE l.id = launch_digests.launch_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- RLS Policies for digest_recipients
CREATE POLICY "Users can view their own digest receipts" 
ON public.digest_recipients FOR SELECT 
USING (
  recipient_id = get_current_clerk_user_id() OR
  EXISTS (
    SELECT 1 FROM launch_digests ld
    JOIN launches l ON l.id = ld.launch_id
    JOIN products pr ON pr.id = l.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE ld.id = digest_recipients.digest_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can manage digest recipients for their launches" 
ON public.digest_recipients FOR ALL 
USING (EXISTS (
  SELECT 1 FROM launch_digests ld
  JOIN launches l ON l.id = ld.launch_id
  JOIN products pr ON pr.id = l.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE ld.id = digest_recipients.digest_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- RLS Policies for digest_feedback
CREATE POLICY "Users can view feedback for their launches" 
ON public.digest_feedback FOR SELECT 
USING (
  user_id = get_current_clerk_user_id() OR
  EXISTS (
    SELECT 1 FROM launch_digests ld
    JOIN launches l ON l.id = ld.launch_id
    JOIN products pr ON pr.id = l.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE ld.id = digest_feedback.digest_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can manage their own digest feedback" 
ON public.digest_feedback FOR ALL 
USING (user_id = get_current_clerk_user_id());

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_launch_post_replies_message_id ON public.launch_post_replies(message_id);
CREATE INDEX IF NOT EXISTS idx_launch_post_replies_parent_reply_id ON public.launch_post_replies(parent_reply_id);
CREATE INDEX IF NOT EXISTS idx_launch_post_tasks_message_id ON public.launch_post_tasks(message_id);
CREATE INDEX IF NOT EXISTS idx_launch_post_tasks_assignee_id ON public.launch_post_tasks(assignee_id);
CREATE INDEX IF NOT EXISTS idx_launch_post_tasks_status ON public.launch_post_tasks(status);
CREATE INDEX IF NOT EXISTS idx_launch_post_mentions_message_id ON public.launch_post_mentions(message_id);
CREATE INDEX IF NOT EXISTS idx_launch_post_mentions_mentioned_user_id ON public.launch_post_mentions(mentioned_user_id);
CREATE INDEX IF NOT EXISTS idx_launch_post_attachments_message_id ON public.launch_post_attachments(message_id);
CREATE INDEX IF NOT EXISTS idx_launch_digests_launch_id ON public.launch_digests(launch_id);
CREATE INDEX IF NOT EXISTS idx_launch_digests_digest_date ON public.launch_digests(digest_date);
CREATE INDEX IF NOT EXISTS idx_digest_recipients_digest_id ON public.digest_recipients(digest_id);
CREATE INDEX IF NOT EXISTS idx_digest_recipients_recipient_id ON public.digest_recipients(recipient_id);

-- Add updated_at triggers for relevant tables
CREATE OR REPLACE FUNCTION trigger_set_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_timestamp_launch_post_replies
  BEFORE UPDATE ON public.launch_post_replies
  FOR EACH ROW
  EXECUTE PROCEDURE trigger_set_timestamp();

CREATE TRIGGER set_timestamp_launch_post_tasks
  BEFORE UPDATE ON public.launch_post_tasks
  FOR EACH ROW
  EXECUTE PROCEDURE trigger_set_timestamp();

CREATE TRIGGER set_timestamp_launch_digests
  BEFORE UPDATE ON public.launch_digests
  FOR EACH ROW
  EXECUTE PROCEDURE trigger_set_timestamp();