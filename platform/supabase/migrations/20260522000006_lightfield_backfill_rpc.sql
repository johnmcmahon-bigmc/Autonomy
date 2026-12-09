-- Migration: SECURITY DEFINER RPC to backfill the typed columns on
-- public.lightfield_opportunities from the raw jsonb payload.
--
-- Recovery hatch for the situation we hit in PR #622/#623: the
-- lightfield-sync edge function had been correctly storing the full
-- Lightfield payload in the `raw` column, but a deployment lag left
-- the live function reading from an older code path that didn't
-- understand Lightfield's fields.$key.value envelope shape, so every
-- typed column ended up null even though the data was there. We
-- recovered with an ad-hoc UPDATE statement; this RPC bakes that
-- recovery into a callable function so the next time this happens
-- (or any future shape mismatch) the recovery is one RPC call away.
--
-- Authorises via team membership on the integration's product, then
-- runs the UPDATE as the function owner.

DROP FUNCTION IF EXISTS public.backfill_lightfield_opportunities_from_raw(text, uuid);

CREATE OR REPLACE FUNCTION public.backfill_lightfield_opportunities_from_raw(
  p_user_id        text,
  p_integration_id uuid
)
RETURNS bigint                    -- number of rows updated
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count bigint;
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
    RAISE EXCEPTION 'Not authorised to backfill this integration';
  END IF;

  UPDATE public.lightfield_opportunities
  SET
    name                  = COALESCE(name, raw->'fields'->'$name'->>'value'),
    -- Stage stays as the option ID until the next sync resolves it via
    -- /v1/opportunities/definitions. Better to show the ID than to skip
    -- the row entirely.
    stage                 = COALESCE(stage, raw->'fields'->'$stage'->>'value'),
    value                 = COALESCE(value,
                              NULLIF(raw->'fields'->'$amount'->>'value', '')::numeric),
    close_date            = COALESCE(close_date,
                              NULLIF(LEFT(raw->'fields'->'$closeDate'->>'value', 10), '')::date),
    next_step             = COALESCE(next_step,    raw->'fields'->'$nextStep'->>'value'),
    close_reason          = COALESCE(close_reason, raw->'fields'->'$closeReason'->>'value'),
    ai_summary            = COALESCE(ai_summary,   raw->'fields'->'$opportunityStatus'->>'value'),
    external_url          = COALESCE(external_url, raw->>'httpLink'),
    external_id           = COALESCE(external_id,  raw->>'externalId'),
    owner_member_id       = COALESCE(owner_member_id,
                              raw->'relationships'->'$owner'->'values'->>0),
    created_by_member_id  = COALESCE(created_by_member_id,
                              raw->'relationships'->'$createdBy'->'values'->>0),
    account_lightfield_id = COALESCE(account_lightfield_id,
                              raw->'relationships'->'$account'->'values'->>0),
    last_meeting_at       = COALESCE(last_meeting_at,
                              NULLIF(raw->'fields'->'$lastInteractionAt'->>'value', '')::timestamptz),
    competitors_mentioned = CASE
                              WHEN cardinality(competitors_mentioned) > 0 THEN competitors_mentioned
                              WHEN raw->'fields'->'$competitors'->>'value' IS NULL THEN '{}'::text[]
                              ELSE string_to_array(raw->'fields'->'$competitors'->>'value', ', ')
                            END,
    buying_committee      = CASE
                              WHEN buying_committee <> '{}'::jsonb THEN buying_committee
                              ELSE jsonb_build_object(
                                'champion',              COALESCE(raw->'relationships'->'$champion'->'values',              '[]'::jsonb),
                                'evaluator',             COALESCE(raw->'relationships'->'$evaluator'->'values',             '[]'::jsonb),
                                'procurement',           COALESCE(raw->'relationships'->'$procurement'->'values',           '[]'::jsonb),
                                'budget_holder',         COALESCE(raw->'relationships'->'$budgetHolder'->'values',          '[]'::jsonb),
                                'contract_signer',       COALESCE(raw->'relationships'->'$contractSigner'->'values',        '[]'::jsonb),
                                'final_decision_maker',  COALESCE(raw->'relationships'->'$finalDecisionMaker'->'values',    '[]'::jsonb),
                                'implementation_partner',COALESCE(raw->'relationships'->'$implementationPartner'->'values', '[]'::jsonb),
                                'legal',                 COALESCE(raw->'relationships'->'$legal'->'values',                 '[]'::jsonb)
                              )
                            END,
    contact_lightfield_ids = CASE
                              WHEN cardinality(contact_lightfield_ids) > 0 THEN contact_lightfield_ids
                              ELSE ARRAY(SELECT jsonb_array_elements_text(
                                COALESCE(raw->'relationships'->'$it'->'values', '[]'::jsonb)
                              ))
                            END,
    meeting_lightfield_ids = CASE
                              WHEN cardinality(meeting_lightfield_ids) > 0 THEN meeting_lightfield_ids
                              ELSE ARRAY(SELECT jsonb_array_elements_text(
                                COALESCE(raw->'relationships'->'$meeting'->'values', '[]'::jsonb)
                              ))
                            END,
    note_lightfield_ids   = CASE
                              WHEN cardinality(note_lightfield_ids) > 0 THEN note_lightfield_ids
                              ELSE ARRAY(SELECT jsonb_array_elements_text(
                                COALESCE(raw->'relationships'->'$note'->'values', '[]'::jsonb)
                              ))
                            END,
    task_lightfield_ids   = CASE
                              WHEN cardinality(task_lightfield_ids) > 0 THEN task_lightfield_ids
                              ELSE ARRAY(SELECT jsonb_array_elements_text(
                                COALESCE(raw->'relationships'->'$task'->'values', '[]'::jsonb)
                              ))
                            END
  WHERE integration_id = p_integration_id
    AND raw IS NOT NULL;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.backfill_lightfield_opportunities_from_raw(text, uuid)
  TO authenticated, anon;
