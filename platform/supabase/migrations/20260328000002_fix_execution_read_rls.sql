-- Fix: anon users cannot SELECT star_executions or node_executions.
--
-- The original migration (20260308211722) only granted SELECT TO authenticated,
-- but the app runs under the anon key (Clerk auth, no Supabase Auth session).
-- A follow-up migration (20260315120000) added INSERT/UPDATE for anon but
-- missed SELECT. Result: every read of star_executions and node_executions
-- from the frontend returns 0 rows, making the Trace page, HITL queue, and
-- StarExecutionLog all permanently empty.

-- ── star_executions ───────────────────────────────────────────────────────────

CREATE POLICY "Anon users can read star_executions for their org"
  ON public.star_executions FOR SELECT TO anon
  USING (
    star_id IN (
      SELECT sd.id FROM public.star_definitions sd
      WHERE sd.organization_id IN (
        SELECT t.organization_id FROM public.teams t
        JOIN public.team_members tm ON tm.team_id = t.id
        WHERE tm.user_id = public.get_current_clerk_user_id()
      )
    )
  );

-- ── node_executions ───────────────────────────────────────────────────────────
-- Grant anon SELECT via the parent execution's star org membership check.

CREATE POLICY "Anon users can read node_executions for their org"
  ON public.node_executions FOR SELECT TO anon
  USING (
    execution_id IN (
      SELECT se.id FROM public.star_executions se
      JOIN public.star_definitions sd ON sd.id = se.star_id
      WHERE sd.organization_id IN (
        SELECT t.organization_id FROM public.teams t
        JOIN public.team_members tm ON tm.team_id = t.id
        WHERE tm.user_id = public.get_current_clerk_user_id()
      )
    )
  );
