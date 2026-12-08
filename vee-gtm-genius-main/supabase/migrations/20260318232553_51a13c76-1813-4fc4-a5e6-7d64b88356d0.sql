
-- Workspace sessions for conversation persistence
CREATE TABLE public.workspace_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT 'New Chat',
  star_id uuid REFERENCES public.star_definitions(id) ON DELETE SET NULL,
  workspace_mode text NOT NULL DEFAULT 'flow',
  canvas_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Workspace messages
CREATE TABLE public.workspace_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid REFERENCES public.workspace_sessions(id) ON DELETE CASCADE NOT NULL,
  role text NOT NULL,
  content text NOT NULL DEFAULT '',
  tool_calls jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX idx_workspace_sessions_user ON public.workspace_sessions(user_id);
CREATE INDEX idx_workspace_messages_session ON public.workspace_messages(session_id);

-- RLS
ALTER TABLE public.workspace_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own sessions"
  ON public.workspace_sessions
  FOR ALL
  USING (user_id = current_setting('app.current_user_id', true))
  WITH CHECK (user_id = current_setting('app.current_user_id', true));

CREATE POLICY "Users can manage messages in own sessions"
  ON public.workspace_messages
  FOR ALL
  USING (session_id IN (SELECT id FROM public.workspace_sessions WHERE user_id = current_setting('app.current_user_id', true)))
  WITH CHECK (session_id IN (SELECT id FROM public.workspace_sessions WHERE user_id = current_setting('app.current_user_id', true)));

-- Updated_at trigger
CREATE TRIGGER set_workspace_sessions_updated_at
  BEFORE UPDATE ON public.workspace_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
