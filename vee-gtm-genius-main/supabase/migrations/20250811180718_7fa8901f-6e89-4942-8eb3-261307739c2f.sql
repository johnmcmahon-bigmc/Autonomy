-- Retry: apply deny-all policies and set search_path on known functions
BEGIN;

-- integration_secrets policies
DROP POLICY IF EXISTS integration_secrets_no_select ON public.integration_secrets;
DROP POLICY IF EXISTS integration_secrets_no_insert ON public.integration_secrets;
DROP POLICY IF EXISTS integration_secrets_no_update ON public.integration_secrets;
DROP POLICY IF EXISTS integration_secrets_no_delete ON public.integration_secrets;
CREATE POLICY integration_secrets_no_select ON public.integration_secrets FOR SELECT USING (false);
CREATE POLICY integration_secrets_no_insert ON public.integration_secrets FOR INSERT WITH CHECK (false);
CREATE POLICY integration_secrets_no_update ON public.integration_secrets FOR UPDATE USING (false);
CREATE POLICY integration_secrets_no_delete ON public.integration_secrets FOR DELETE USING (false);

-- oauth_states policies
DROP POLICY IF EXISTS oauth_states_no_select ON public.oauth_states;
DROP POLICY IF EXISTS oauth_states_no_insert ON public.oauth_states;
DROP POLICY IF EXISTS oauth_states_no_update ON public.oauth_states;
DROP POLICY IF EXISTS oauth_states_no_delete ON public.oauth_states;
CREATE POLICY oauth_states_no_select ON public.oauth_states FOR SELECT USING (false);
CREATE POLICY oauth_states_no_insert ON public.oauth_states FOR INSERT WITH CHECK (false);
CREATE POLICY oauth_states_no_update ON public.oauth_states FOR UPDATE USING (false);
CREATE POLICY oauth_states_no_delete ON public.oauth_states FOR DELETE USING (false);

-- audit_logs policies
DROP POLICY IF EXISTS audit_logs_no_select ON public.audit_logs;
DROP POLICY IF EXISTS audit_logs_no_insert ON public.audit_logs;
DROP POLICY IF EXISTS audit_logs_no_update ON public.audit_logs;
DROP POLICY IF EXISTS audit_logs_no_delete ON public.audit_logs;
CREATE POLICY audit_logs_no_select ON public.audit_logs FOR SELECT USING (false);
CREATE POLICY audit_logs_no_insert ON public.audit_logs FOR INSERT WITH CHECK (false);
CREATE POLICY audit_logs_no_update ON public.audit_logs FOR UPDATE USING (false);
CREATE POLICY audit_logs_no_delete ON public.audit_logs FOR DELETE USING (false);

-- Set search_path for known functions
ALTER FUNCTION public.set_updated_at() SET search_path = public;
ALTER FUNCTION public.update_updated_at_column() SET search_path = public;

COMMIT;