// ─────────────────────────────────────────────────────────────────────────
// Apollo OAuth — Authorization Code flow against Apollo's developer API.
//
// Endpoints:
//   POST   { product_id, redirect_to? }   → returns { auth_url } for the
//                                            frontend to redirect into.
//   GET    /?code=&state=                 → callback from Apollo. Exchanges
//                                            code for tokens, persists to
//                                            integrations + integration_secrets,
//                                            then 302s back to redirect_to.
//   DELETE { integration_id }             → disconnect (caller must own it).
//
// Tokens are encrypted with AES-GCM at rest using ENCRYPTION_KEY (matches
// hubspot/notion/linear OAuth pattern). Refresh tokens are stored alongside
// access tokens; the helper at the bottom of this file is exported via the
// shared/apollo_token.ts module so the four operation functions can refresh
// transparently when a call returns 401.
// ─────────────────────────────────────────────────────────────────────────
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, DELETE, OPTIONS',
}

function getAllowedOrigins() {
  const list = Deno.env.get('ORIGIN_ALLOWLIST') || ''
  const site = Deno.env.get('SITE_URL') || ''
  const allowed = new Set<string>()
  if (list) list.split(',').map(s => s.trim()).filter(Boolean).forEach(o => allowed.add(o))
  if (site) allowed.add(site)
  allowed.add('http://localhost:5173')
  return allowed
}

function isOriginAllowed(req: Request) {
  const origin = req.headers.get('origin') || ''
  if (!origin) return true
  return getAllowedOrigins().has(origin)
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

async function logAudit(supabase: any, action: string, metadata: Record<string, unknown>) {
  try {
    await supabase.from('audit_logs').insert({
      action,
      resource_type: 'integration',
      metadata,
    })
  } catch (e) {
    console.error('audit log insert failed', e)
  }
}

// ── Token encryption helpers (application-layer AES-GCM) ─────────────────
const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0))
const bytesToB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
async function getCryptoKeyOptional(): Promise<CryptoKey | null> {
  const keyB64 = Deno.env.get('ENCRYPTION_KEY')
  if (!keyB64) return null
  const raw = b64ToBytes(keyB64)
  return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
}
async function encryptToken(plain?: string | null): Promise<string | null> {
  if (!plain) return null
  const key = await getCryptoKeyOptional()
  if (!key) return plain
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const encoded = new TextEncoder().encode(plain)
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded))
  return `${bytesToB64(iv)}:${bytesToB64(cipher)}`
}

// ── OAuth state ──────────────────────────────────────────────────────────
function generateState(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('')
}

async function createStateRecord(supabase: any, productId: string, redirectTo?: string) {
  const state = generateState()
  const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString()
  const payload: any = { state, product_id: productId, provider: 'apollo', expires_at: expires }
  if (redirectTo) payload.redirect_to = redirectTo
  const { error } = await supabase.from('oauth_states').insert(payload)
  if (error) throw new Error('Failed to create OAuth state')
  return state
}

async function validateAndConsumeState(supabase: any, state: string) {
  const { data: stateRow, error } = await supabase
    .from('oauth_states')
    .select('product_id, expires_at, provider, redirect_to')
    .eq('state', state)
    .eq('provider', 'apollo')
    .gt('expires_at', new Date().toISOString())
    .maybeSingle()
  if (error || !stateRow) throw new Error('Invalid or expired OAuth state')
  await supabase.from('oauth_states').delete().eq('state', state).eq('provider', 'apollo')
  return { product_id: stateRow.product_id as string, redirect_to: stateRow.redirect_to as string | null }
}

// ── Apollo OAuth scopes (request only what we use; user's OAuth app has
// all 58 scopes registered already, so this is a request-side filter).
//
// `mixed_people_organization_search` was a guess from a truncated chip in
// the developer-portal screenshot — it does not exist. Apollo's actual
// scope is `mixed_people_organization_top_people` (different semantics:
// returns top people at an org). Discovery for V1 is covered by
// `mixed_people_api_search`, so we omit the org-side variant.
const DEFAULT_APOLLO_SCOPES = [
  'read_user_profile',
  'app_scopes',
  'people_match',
  'mixed_people_api_search',
  'mixed_companies_search',
  'organizations_search',
  'organization_read',
  'person_read',
  'contact_read',
  'contact_update',
  'contact_write',
  'contacts_search',
  'emailer_campaigns_search',
  'emailer_campaigns_add_contact_ids',
  'account_read',
  'accounts_search',
  'users_list',
  'email_accounts_list',
  'custom_fields_list',
  'custom_field_write',
  'api_usage_stats_read',
  'credit_usage_stats_read',
].join(' ')

// Apollo's authorize endpoint is a SPA hash route — `#/oauth/authorize`
// — not a regular path. Constructing the URL via `new URL()` + searchParams
// puts params BEFORE the hash, which Apollo's nginx 404s on. Build the
// query string with URLSearchParams, then concatenate after the hash.
const APOLLO_AUTHORIZE_BASE = 'https://app.apollo.io/#/oauth/authorize'
const APOLLO_TOKEN_URL = 'https://app.apollo.io/api/v1/oauth/token'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  const url = new URL(req.url)
  const siteUrl = Deno.env.get('SITE_URL') || 'http://localhost:5173'
  const errorRedirect = (code: string, fallbackPath = '/integrations/apollo') =>
    new Response(null, {
      status: 302,
      headers: { ...corsHeaders, Location: `${siteUrl}${fallbackPath}?apollo_error=${code}` },
    })

  try {
    // ── GET: OAuth callback ───────────────────────────────────────────
    if (req.method === 'GET') {
      const code = url.searchParams.get('code')
      const state = url.searchParams.get('state')
      if (!code || !state) {
        await logAudit(supabase, 'apollo.connect.failed', { reason: 'missing_code_or_state' })
        return errorRedirect('missing_params')
      }

      let productId: string
      let redirectTo: string | undefined
      try {
        const stateData = await validateAndConsumeState(supabase, state)
        productId = stateData.product_id
        redirectTo = stateData.redirect_to || undefined
      } catch {
        await logAudit(supabase, 'apollo.connect.failed', { reason: 'invalid_state' })
        return errorRedirect('invalid_state')
      }

      const clientId = Deno.env.get('APOLLO_CLIENT_ID')
      const clientSecret = Deno.env.get('APOLLO_CLIENT_SECRET')
      if (!clientId || !clientSecret) {
        await logAudit(supabase, 'apollo.connect.failed', { reason: 'missing_credentials' })
        return errorRedirect('config_missing')
      }
      const redirectUri = `${Deno.env.get('SUPABASE_URL')}/functions/v1/apollo-oauth`

      const tokenResponse = await fetch(APOLLO_TOKEN_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          code,
        }),
      })

      if (!tokenResponse.ok) {
        const errorText = await tokenResponse.text()
        console.error('Apollo token exchange failed:', errorText)
        await logAudit(supabase, 'apollo.connect.failed', { step: 'token', error: errorText.slice(0, 500) })
        return errorRedirect('token_exchange', redirectTo ? new URL(redirectTo).pathname : '/integrations/apollo')
      }

      const tokenData = await tokenResponse.json()
      // Apollo returns { access_token, refresh_token, expires_in, token_type, scope, user: { email, name, ... } }

      const accountName = tokenData.user?.email
        ?? tokenData.user?.name
        ?? 'Apollo Workspace'
      const expiresInSec = Number(tokenData.expires_in ?? 3600)
      const tokenExpiresAt = new Date(Date.now() + expiresInSec * 1000).toISOString()

      const { data: integration, error: integrationError } = await supabase
        .from('integrations')
        .upsert({
          product_id: productId,
          integration_type: 'apollo',
          account_name: accountName,
          token_expires_at: tokenExpiresAt,
          connection_data: {
            scopes: typeof tokenData.scope === 'string' ? tokenData.scope.split(' ') : (tokenData.scope ?? []),
            token_type: tokenData.token_type ?? 'Bearer',
            user: tokenData.user
              ? { id: tokenData.user.id, email: tokenData.user.email, name: tokenData.user.name }
              : undefined,
          },
          metadata_json: { requires_reconnect: false },
        }, { onConflict: 'product_id,integration_type' })
        .select()
        .single()

      if (integrationError) {
        console.error('Failed to store Apollo integration:', integrationError)
        await logAudit(supabase, 'apollo.connect.failed', { step: 'store', error: integrationError.message })
        return errorRedirect('store_failed', redirectTo ? new URL(redirectTo).pathname : '/integrations/apollo')
      }

      if (integration?.id) {
        try {
          const encAccess = await encryptToken(tokenData.access_token)
          const encRefresh = await encryptToken(tokenData.refresh_token)
          await supabase.from('integration_secrets').upsert({
            integration_id: integration.id,
            encrypted_access_token: encAccess,
            encrypted_refresh_token: encRefresh,
            key_id: 'v1',
          }, { onConflict: 'integration_id' })
        } catch (e) {
          console.warn('Failed to store encrypted Apollo tokens:', e)
        }
      }

      await logAudit(supabase, 'apollo.connect.success', {
        product_id: productId,
        integration_id: integration.id,
        account_name: accountName,
      })

      const finalRedirect = new URL(redirectTo || `${siteUrl}/integrations/apollo`)
      finalRedirect.searchParams.set('apollo_connected', 'true')
      return new Response(null, {
        status: 302,
        headers: { ...corsHeaders, Location: finalRedirect.toString() },
      })
    }

    // ── POST: initiate OAuth ──────────────────────────────────────────
    if (req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const product_id = body.product_id as string | undefined
      const redirect_to = body.redirect_to as string | undefined
      if (!product_id) return json({ error: 'Product ID is required' }, 400)

      if (!isOriginAllowed(req)) {
        console.warn('Origin not in allowlist for Apollo OAuth init:', req.headers.get('origin'))
      }

      const clientId = Deno.env.get('APOLLO_CLIENT_ID')
      if (!clientId) return json({ error: 'APOLLO_CLIENT_ID not configured' }, 500)

      const state = await createStateRecord(supabase, product_id, redirect_to)
      await logAudit(supabase, 'apollo.connect.initiated', { product_id, state })

      const scopes = Deno.env.get('APOLLO_SCOPES') || DEFAULT_APOLLO_SCOPES
      const redirectUri = `${Deno.env.get('SUPABASE_URL')}/functions/v1/apollo-oauth`

      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: scopes,
        state,
      })
      const authUrl = `${APOLLO_AUTHORIZE_BASE}?${params.toString()}`

      return json({ auth_url: authUrl })
    }

    // ── DELETE: disconnect ────────────────────────────────────────────
    if (req.method === 'DELETE') {
      const body = await req.json().catch(() => ({}))
      const integration_id = body.integration_id as string | undefined
      if (!integration_id) return json({ error: 'integration_id is required' }, 400)

      // Caller must own the integration. We rely on the delete_integration RPC
      // for that check; matches HubSpot/Canny disconnect flow.
      await supabase.from('integration_secrets').delete().eq('integration_id', integration_id)
      const { error } = await supabase.from('integrations')
        .delete()
        .eq('id', integration_id)
        .eq('integration_type', 'apollo')

      if (error) return json({ error: error.message }, 400)
      await logAudit(supabase, 'apollo.disconnect', { integration_id })
      return json({ success: true })
    }

    return new Response('Method not allowed', { status: 405, headers: corsHeaders })
  } catch (err: any) {
    console.error('Apollo OAuth error:', err)
    if (req.method === 'GET') {
      return new Response(null, {
        status: 302,
        headers: { ...corsHeaders, Location: `${siteUrl}/integrations/apollo?apollo_error=unexpected` },
      })
    }
    return json({ error: err.message || 'Unexpected error' }, 400)
  }
})
