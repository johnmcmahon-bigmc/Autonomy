-- Harden RLS policies and set stable search_path for functions
BEGIN;

-- 1) Explicit deny-all RLS policies for sensitive tables
-- integration_secrets
DROP POLICY IF EXISTS integration_secrets_no_select ON public.integration_secrets;
DROP POLICY IF EXISTS integration_secrets_no_insert ON public.integration_secrets;
DROP POLICY IF EXISTS integration_secrets_no_update ON public.integration_secrets;
DROP POLICY IF EXISTS integration_secrets_no_delete ON public.integration_secrets;

CREATE POLICY integration_secrets_no_select ON public.integration_secrets
  FOR SELECT USING (false);
CREATE POLICY integration_secrets_no_insert ON public.integration_secrets
  FOR INSERT WITH CHECK (false);
CREATE POLICY integration_secrets_no_update ON public.integration_secrets
  FOR UPDATE USING (false);
CREATE POLICY integration_secrets_no_delete ON public.integration_secrets
  FOR DELETE USING (false);

-- oauth_states
DROP POLICY IF EXISTS oauth_states_no_select ON public.oauth_states;
DROP POLICY IF EXISTS oauth_states_no_insert ON public.oauth_states;
DROP POLICY IF EXISTS oauth_states_no_update ON public.oauth_states;
DROP POLICY IF EXISTS oauth_states_no_delete ON public.oauth_states;

CREATE POLICY oauth_states_no_select ON public.oauth_states
  FOR SELECT USING (false);
CREATE POLICY oauth_states_no_insert ON public.oauth_states
  FOR INSERT WITH CHECK (false);
CREATE POLICY oauth_states_no_update ON public.oauth_states
  FOR UPDATE USING (false);
CREATE POLICY oauth_states_no_delete ON public.oauth_states
  FOR DELETE USING (false);

-- audit_logs
DROP POLICY IF EXISTS audit_logs_no_select ON public.audit_logs;
DROP POLICY IF EXISTS audit_logs_no_insert ON public.audit_logs;
DROP POLICY IF EXISTS audit_logs_no_update ON public.audit_logs;
DROP POLICY IF EXISTS audit_logs_no_delete ON public.audit_logs;

CREATE POLICY audit_logs_no_select ON public.audit_logs
  FOR SELECT USING (false);
CREATE POLICY audit_logs_no_insert ON public.audit_logs
  FOR INSERT WITH CHECK (false);
CREATE POLICY audit_logs_no_update ON public.audit_logs
  FOR UPDATE USING (false);
CREATE POLICY audit_logs_no_delete ON public.audit_logs
  FOR DELETE USING (false);

-- 2) Fix linter warnings: set immutable search_path for functions
ALTER FUNCTION public.set_updated_at() SET search_path = public;
ALTER FUNCTION public.update_updated_at_column() SET search_path = public;
ALTER FUNCTION public.create_org_with_team_and_member(text, text, uuid) SET search_path = public;
ALTER FUNCTION public.insert_mission_element_with_link(text, text, text, uuid, text, text, date, integer, numeric, numeric, text, numeric, text, text, text, date, timestamptz, text, uuid) SET search_path = public;
ALTER FUNCTION public.update_mission_element_with_rls(text, uuid, jsonb) SET search_path = public;
ALTER FUNCTION public.delete_mission_element_with_rls(text, uuid) SET search_path = public;
ALTER FUNCTION public.swap_mission_elements_order(text, uuid, uuid) SET search_path = public;
ALTER FUNCTION public.get_mission_data_for_product(text, uuid) SET search_path = public;
ALTER FUNCTION public.get_personas_for_product(text, uuid) SET search_path = public;
ALTER FUNCTION public.insert_persona_with_rls(text, uuid, text, text, text, text, integer, text[], text[], text[], text[], text, text) SET search_path = public;
ALTER FUNCTION public.update_persona_with_rls(text, uuid, jsonb) SET search_path = public;
ALTER FUNCTION public.delete_persona_with_rls(text, uuid) SET search_path = public;

COMMIT;