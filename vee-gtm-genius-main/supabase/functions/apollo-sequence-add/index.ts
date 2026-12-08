// ─────────────────────────────────────────────────────────────────────────
// Apollo Sequence Add — POST /api/v1/emailer_campaigns/{id}/add_contact_ids
//
// HIGHEST-BLAST-RADIUS OPERATION IN THE INTEGRATION.
// This endpoint enrols real prospects in real outbound email sequences.
// dry_run = true MUST short-circuit before the side-effecting POST.
//
// Invariant: when input.dry_run === true, the side-effecting Apollo POST
// (the one that adds contact IDs to the sequence) is never called. Any
// future maintenance must preserve this guarantee — see the early return
// inside the dry_run branch.
// ─────────────────────────────────────────────────────────────────────────
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { enforceRateLimit } from '../_shared/rate_limit.ts'
import {
  apolloRequest,
  auditApollo,
  corsHeaders,
  getApolloAccessToken,
  getApolloIntegration,
  jsonResponse,
  markRequiresReconnect,
} from '../_shared/apollo.ts'

const MAX_CONTACTS_PER_CALL = 100   // Apollo's documented batch cap

interface SequenceAddInput {
  product_id: string
  sequence_id: string
  contact_ids: string[]
  email_account_id?: string
  send_email_from_email_address?: string
  dry_run: boolean
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405)

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  )

  try {
    const input = (await req.json()) as SequenceAddInput
    if (!input.product_id) return jsonResponse({ error: 'product_id is required' }, 400)
    if (!input.sequence_id) return jsonResponse({ error: 'sequence_id is required' }, 400)
    if (!Array.isArray(input.contact_ids) || input.contact_ids.length === 0) {
      return jsonResponse({ error: 'contact_ids must be a non-empty array' }, 400)
    }
    if (input.contact_ids.length > MAX_CONTACTS_PER_CALL) {
      return jsonResponse({
        error: `Apollo limits batch enrolment to ${MAX_CONTACTS_PER_CALL} contacts per call. Got ${input.contact_ids.length}.`,
      }, 400)
    }
    if (typeof input.dry_run !== 'boolean') {
      return jsonResponse({
        error: 'dry_run is required (boolean). Default true on the System Update node — pass false explicitly to send.',
      }, 400)
    }

    const integration = await getApolloIntegration(supabase, input.product_id)
    if (!integration) return jsonResponse({ error: 'Apollo not connected' }, 401)

    const limited = await enforceRateLimit(supabase, {
      subject: integration.product_id,
      key: 'apollo.sequence_add',
      cost: input.contact_ids.length,
    })
    if (limited) return limited

    const accessToken = await getApolloAccessToken(supabase, integration)

    // ── Dry run: confirm preconditions, never call the side-effecting POST.
    if (input.dry_run === true) {
      // 1. Sequence exists?
      const seqRes = await apolloRequest(
        'GET',
        `/api/v1/emailer_campaigns/${encodeURIComponent(input.sequence_id)}`,
        accessToken,
      )
      if (seqRes.status === 401) {
        await markRequiresReconnect(supabase, integration.id)
        return jsonResponse({ error: 'Apollo authorisation expired — reconnect Apollo' }, 401)
      }
      const sequenceFound = seqRes.ok && (seqRes.data?.emailer_campaign?.id || seqRes.data?.id)

      // 2. Existence check on contacts (lightweight: skip per-contact lookup —
      //    just trust Apollo to surface unknown IDs at live-run time).
      await auditApollo(supabase, 'apollo.sequence.add', {
        integration_id: integration.id,
        sequence_id: input.sequence_id,
        count: input.contact_ids.length,
        dry_run: true,
        sequence_found: !!sequenceFound,
      })

      return jsonResponse({
        ok: true,
        dry_run: true,
        would_add: input.contact_ids.length,
        sequence_found: !!sequenceFound,
        sequence_name: seqRes.data?.emailer_campaign?.name ?? seqRes.data?.name ?? null,
      })
    }

    // ── Live mode: call Apollo's add_contact_ids endpoint.
    const body: Record<string, unknown> = {
      contact_ids: input.contact_ids,
    }
    if (input.email_account_id) body.email_account_id = input.email_account_id
    if (input.send_email_from_email_address) {
      body.send_email_from_email_address = input.send_email_from_email_address
    }

    const result = await apolloRequest(
      'POST',
      `/api/v1/emailer_campaigns/${encodeURIComponent(input.sequence_id)}/add_contact_ids`,
      accessToken,
      body,
    )

    if (result.status === 401) {
      await markRequiresReconnect(supabase, integration.id)
      return jsonResponse({ error: 'Apollo authorisation expired — reconnect Apollo' }, 401)
    }

    if (!result.ok) {
      console.error('[apollo-sequence-add] non-ok response', {
        status: result.status,
        body: result.data,
        sequence_id: input.sequence_id,
      })
      await auditApollo(supabase, 'apollo.sequence.add.failed', {
        integration_id: integration.id,
        sequence_id: input.sequence_id,
        count: input.contact_ids.length,
        status: result.status,
        apollo_error: result.data?.error ?? result.data?.message ?? null,
      })
      const apolloMsg = result.data?.error
        ?? result.data?.message
        ?? (Array.isArray(result.data?.errors) ? result.data.errors.join('; ') : null)
        ?? 'Unknown Apollo error'
      return jsonResponse({
        ok: false,
        error: `Apollo API ${result.status}: ${apolloMsg}`,
        apollo_status: result.status,
      })
    }

    // Apollo returns the campaign with contacts attached. Surface added/failed counts.
    const addedContacts = Array.isArray(result.data?.contacts) ? result.data.contacts : []
    const failures = Array.isArray(result.data?.errors) ? result.data.errors : []

    await auditApollo(supabase, 'apollo.sequence.add', {
      integration_id: integration.id,
      sequence_id: input.sequence_id,
      count: input.contact_ids.length,
      contacts_added: addedContacts.length,
      contacts_failed: failures.length,
      dry_run: false,
    })

    return jsonResponse({
      ok: true,
      dry_run: false,
      contacts_added: addedContacts.length,
      contacts_failed: failures.map((f: any) => ({ id: f.contact_id, reason: f.message ?? 'unknown' })),
    })
  } catch (err: any) {
    console.error('apollo-sequence-add error:', err)
    return jsonResponse({ error: err.message ?? 'Internal error' }, 500)
  }
})
