// ─────────────────────────────────────────────────────────────────────────
// Apollo Contact Update — PUT /api/v1/contacts/{contact_id}
//
// Whitelist top-level keys to prevent accidental writes to arbitrary Apollo
// fields. Custom fields go under `custom_fields: { ... }`. Audit log
// records the field KEYS only — never values, since custom fields routinely
// hold PII (email, phone, full names).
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

const ALLOWED_TOP_LEVEL_FIELDS = new Set([
  'first_name',
  'last_name',
  'title',
  'organization_name',
  'label_names',
  'present_raw_address',
  'custom_fields',
])

interface ContactUpdateInput {
  product_id: string
  contact_id: string
  fields: Record<string, unknown>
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
    const input = (await req.json()) as ContactUpdateInput
    if (!input.product_id) return jsonResponse({ error: 'product_id is required' }, 400)
    if (!input.contact_id) return jsonResponse({ error: 'contact_id is required' }, 400)
    if (!input.fields || typeof input.fields !== 'object') {
      return jsonResponse({ error: 'fields object is required' }, 400)
    }
    if (typeof input.dry_run !== 'boolean') {
      return jsonResponse({
        error: 'dry_run is required (boolean). Default true on the System Update node — pass false explicitly to write.',
      }, 400)
    }

    // ── Whitelist enforcement
    const rejected: string[] = []
    const accepted: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(input.fields)) {
      if (ALLOWED_TOP_LEVEL_FIELDS.has(key)) accepted[key] = value
      else rejected.push(key)
    }
    if (rejected.length > 0) {
      return jsonResponse({
        error: `Unknown fields rejected: ${rejected.join(', ')}. Allowed: ${[...ALLOWED_TOP_LEVEL_FIELDS].join(', ')}.`,
      }, 400)
    }
    if (Object.keys(accepted).length === 0) {
      return jsonResponse({ error: 'No allowed fields provided' }, 400)
    }

    const integration = await getApolloIntegration(supabase, input.product_id)
    if (!integration) return jsonResponse({ error: 'Apollo not connected' }, 401)

    const limited = await enforceRateLimit(supabase, {
      subject: integration.product_id,
      key: 'apollo.contact_update',
      cost: 1,
    })
    if (limited) return limited

    const accessToken = await getApolloAccessToken(supabase, integration)

    // ── Dry run: fetch the contact, return a diff, never PUT.
    if (input.dry_run === true) {
      const fetchRes = await apolloRequest(
        'GET',
        `/api/v1/contacts/${encodeURIComponent(input.contact_id)}`,
        accessToken,
      )
      if (fetchRes.status === 401) {
        await markRequiresReconnect(supabase, integration.id)
        return jsonResponse({ error: 'Apollo authorisation expired — reconnect Apollo' }, 401)
      }
      const existing = fetchRes.data?.contact ?? fetchRes.data
      const wouldChange: Record<string, { from: unknown; to: unknown }> = {}
      for (const [key, value] of Object.entries(accepted)) {
        if (key === 'custom_fields' && existing?.custom_fields && typeof value === 'object' && value) {
          for (const [cfKey, cfVal] of Object.entries(value as Record<string, unknown>)) {
            const fromVal = (existing.custom_fields as Record<string, unknown>)?.[cfKey] ?? null
            if (fromVal !== cfVal) wouldChange[`custom_fields.${cfKey}`] = { from: fromVal, to: cfVal }
          }
        } else {
          const fromVal = existing?.[key] ?? null
          if (fromVal !== value) wouldChange[key] = { from: fromVal, to: value }
        }
      }

      await auditApollo(supabase, 'apollo.contact.update', {
        integration_id: integration.id,
        contact_id: input.contact_id,
        field_keys: Object.keys(accepted),
        dry_run: true,
      })

      return jsonResponse({
        ok: true,
        dry_run: true,
        would_change: wouldChange,
        contact_found: fetchRes.ok,
      })
    }

    // ── Live mode: PUT the changes.
    const result = await apolloRequest(
      'PUT',
      `/api/v1/contacts/${encodeURIComponent(input.contact_id)}`,
      accessToken,
      accepted,
    )

    if (result.status === 401) {
      await markRequiresReconnect(supabase, integration.id)
      return jsonResponse({ error: 'Apollo authorisation expired — reconnect Apollo' }, 401)
    }

    if (!result.ok) {
      console.error('[apollo-contact-update] non-ok response', {
        status: result.status,
        body: result.data,
        contact_id: input.contact_id,
      })
      await auditApollo(supabase, 'apollo.contact.update.failed', {
        integration_id: integration.id,
        contact_id: input.contact_id,
        field_keys: Object.keys(accepted),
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

    await auditApollo(supabase, 'apollo.contact.update', {
      integration_id: integration.id,
      contact_id: input.contact_id,
      field_keys: Object.keys(accepted),
      dry_run: false,
    })

    return jsonResponse({
      ok: true,
      dry_run: false,
      contact: result.data?.contact ?? result.data,
    })
  } catch (err: any) {
    console.error('apollo-contact-update error:', err)
    return jsonResponse({ error: err.message ?? 'Internal error' }, 500)
  }
})
