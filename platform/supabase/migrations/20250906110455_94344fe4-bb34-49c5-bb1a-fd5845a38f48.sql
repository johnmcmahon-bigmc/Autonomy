-- Tighten RLS on oauth_states to service role only
DROP POLICY IF EXISTS "Service role can manage oauth states" ON public.oauth_states;

CREATE POLICY "Service role can manage oauth states" 
ON public.oauth_states 
FOR ALL 
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');