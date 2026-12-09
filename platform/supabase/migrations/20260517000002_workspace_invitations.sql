-- ─────────────────────────────────────────────────────────────────────────
-- Workspace invitations — pending invites bridged through Clerk
--
-- Solves the "Phase B half-build" called out at the top of the
-- manage-workspace-members edge function: when an invitee has no
-- profile yet, today we just log an audit event and return "pending".
-- This table is the missing link between the inviter's click and the
-- invitee's future sign-up.
--
-- Lifecycle:
--   1. Owner/admin invites email X → row inserted with status='pending'
--      and clerk_invitation_id set after the Clerk Backend API call.
--   2. Clerk emails the invitee a sign-up ticket carrying our
--      invitation_row_id in public_metadata.
--   3. On user.created webhook, clerk-user-sync reads the metadata,
--      upserts a workspace_role_assignment, and flips this row to
--      status='accepted' + accepted_at.
--
-- The (organization_id, lower(email)) uniqueness on pending rows is
-- the idempotency guard: re-inviting the same address is a no-op (we
-- just resend Clerk's email under the existing invitation).
-- ─────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.workspace_invitations (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id      uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  email                text NOT NULL,
  workspace_role       public.workspace_role NOT NULL
                       CHECK (workspace_role IN ('admin','member','guest')),
  invited_by           text NOT NULL,
  clerk_invitation_id  text,
  status               text NOT NULL DEFAULT 'pending'
                       CHECK (status IN ('pending','accepted','revoked','expired')),
  accepted_user_id     text,
  created_at           timestamptz NOT NULL DEFAULT now(),
  accepted_at          timestamptz,
  revoked_at           timestamptz
);

CREATE INDEX IF NOT EXISTS idx_workspace_invitations_org
  ON public.workspace_invitations (organization_id);

CREATE INDEX IF NOT EXISTS idx_workspace_invitations_email
  ON public.workspace_invitations (lower(email));

CREATE INDEX IF NOT EXISTS idx_workspace_invitations_clerk_id
  ON public.workspace_invitations (clerk_invitation_id)
  WHERE clerk_invitation_id IS NOT NULL;

-- One pending invite per (org, email). Accepted/revoked/expired rows
-- are historical and may co-exist with a new pending row.
CREATE UNIQUE INDEX IF NOT EXISTS uq_workspace_invitations_pending_per_email
  ON public.workspace_invitations (organization_id, lower(email))
  WHERE status = 'pending';

ALTER TABLE public.workspace_invitations ENABLE ROW LEVEL SECURITY;

-- Owners and admins of the org can read invitations.
CREATE POLICY "Workspace admins read invitations"
  ON public.workspace_invitations FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.workspace_role_assignments wra
      WHERE wra.organization_id = workspace_invitations.organization_id
        AND wra.user_id = public.get_current_clerk_user_id()
        AND wra.role IN ('owner', 'admin')
    )
  );

-- Mutations are server-only — the edge function runs as service_role
-- and writes after checking has_permission('workspace:admin:manage').
-- No INSERT/UPDATE/DELETE policy for the anon/authenticated roles.

COMMENT ON TABLE public.workspace_invitations IS
  'Pending invitations issued via Clerk Backend Invitations API. Bridges invite-click to sign-up-acceptance so invitees end up in the inviter''s workspace instead of an orphan org.';
