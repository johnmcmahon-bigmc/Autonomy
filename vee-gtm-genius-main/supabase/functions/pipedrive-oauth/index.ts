import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Pipedrive OAuth 2.0 handler — mirrors the HubSpot OAuth template.
//
// Key differences from HubSpot:
//   * Authorize URL:  https://oauth.pipedrive.com/oauth/authorize
//   * Token URL:      https://oauth.pipedrive.com/oauth/token
//   * Scopes are passed space-separated, same as HubSpot
//   * Token response includes an `api_domain` (e.g. https://acme.pipedrive.com)
//     which is unique per customer company and MUST be used as the base URL
//     for every subsequent API call. We persist it on
//     integrations.connection_data.api_domain.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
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

// Token encryption helpers (application-layer AES-GCM, shared with HubSpot)
const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
const bytesToB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
async function getCryptoKeyOptional(): Promise<CryptoKey | null> {
  const keyB64 = Deno.env.get('ENCRYPTION_KEY');
  if (!keyB64) return null;
  const raw = b64ToBytes(keyB64);
  return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function encryptToken(plain?: string | null): Promise<string | null> {
  if (!plain) return null;
  const key = await getCryptoKeyOptional();
  if (!key) return plain;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plain);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded));
  return `${bytesToB64(iv)}:${bytesToB64(cipher)}`;
}

function generateState(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('')
}

function generateWebhookSecret(): string {
  // 32 random bytes, hex-encoded → 64-char secret used as HTTP Basic password
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('')
}

// Register webhook subscriptions against the Pipedrive API.
// We register one subscription per object type so the audit card can show
// per-object health. Failures are logged but do NOT block OAuth completion —
// the user may not be a Pipedrive admin, in which case webhooks are simply
// disabled and v1.1 degrades to v1.0 polling behavior.
async function registerPipedriveWebhooks(
  supabase: any,
  apiDomain: string,
  accessToken: string,
  integrationId: string,
  webhookSecret: string,
): Promise<void> {
  const subscriptionUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/pipedrive-webhook`
  // Per the Pipedrive v1 Webhooks API, one subscription supports one
  // event_action + event_object pair. We use '*' for event_action so we
  // receive add/update/delete via a single registration per object.
  const objectTypes = ['deal', 'person', 'organization', 'activity', 'note', 'lead', 'product']

  for (const obj of objectTypes) {
    try {
      const res = await fetch(`${apiDomain}/api/v1/webhooks`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          subscription_url: subscriptionUrl,
          event_action: '*',
          event_object: obj,
          http_auth_user: integrationId,
          http_auth_password: webhookSecret,
          version: '1.0',
        }),
      })
      const body = await res.json().catch(() => null)
      if (!res.ok) {
        console.warn(`Pipedrive webhook register failed for ${obj}:`, res.status, body)
        await supabase.from('pipedrive_webhooks').insert({
          integration_id: integrationId,
          pipedrive_webhook_id: `pending-${obj}-${Date.now()}`,
          event_action: '*',
          event_object: obj,
          subscription_url: subscriptionUrl,
          http_auth_user: integrationId,
          is_active: false,
          last_error_message: `HTTP ${res.status}: ${JSON.stringify(body)?.slice(0, 300)}`,
          raw: body,
        })
        continue
      }
      const webhookId = String(body?.data?.id ?? body?.id ?? '')
      if (!webhookId) {
        console.warn(`Pipedrive webhook register for ${obj} returned no id`)
        continue
      }
      await supabase.from('pipedrive_webhooks').upsert({
        integration_id: integrationId,
        pipedrive_webhook_id: webhookId,
        event_action: '*',
        event_object: obj,
        subscription_url: subscriptionUrl,
        http_auth_user: integrationId,
        is_active: true,
        raw: body?.data ?? body,
      }, { onConflict: 'integration_id,pipedrive_webhook_id' })
    } catch (e) {
      console.warn(`Pipedrive webhook register error for ${obj}:`, e)
    }
  }
}

async function createStateRecord(supabase: any, productId: string, provider: string, redirectTo?: string) {
  const state = generateState()
  const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString()
  const payload: any = { state, product_id: productId, provider, expires_at: expires }
  if (redirectTo) payload.redirect_to = redirectTo
  const { error } = await supabase.from('oauth_states').insert(payload)
  if (error) throw new Error('Failed to create OAuth state')
  return state
}

async function validateAndConsumeState(supabase: any, state: string, provider: string) {
  const { data: stateRow, error } = await supabase
    .from('oauth_states')
    .select('product_id, expires_at, provider, redirect_to')
    .eq('state', state)
    .eq('provider', provider)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle()
  if (error || !stateRow) throw new Error('Invalid or expired OAuth state')
  await supabase.from('oauth_states').delete().eq('state', state).eq('provider', provider)
  return { product_id: stateRow.product_id as string, redirect_to: stateRow.redirect_to as string | null }
}

// Default scopes — overridable at runtime via PIPEDRIVE_SCOPES env var so a
// scope change doesn't require a function redeploy.
const DEFAULT_PIPEDRIVE_SCOPES = [
  'deals:read',
  'deals:full',
  'contacts:read',
  'contacts:full',
  'activities:read',
  'activities:full',
  'notes:read',
  'notes:full',
  'search:read',
  // v1.1: write-back + webhook registration
  'leads:read',
  'leads:full',
  'products:read',
  'products:full',
  'webhooks:full',
].join(' ')

// Strip any path from SITE_URL so a misconfigured env var like
// `https://app.example.com/integrations/jira` can't bleed into the Pipedrive
// redirect and produce nonsense URLs like
// `https://app.example.com/integrations/jira/integrations/pipedrive`.
function resolveSiteOrigin(): string {
  const raw = Deno.env.get('SITE_URL') || 'http://localhost:5173'
  try {
    return new URL(raw).origin
  } catch {
    // Last-ditch: best-effort scheme+host extraction.
    const m = raw.match(/^(https?:\/\/[^/]+)/)
    return m?.[1] || raw.replace(/\/+$/, '')
  }
}

// The canonical landing path this function always redirects back to. Any
// `redirect_to` the frontend sends is honoured only for its ORIGIN — the
// path is force-overridden to this constant so no amount of env drift or
// stale state-row data can produce a nested `/integrations/x/integrations/y`
// URL ever again.
const CANONICAL_RETURN_PATH = '/integrations/pipedrive'

// Build a redirect Location URL.
//
// Hardening (defence-in-depth against SITE_URL / redirect_to drift):
//   1. Derive the origin from `redirectTo` if present, otherwise from
//      `siteOrigin` (which is already just scheme+host via resolveSiteOrigin).
//   2. Force the path to CANONICAL_RETURN_PATH — the `redirect_to` path
//      component is intentionally discarded. Historically the frontend has
//      been the only thing to set redirect_to and it only ever sent the
//      canonical path, so discarding the server-side path is a no-op in
//      happy-path scenarios but blocks entire classes of path-injection bugs.
//   3. Strip any stale pipedrive_connected / pipedrive_error params before
//      appending the fresh ones — prevents a "double-error" query string if
//      the same redirect_to somehow gets reused across attempts.
function buildRedirect(
  siteOrigin: string,
  redirectTo: string | null | undefined,
  params: Record<string, string>,
): string {
  // Resolve the origin from redirect_to if we can parse it, otherwise fall
  // back to the server-side siteOrigin.
  let origin = siteOrigin
  if (redirectTo) {
    try {
      origin = new URL(redirectTo).origin
    } catch {
      // Not a parseable absolute URL — keep siteOrigin.
    }
  }

  const base = new URL(`${origin}${CANONICAL_RETURN_PATH}`)
  base.searchParams.delete('pipedrive_error')
  base.searchParams.delete('pipedrive_connected')
  for (const [k, v] of Object.entries(params)) base.searchParams.set(k, v)
  return base.toString()
}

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
  const siteOrigin = resolveSiteOrigin()
  // `capturedRedirectTo` holds the frontend-provided full URL once state has
  // been consumed. We thread it into the errorRedirect closure so any error
  // path after state validation lands the user on the page they came from
  // instead of reconstructing from SITE_URL.
  let capturedRedirectTo: string | null = null
  const errorRedirect = (code: string, extra?: Record<string, string>) =>
    new Response(null, {
      status: 302,
      headers: {
        ...corsHeaders,
        Location: buildRedirect(siteOrigin, capturedRedirectTo, {
          pipedrive_error: code,
          ...(extra ?? {}),
        }),
      },
    })

  try {
    if (req.method === 'GET') {
      // Diagnostic probe — callable as a plain GET with `?diag=1`. Returns a
      // safe, secrets-free snapshot of the function's runtime view of its
      // own config so we can immediately tell whether:
      //   * this is the PR-257+ build (look for `build_marker`)
      //   * PIPEDRIVE_REDIRECT_URI / SUPABASE_URL / SITE_URL are what we
      //     expect, and what redirect_uri the function would send to
      //     Pipedrive during the token exchange.
      // Never returns any secret values — only booleans for their presence.
      if (url.searchParams.get('diag') === '1') {
        const computedRedirectUri = Deno.env.get('PIPEDRIVE_REDIRECT_URI')
          || `${url.origin}${url.pathname}`
        return json({
          build_marker: 'pipedrive-oauth-diag-v1',
          site_url_env: Deno.env.get('SITE_URL') ?? null,
          resolved_site_origin: siteOrigin,
          supabase_url_env: Deno.env.get('SUPABASE_URL') ?? null,
          pipedrive_redirect_uri_env_set: !!Deno.env.get('PIPEDRIVE_REDIRECT_URI'),
          pipedrive_redirect_uri_env: Deno.env.get('PIPEDRIVE_REDIRECT_URI') ?? null,
          computed_redirect_uri_for_token_exchange: computedRedirectUri,
          canonical_return_path: CANONICAL_RETURN_PATH,
          request_origin: url.origin,
          request_pathname: url.pathname,
          has_client_id: !!Deno.env.get('PIPEDRIVE_CLIENT_ID'),
          has_client_secret: !!Deno.env.get('PIPEDRIVE_CLIENT_SECRET'),
          has_encryption_key: !!Deno.env.get('ENCRYPTION_KEY'),
          has_service_role_key: !!Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
        })
      }

      // OAuth callback
      const code = url.searchParams.get('code')
      const state = url.searchParams.get('state')
      if (!code || !state) {
        await logAudit(supabase, 'oauth_error', { provider: 'pipedrive', reason: 'missing_code_or_state' })
        return errorRedirect('missing_params')
      }

      console.log('Pipedrive OAuth callback received:', { code: code.substring(0, 8) + '...', state })

      let productId: string;
      try {
        const stateData = await validateAndConsumeState(supabase, state, 'pipedrive')
        productId = stateData.product_id
        capturedRedirectTo = stateData.redirect_to || null
      } catch (e) {
        await logAudit(supabase, 'oauth_error', { provider: 'pipedrive', reason: 'invalid_state' })
        return errorRedirect('invalid_state')
      }

      const clientId = Deno.env.get('PIPEDRIVE_CLIENT_ID')
      const clientSecret = Deno.env.get('PIPEDRIVE_CLIENT_SECRET')
      if (!clientId || !clientSecret) {
        console.error('Pipedrive OAuth env missing:', {
          hasClientId: !!clientId,
          hasClientSecret: !!clientSecret,
        })
        await logAudit(supabase, 'oauth_error', {
          provider: 'pipedrive',
          step: 'token',
          error: 'missing_env',
          hasClientId: !!clientId,
          hasClientSecret: !!clientSecret,
        })
        return errorRedirect('token_exchange', { reason: 'missing_env' })
      }

      // `redirect_uri` MUST be byte-identical between the authorize step and
      // the token exchange step. We reconstruct it from the request URL
      // itself (stripping the query string) so it always matches the URL
      // Pipedrive just redirected to — more robust than relying on an env
      // var that can silently drift.
      const redirectUri = Deno.env.get('PIPEDRIVE_REDIRECT_URI')
        || `${url.origin}${url.pathname}`

      // Exchange code for tokens. Pipedrive requires:
      //   - Content-Type: application/x-www-form-urlencoded
      //   - Authorization: Basic <base64(client_id:client_secret)>
      //   - body: grant_type + code + redirect_uri (matching auth step)
      const tokenResponse = await fetch('https://oauth.pipedrive.com/oauth/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'application/json',
          'Authorization': 'Basic ' + btoa(`${clientId}:${clientSecret}`),
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirectUri,
        }).toString(),
      })

      if (!tokenResponse.ok) {
        const errorText = await tokenResponse.text()
        console.error('Pipedrive token exchange failed:', {
          status: tokenResponse.status,
          statusText: tokenResponse.statusText,
          body: errorText,
          redirectUriSent: redirectUri,
        })
        // Parse Pipedrive's error code (e.g. "invalid_grant",
        // "invalid_client", "redirect_uri_mismatch") into a machine-readable
        // hint so the frontend toast can tell the user what's wrong.
        let hint = 'unknown'
        try {
          const parsed = JSON.parse(errorText)
          hint = parsed?.error || parsed?.message || hint
        } catch {
          hint = errorText.slice(0, 120)
        }
        await logAudit(supabase, 'oauth_error', {
          provider: 'pipedrive',
          step: 'token',
          status: tokenResponse.status,
          error: errorText,
          redirectUriSent: redirectUri,
        })
        return errorRedirect('token_exchange', { hint, http: String(tokenResponse.status) })
      }

      const tokenData = await tokenResponse.json()
      // Pipedrive token response includes api_domain — the per-company host
      // every subsequent API call must hit.
      const apiDomain: string | undefined = tokenData.api_domain
      if (!apiDomain) {
        console.error('Pipedrive token response missing api_domain', tokenData)
        await logAudit(supabase, 'oauth_error', { provider: 'pipedrive', step: 'token', error: 'missing_api_domain' })
        return errorRedirect('token_exchange', { hint: 'missing_api_domain' })
      }

      // Fetch the connected user's profile so we can show a friendly account
      // name and capture the company_id.
      let accountName = apiDomain.replace(/^https?:\/\//, '')
      let companyId: string | number | undefined
      try {
        const meRes = await fetch(`${apiDomain}/api/v1/users/me`, {
          headers: { 'Authorization': `Bearer ${tokenData.access_token}` },
        })
        if (meRes.ok) {
          const meBody = await meRes.json()
          const meData = meBody?.data || meBody
          if (meData?.company_domain) accountName = meData.company_domain
          else if (meData?.company_name) accountName = meData.company_name
          companyId = meData?.company_id
        }
      } catch (e) {
        console.warn('Pipedrive /users/me lookup failed (non-blocking):', e)
      }

      // Reuse existing webhook_secret if this is a reconnect, otherwise mint one.
      let webhookSecret: string | undefined
      try {
        const { data: existing } = await supabase
          .from('integrations')
          .select('connection_data')
          .eq('product_id', productId)
          .eq('integration_type', 'pipedrive')
          .maybeSingle()
        webhookSecret = (existing?.connection_data as any)?.webhook_secret
      } catch { /* no existing row */ }
      if (!webhookSecret) webhookSecret = generateWebhookSecret()

      const { data: integration, error: integrationError } = await supabase
        .from('integrations')
        .upsert({
          product_id: productId,
          integration_type: 'pipedrive',
          portal_id: companyId ? String(companyId) : null,
          account_name: accountName,
          token_expires_at: new Date(Date.now() + (tokenData.expires_in ?? 3599) * 1000).toISOString(),
          connection_data: {
            api_domain: apiDomain,
            company_id: companyId,
            scopes: tokenData.scope?.split(' ') || [],
            token_type: tokenData.token_type,
            webhook_secret: webhookSecret,
          },
        }, { onConflict: 'product_id,integration_type' })
        .select()
        .single();

      if (!integrationError && integration?.id) {
        try {
          const encAccess = await encryptToken(tokenData.access_token);
          const encRefresh = await encryptToken(tokenData.refresh_token);
          await supabase.from('integration_secrets').upsert({
            integration_id: integration.id,
            encrypted_access_token: encAccess,
            encrypted_refresh_token: encRefresh,
            key_id: 'v1',
          }, { onConflict: 'integration_id' });
        } catch (e) {
          console.warn('Failed to store encrypted Pipedrive tokens:', e);
        }
      }

      if (integrationError) {
        console.error('Failed to store Pipedrive integration:', integrationError)
        await logAudit(supabase, 'oauth_error', { provider: 'pipedrive', step: 'store', error: integrationError.message })
        return errorRedirect('store_failed')
      }

      await logAudit(supabase, 'oauth_success', { provider: 'pipedrive', product_id: productId, integration_id: integration.id })

      // Register Pipedrive webhook subscriptions (v1.1). Non-blocking — if
      // the user isn't a Pipedrive admin the registrations will fail and we
      // fall back to nightly polling.
      try {
        await registerPipedriveWebhooks(
          supabase,
          apiDomain,
          tokenData.access_token,
          integration.id,
          webhookSecret!,
        )
      } catch (webhookErr) {
        console.warn('Pipedrive webhook registration pass failed (non-blocking):', webhookErr)
      }

      // Fire-and-forget the initial sync
      try {
        await supabase.functions.invoke('pipedrive-sync', {
          body: {
            integration_id: integration.id,
            sync_types: [
              'field_mappings',
              'pipelines',
              'persons',
              'organizations',
              'deals',
              'activities',
              'notes',
              'files_metadata',
              'leads',
              'products',
            ],
            sync_source: 'initial',
          },
        })
      } catch (syncErr) {
        console.error('Failed to trigger pipedrive-sync:', syncErr)
      }

      return new Response(null, {
        status: 302,
        headers: {
          ...corsHeaders,
          Location: buildRedirect(siteOrigin, capturedRedirectTo, {
            pipedrive_connected: 'true',
          }),
        },
      })
    }

    if (req.method === 'POST') {
      // Initiate OAuth flow
      const body = await req.json().catch(() => ({}))
      const product_id = body.product_id as string | undefined
      const redirect_to = body.redirect_to as string | undefined
      if (!product_id) return json({ error: 'Product ID is required' }, 400)

      if (!isOriginAllowed(req)) {
        console.warn('Origin not in allowlist for Pipedrive OAuth init:', req.headers.get('origin'))
      }

      const state = await createStateRecord(supabase, product_id, 'pipedrive', redirect_to)
      await logAudit(supabase, 'oauth_initiated', { provider: 'pipedrive', product_id, state })

      const clientId = Deno.env.get('PIPEDRIVE_CLIENT_ID')
      // Match the GET branch exactly: prefer the env override, otherwise
      // reconstruct the redirect URI from this function's own URL. Drifting
      // between authorize and token-exchange redirect_uri values is the #1
      // cause of "invalid_grant" errors during the code swap.
      const redirectUri = Deno.env.get('PIPEDRIVE_REDIRECT_URI')
        || `${url.origin}${url.pathname}`
      const scopes = Deno.env.get('PIPEDRIVE_SCOPES') || DEFAULT_PIPEDRIVE_SCOPES

      const authUrl = new URL('https://oauth.pipedrive.com/oauth/authorize')
      authUrl.searchParams.set('client_id', clientId!)
      authUrl.searchParams.set('redirect_uri', redirectUri)
      authUrl.searchParams.set('scope', scopes)
      authUrl.searchParams.set('state', state)

      return json({ auth_url: authUrl.toString() })
    }

    return new Response('Method not allowed', { status: 405, headers: corsHeaders })
  } catch (error: any) {
    console.error('Pipedrive OAuth error:', error)
    if (req.method === 'GET') {
      return new Response(null, {
        status: 302,
        headers: {
          ...corsHeaders,
          Location: buildRedirect(siteOrigin, capturedRedirectTo, {
            pipedrive_error: 'unexpected',
            hint: (error?.message || '').slice(0, 120),
          }),
        },
      })
    }
    return json({ error: error.message || 'Unexpected error' }, 400)
  }
})
