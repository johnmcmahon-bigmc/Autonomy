import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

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

// Token encryption helpers (application-layer encryption)
const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
const bytesToB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
async function getCryptoKeyOptional(): Promise<CryptoKey | null> {
  const keyB64 = Deno.env.get('ENCRYPTION_KEY');
  if (!keyB64) return null;
  const raw = b64ToBytes(keyB64);
  return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt','decrypt']);
}
async function encryptToken(plain?: string | null): Promise<string | null> {
  if (!plain) return null;
  const key = await getCryptoKeyOptional();
  if (!key) return plain; // fallback to plaintext if key missing
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plain);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded));
  return `${bytesToB64(iv)}:${bytesToB64(cipher)}`;
}
async function decryptToken(data?: string | null): Promise<string | null> {
  if (!data) return null;
  if (!data.includes(':')) return data; // treat as plaintext (from backfill)
  const key = await getCryptoKeyOptional();
  if (!key) throw new Error('ENCRYPTION_KEY missing; cannot decrypt');
  const [ivB64, ctB64] = data.split(':');
  const iv = b64ToBytes(ivB64);
  const ct = b64ToBytes(ctB64);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
  return new TextDecoder().decode(plain);
}

function generateState(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('')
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

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  const url = new URL(req.url)

  // Helper: redirect back to app with an error code (used throughout GET handler)
  const siteUrl = Deno.env.get('SITE_URL') || 'http://localhost:5173'
  const errorRedirect = (code: string, fallbackPath = '/integrations/hubspot') =>
    new Response(null, {
      status: 302,
      headers: { ...corsHeaders, Location: `${siteUrl}${fallbackPath}?hubspot_error=${code}` },
    })

  try {
    if (req.method === 'GET') {
      // OAuth callback
      const code = url.searchParams.get('code')
      const state = url.searchParams.get('state')
      if (!code || !state) {
        await logAudit(supabase, 'oauth_error', { provider: 'hubspot', reason: 'missing_code_or_state' })
        return errorRedirect('missing_params')
      }

      console.log('HubSpot OAuth callback received:', { code: code.substring(0, 8) + '...', state })

      // Validate state and get product_id
let productId: string;
let redirectTo: string | undefined;
try {
  const stateData = await validateAndConsumeState(supabase, state, 'hubspot')
  productId = stateData.product_id
  redirectTo = stateData.redirect_to || undefined
} catch (e) {
  await logAudit(supabase, 'oauth_error', { provider: 'hubspot', reason: 'invalid_state' })
  return errorRedirect('invalid_state')
}

      // Exchange code for access token
      const clientId = Deno.env.get('HUBSPOT_CLIENT_ID')
      const clientSecret = Deno.env.get('HUBSPOT_CLIENT_SECRET')
      const redirectUri = `${Deno.env.get('SUPABASE_URL')}/functions/v1/hubspot-oauth`

      const tokenResponse = await fetch('https://api.hubapi.com/oauth/v1/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': 'Basic ' + btoa(`${clientId}:${clientSecret}`),
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: clientId!,
          client_secret: clientSecret!,
          redirect_uri: redirectUri,
          code,
        }),
      })

      if (!tokenResponse.ok) {
        const errorText = await tokenResponse.text()
        console.error('Token exchange failed:', errorText)
        await logAudit(supabase, 'oauth_error', { provider: 'hubspot', step: 'token', error: errorText })
        return errorRedirect('token_exchange', redirectTo ? new URL(redirectTo).pathname : '/integrations/hubspot')
      }

      const tokenData = await tokenResponse.json()

      // Get account info
      const accountResponse = await fetch('https://api.hubapi.com/oauth/v1/access-tokens/' + tokenData.access_token)
      const accountData = await accountResponse.json()

// Store integration (without tokens)
      const { data: integration, error: integrationError } = await supabase
        .from('integrations')
        .upsert({
          product_id: productId,
          integration_type: 'hubspot',
          portal_id: accountData.hub_id?.toString(),
          account_name: accountData.hub_domain,
          token_expires_at: new Date(Date.now() + tokenData.expires_in * 1000).toISOString(),
          connection_data: {
            scopes: tokenData.scope?.split(' ') || [],
            token_type: tokenData.token_type,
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
          console.warn('Failed to store encrypted tokens:', e);
        }
      }

      if (integrationError) {
        console.error('Failed to store integration:', integrationError)
        await logAudit(supabase, 'oauth_error', { provider: 'hubspot', step: 'store', error: integrationError.message })
        return errorRedirect('store_failed', redirectTo ? new URL(redirectTo).pathname : '/integrations/hubspot')
      }

      await logAudit(supabase, 'oauth_success', { provider: 'hubspot', product_id: productId, integration_id: integration.id })

      // Trigger initial sync using functions.invoke
      try {
        await supabase.functions.invoke('hubspot-sync', { body: { integration_id: integration.id, sync_types: ['contacts', 'deals'] } })
      } catch (syncErr) {
        console.error('Failed to trigger hubspot-sync:', syncErr)
      }

const redirectUrl = new URL(redirectTo || `${siteUrl}/integrations/hubspot`)
redirectUrl.searchParams.set('hubspot_connected', 'true')
return new Response(null, {
  status: 302,
  headers: { ...corsHeaders, Location: redirectUrl.toString() },
})
    }

    if (req.method === 'POST') {
// Initiate OAuth flow
const body = await req.json().catch(() => ({}))
const product_id = body.product_id as string | undefined
const redirect_to = body.redirect_to as string | undefined
if (!product_id) return json({ error: 'Product ID is required' }, 400)

if (!isOriginAllowed(req)) {
  console.warn('Origin not in allowlist for HubSpot OAuth init:', req.headers.get('origin'))
  // Soft-enforce for now to avoid breaking existing flows
}

const state = await createStateRecord(supabase, product_id, 'hubspot', redirect_to)
await logAudit(supabase, 'oauth_initiated', { provider: 'hubspot', product_id, state })

const clientId = Deno.env.get('HUBSPOT_CLIENT_ID')
const redirectUri = `${Deno.env.get('SUPABASE_URL')}/functions/v1/hubspot-oauth`

// Required HubSpot scopes — MUST match the "Required Scopes" list in the
// HubSpot app settings exactly, or the OAuth handshake fails with a
// "missing scopes" error. Override at runtime via the HUBSPOT_SCOPES env var
// (space-separated) without needing a function redeploy.
//
// Notes + meetings scopes are required because hubspot-sync reads them
// via /crm/v3/objects/{notes|meetings}/batch/read during the manual sync.
// Without these, HubSpot returns HTTP 400 ("missing scope") and the whole
// sync aborts at the notes phase.
const DEFAULT_HUBSPOT_SCOPES = [
  'crm.objects.companies.read',
  'crm.objects.companies.write',
  'crm.objects.contacts.read',
  'crm.objects.contacts.write',
  'crm.objects.deals.read',
  'crm.objects.deals.write',
  'crm.objects.owners.read',
  'crm.objects.leads.read',
  'crm.objects.leads.write',
  'crm.objects.notes.read',
  'crm.objects.notes.write',
  'crm.objects.meetings.read',
  'crm.objects.meetings.write',
  'crm.lists.read',
  'crm.lists.write',
  'tickets',
  'timeline',
  'sales-email-read',
  'oauth',
].join(' ')
const scopes = Deno.env.get('HUBSPOT_SCOPES') || DEFAULT_HUBSPOT_SCOPES

const authUrl = new URL('https://app.hubspot.com/oauth/authorize')
authUrl.searchParams.set('client_id', clientId!)
authUrl.searchParams.set('redirect_uri', redirectUri)
authUrl.searchParams.set('scope', scopes)
authUrl.searchParams.set('state', state)

return json({ auth_url: authUrl.toString() })
    }

    return new Response('Method not allowed', { status: 405, headers: corsHeaders })
  } catch (error: any) {
    console.error('OAuth error:', error)
    // For GET (browser redirect) always send the user back to the app
    if (req.method === 'GET') {
      return new Response(null, {
        status: 302,
        headers: { ...corsHeaders, Location: `${siteUrl}/integrations/hubspot?hubspot_error=unexpected` },
      })
    }
    return json({ error: error.message || 'Unexpected error' }, 400)
  }
})
