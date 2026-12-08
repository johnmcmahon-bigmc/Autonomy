-- Drop and recreate oauth_states table with proper structure
DROP TABLE IF EXISTS public.oauth_states CASCADE;

CREATE TABLE public.oauth_states (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  state text NOT NULL UNIQUE,
  product_id uuid,
  user_id text,
  provider text NOT NULL,
  redirect_to text,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.oauth_states ENABLE ROW LEVEL SECURITY;

-- Create policies for oauth_states (service role can manage all records)
CREATE POLICY "Service role can manage oauth states" 
ON public.oauth_states 
FOR ALL 
USING (true);

-- Create index for performance
CREATE INDEX idx_oauth_states_state_provider ON public.oauth_states(state, provider);
CREATE INDEX idx_oauth_states_expires_at ON public.oauth_states(expires_at);