-- RLS policies for Twilio Phase 2 + 3 tables
-- Pattern: user must be a team member of the product that owns the integration

-- ═══════════════════════════════════════════════════════════════════════════════
-- twilio_phone_numbers — CRUD for users who own the integration's product
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE POLICY "Users can view twilio_phone_numbers for their integrations"
ON public.twilio_phone_numbers FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM integrations i
    JOIN products pr ON pr.id = i.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE i.id = twilio_phone_numbers.integration_id
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can insert twilio_phone_numbers for their integrations"
ON public.twilio_phone_numbers FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM integrations i
    JOIN products pr ON pr.id = i.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE i.id = twilio_phone_numbers.integration_id
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can update twilio_phone_numbers for their integrations"
ON public.twilio_phone_numbers FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM integrations i
    JOIN products pr ON pr.id = i.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE i.id = twilio_phone_numbers.integration_id
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can delete twilio_phone_numbers for their integrations"
ON public.twilio_phone_numbers FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM integrations i
    JOIN products pr ON pr.id = i.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE i.id = twilio_phone_numbers.integration_id
    AND tm.user_id = auth.uid()::text
  )
);

-- Service role bypass for edge functions (twilio-connect, twilio-webhook)
CREATE POLICY "Service role full access to twilio_phone_numbers"
ON public.twilio_phone_numbers FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

-- ═══════════════════════════════════════════════════════════════════════════════
-- twilio_number_subscriptions — CRUD via phone_number ownership
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE POLICY "Users can view twilio_number_subscriptions for their integrations"
ON public.twilio_number_subscriptions FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM twilio_phone_numbers tpn
    JOIN integrations i ON i.id = tpn.integration_id
    JOIN products pr ON pr.id = i.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE tpn.id = twilio_number_subscriptions.phone_number_id
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can insert twilio_number_subscriptions for their integrations"
ON public.twilio_number_subscriptions FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM twilio_phone_numbers tpn
    JOIN integrations i ON i.id = tpn.integration_id
    JOIN products pr ON pr.id = i.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE tpn.id = twilio_number_subscriptions.phone_number_id
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can update twilio_number_subscriptions for their integrations"
ON public.twilio_number_subscriptions FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM twilio_phone_numbers tpn
    JOIN integrations i ON i.id = tpn.integration_id
    JOIN products pr ON pr.id = i.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE tpn.id = twilio_number_subscriptions.phone_number_id
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can delete twilio_number_subscriptions for their integrations"
ON public.twilio_number_subscriptions FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM twilio_phone_numbers tpn
    JOIN integrations i ON i.id = tpn.integration_id
    JOIN products pr ON pr.id = i.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE tpn.id = twilio_number_subscriptions.phone_number_id
    AND tm.user_id = auth.uid()::text
  )
);

-- Service role bypass for edge functions (twilio-webhook)
CREATE POLICY "Service role full access to twilio_number_subscriptions"
ON public.twilio_number_subscriptions FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

-- ═══════════════════════════════════════════════════════════════════════════════
-- twilio_messages — read-only for users, full access for service role
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE POLICY "Users can view twilio_messages for their integrations"
ON public.twilio_messages FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM integrations i
    JOIN products pr ON pr.id = i.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE i.id = twilio_messages.integration_id
    AND tm.user_id = auth.uid()::text
  )
);

-- Service role full access for edge functions (twilio-messaging, twilio-webhook, twilio-status-callback)
CREATE POLICY "Service role full access to twilio_messages"
ON public.twilio_messages FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');
