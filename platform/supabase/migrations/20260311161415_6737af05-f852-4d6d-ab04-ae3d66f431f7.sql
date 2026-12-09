-- Fix 1: Replace blanket SELECT true policy with team-scoped visibility
DROP POLICY IF EXISTS "Users can view team memberships" ON public.team_members;

-- Users can see memberships of teams they belong to
CREATE POLICY "Users can view memberships of their teams"
ON public.team_members
FOR SELECT
USING (
  team_id IN (
    SELECT tm.team_id FROM public.team_members tm
    WHERE tm.user_id = public.get_current_clerk_user_id()
  )
);

-- Fix 2: Replace unrestricted INSERT policy with admin/owner-gated insert
DROP POLICY IF EXISTS "Users can insert own team membership" ON public.team_members;

-- Only admins/owners of the target team can add members
-- SECURITY DEFINER functions (bootstrap_workspace, ensure_workspace_for_user_clerk) bypass RLS
CREATE POLICY "Team admins can add members"
ON public.team_members
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.team_members tm
    WHERE tm.team_id = team_members.team_id
      AND tm.user_id = public.get_current_clerk_user_id()
      AND tm.role IN ('Owner', 'admin')
  )
);