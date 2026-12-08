import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { Webhook } from 'https://esm.sh/svix@1.15.0'

// ─────────────────────────────────────────────────────────────────────────
// Clerk → Supabase user-sync webhook.
//
// On user.created / user.updated: upsert into profiles so the rest of
// the app can resolve user_id → name/email/avatar.
//
// On user.created (or user.updated where the metadata appears for the
// first time): if Clerk's public_metadata carries an `invitation_row_id`,
// the user signed up through a workspace invitation. We:
//   1. Find the matching workspace_invitations row.
//   2. Upsert a workspace_role_assignment in that org with the recorded role.
//   3. Mark the invitation row accepted.
//
// This is the missing half of the Phase J flow — without it, invitees
// would land in the orphan-org created by ensure_workspace_for_user_clerk
// on their first bootstrap call instead of joining the inviter's
// workspace.
// ─────────────────────────────────────────────────────────────────────────

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, svix-id, svix-timestamp, svix-signature',
}

interface PendingInvitationMetadata {
  invitation_row_id?: string;
  organization_id?: string;
  workspace_role?: 'admin' | 'member' | 'guest';
  invited_by?: string;
}

async function applyInvitationIfPresent(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  publicMetadata: unknown,
) {
  if (!publicMetadata || typeof publicMetadata !== 'object') return;
  const meta = publicMetadata as PendingInvitationMetadata;
  const rowId = meta.invitation_row_id;
  if (!rowId) return;

  // Look up the invitation row to source the org + role authoritatively
  // (don't trust the metadata blob — it's user-modifiable in some Clerk
  // flows; the DB row is the source of truth).
  const { data: invitation, error: fetchErr } = await supabase
    .from('workspace_invitations')
    .select('id, organization_id, workspace_role, status')
    .eq('id', rowId)
    .maybeSingle();
  if (fetchErr) {
    console.error('[clerk-user-sync] Failed to read invitation row:', fetchErr);
    return;
  }
  if (!invitation) {
    console.warn('[clerk-user-sync] No invitation row for id:', rowId);
    return;
  }
  if (invitation.status !== 'pending') {
    console.log('[clerk-user-sync] Invitation already', invitation.status, '— skipping');
    return;
  }

  const { error: upsertErr } = await supabase
    .from('workspace_role_assignments')
    .upsert(
      {
        user_id: userId,
        organization_id: invitation.organization_id,
        role: invitation.workspace_role,
        granted_by: meta.invited_by ?? null,
      },
      { onConflict: 'user_id,organization_id' },
    );
  if (upsertErr) {
    console.error('[clerk-user-sync] Failed to upsert role assignment:', upsertErr);
    return;
  }

  const { error: markErr } = await supabase
    .from('workspace_invitations')
    .update({
      status: 'accepted',
      accepted_user_id: userId,
      accepted_at: new Date().toISOString(),
    })
    .eq('id', rowId);
  if (markErr) {
    console.error('[clerk-user-sync] Failed to mark invitation accepted:', markErr);
  }

  // Audit trail — best-effort, non-fatal.
  try {
    await supabase.rpc('log_audit_event', {
      p_action: 'workspace_member.invite_accepted',
      p_resource_type: 'workspace_member',
      p_resource_id: userId,
      p_metadata: {
        organization_id: invitation.organization_id,
        workspace_role: invitation.workspace_role,
        invitation_row_id: rowId,
      },
    });
  } catch (err) {
    console.error('[clerk-user-sync] audit log failed (non-fatal):', err);
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Verify the webhook signature from Clerk (Svix)
    const webhookSecret = Deno.env.get('CLERK_WEBHOOK_SECRET')
    if (!webhookSecret) {
      console.error('CLERK_WEBHOOK_SECRET is not configured')
      return new Response(JSON.stringify({ error: 'Webhook secret not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const payload = await req.text()
    const headers = {
      'svix-id': req.headers.get('svix-id') ?? '',
      'svix-timestamp': req.headers.get('svix-timestamp') ?? '',
      'svix-signature': req.headers.get('svix-signature') ?? '',
    }

    const wh = new Webhook(webhookSecret)
    let event: any
    try {
      event = wh.verify(payload, headers)
    } catch (err) {
      console.error('Webhook signature verification failed:', err)
      return new Response(JSON.stringify({ error: 'Invalid signature' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { type, data } = event

    if (type === 'user.created' || type === 'user.updated') {
      const user = data

      const { error } = await supabaseClient
        .from('profiles')
        .upsert({
          id: user.id,
          email: user.email_addresses[0]?.email_address,
          full_name: `${user.first_name || ''} ${user.last_name || ''}`.trim(),
          avatar_url: user.image_url,
          updated_at: new Date().toISOString()
        })

      if (error) {
        console.error('Error syncing user:', error)
        return new Response(JSON.stringify({ error: 'Failed to sync user' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      // After the profile is in place, see if this sign-up was via an
      // invitation and attach the user to the inviter's workspace.
      // Runs on user.updated too so existing-Clerk-user accepts (which
      // don't fire user.created) still get processed.
      await applyInvitationIfPresent(supabaseClient, user.id, user.public_metadata)

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    return new Response(JSON.stringify({ received: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('Webhook processing error:', error)
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
