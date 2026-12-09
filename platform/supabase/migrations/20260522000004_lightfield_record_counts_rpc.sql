-- Migration: SECURITY DEFINER RPC to read lightfield_* record counts in one
-- round trip, bypassing RLS the same way get_lightfield_sync_logs does.
--
-- The LightfieldIntegration page's Connection Status panel was showing 0 for
-- every record type even after a successful sync. Root cause: the panel
-- queried each lightfield_* table directly, RLS required auth.uid()::text
-- to match a team_members row, and Vee uses Clerk (not Supabase auth) so
-- auth.uid() returns null. RPC takes the Clerk user_id as a param and joins
-- through portfolios → products → integrations to authorise, then runs each
-- count as the function owner.

DROP FUNCTION IF EXISTS public.get_lightfield_record_counts(text, uuid);

CREATE OR REPLACE FUNCTION public.get_lightfield_record_counts(
  p_user_id        text,
  p_integration_id uuid
)
RETURNS TABLE(
  accounts      bigint,
  contacts      bigint,
  opportunities bigint,
  meetings      bigint,
  transcripts   bigint,
  notes         bigint,
  tasks         bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Authorise via team membership on the integration's product
  IF NOT EXISTS (
    SELECT 1
    FROM public.integrations i
    JOIN public.products p     ON p.id = i.product_id
    JOIN public.portfolios pf  ON pf.id = p.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE i.id = p_integration_id
      AND tm.user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'Not authorised to read record counts for this integration';
  END IF;

  RETURN QUERY
  SELECT
    (SELECT COUNT(*) FROM public.lightfield_accounts      WHERE integration_id = p_integration_id),
    (SELECT COUNT(*) FROM public.lightfield_contacts      WHERE integration_id = p_integration_id),
    (SELECT COUNT(*) FROM public.lightfield_opportunities WHERE integration_id = p_integration_id),
    (SELECT COUNT(*) FROM public.lightfield_meetings      WHERE integration_id = p_integration_id),
    (SELECT COUNT(*) FROM public.lightfield_transcripts   WHERE integration_id = p_integration_id),
    (SELECT COUNT(*) FROM public.lightfield_notes         WHERE integration_id = p_integration_id),
    (SELECT COUNT(*) FROM public.lightfield_tasks         WHERE integration_id = p_integration_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_lightfield_record_counts(text, uuid) TO authenticated, anon;
