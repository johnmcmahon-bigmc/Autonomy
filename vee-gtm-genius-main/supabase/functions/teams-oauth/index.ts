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
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  )

  const clientId = '7fcba93e-8665-44c0-a309-eb1b46059dd2'
  const tenantId = '74a83347-c973-4da0-9c51-2b4f1d334a0f'
  const clientSecret = Deno.env.get('TEAMS_CLIENT_SECRET')
  const redirectUri = `${Deno.env.get('SUPABASE_URL')}/functions/v1/teams-oauth`

  if (!clientSecret) {
    console.error('TEAMS_CLIENT_SECRET not found')
    return json({ error: 'Teams client secret not configured' }, 500)
  }

  const url = new URL(req.url)

  try {
    if (req.method === 'GET') {
      // OAuth callback
      const code = url.searchParams.get('code')
      const state = url.searchParams.get('state')

      if (!code || !state) {
        await logAudit(supabase, 'oauth_error', { provider: 'teams', reason: 'missing_code_or_state' })
        return json({ error: 'Authorization failed: Missing code or state' }, 400)
      }

      console.log('Teams OAuth callback received', { code: !!code, state })

      // Validate state and get product_id
let productId: string
let redirectTo: string | undefined
try {
  const stateData = await validateAndConsumeState(supabase, state, 'teams')
  productId = stateData.product_id
  redirectTo = stateData.redirect_to || undefined
} catch (e) {
  await logAudit(supabase, 'oauth_error', { provider: 'teams', reason: 'invalid_state' })
  return json({ error: 'Invalid or expired state' }, 400)
}

      // Exchange code for access token
      const tokenParams = new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
        scope: 'offline_access Chat.ReadWrite ChannelMessage.Send Team.ReadBasic.All',
      })

      console.log('Exchanging code for token...')

      const tokenResponse = await fetch(`https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: tokenParams.toString(),
      })

      if (!tokenResponse.ok) {
        const errorText = await tokenResponse.text()
        console.error('Token exchange failed:', errorText)
        await logAudit(supabase, 'oauth_error', { provider: 'teams', step: 'token', error: errorText })
        return json({ error: 'Token exchange failed' }, 400)
      }

      const tokens = await tokenResponse.json()
      console.log('Token exchange successful')

      // Get user info from Microsoft Graph
      const userResponse = await fetch('https://graph.microsoft.com/v1.0/me', {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
      })

      let userInfo: any = { displayName: 'Teams User', mail: 'user@teams.com' }
      if (userResponse.ok) {
        userInfo = await userResponse.json()
        console.log('User info retrieved:', userInfo.displayName)
      }

      // Store integration in database (without tokens)
      const { data: integ, error: dbError } = await supabase.from('integrations').upsert({
        product_id: productId,
        integration_type: 'teams',
        token_expires_at: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
        account_name: userInfo.displayName || userInfo.mail,
        connection_data: {
          tenant_id: tenantId,
          user_id: userInfo.id,
          user_email: userInfo.mail,
          user_name: userInfo.displayName,
        },
      }, { onConflict: 'product_id,integration_type' }).select().single();

      if (dbError) {
        console.error('Database error:', dbError)
        await logAudit(supabase, 'oauth_error', { provider: 'teams', step: 'store', error: dbError.message })
        return json({ error: 'Database error' }, 500)
      }

      // Store tokens securely
      try {
        const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
        const bytesToB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
        async function getCryptoKeyOptional(): Promise<CryptoKey | null> {
          const keyB64 = Deno.env.get('ENCRYPTION_KEY');
          if (!keyB64) return null;
          const raw = b64ToBytes(keyB64);
          return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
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
await supabase.from('integration_secrets').upsert({
  integration_id: integ.id,
  encrypted_access_token: await encryptToken(tokens.access_token),
  encrypted_refresh_token: await encryptToken(tokens.refresh_token),
  key_id: 'v1'
}, { onConflict: 'integration_id' })
      } catch (e) {
        console.warn('Failed to store encrypted tokens:', e)
      }

      await logAudit(supabase, 'oauth_success', { provider: 'teams', product_id: productId })

      if (dbError) {
        console.error('Database error:', dbError)
        await logAudit(supabase, 'oauth_error', { provider: 'teams', step: 'store', error: (dbError as Error).message })
        return json({ error: 'Database error' }, 500)
      }

      await logAudit(supabase, 'oauth_success', { provider: 'teams', product_id: productId })

      // Redirect back to the app
const siteUrl = Deno.env.get('SITE_URL') || 'http://localhost:5173'
const redirectUrl = new URL(redirectTo || `${siteUrl}/integrations`)
redirectUrl.searchParams.set('teams_connected', 'true')
return new Response(null, { status: 302, headers: { ...corsHeaders, Location: redirectUrl.toString() } })
    }

    if (req.method === 'POST') {
// Initiate OAuth flow
const body = await req.json().catch(() => ({}))
const product_id = body.product_id as string | undefined
const redirect_to = body.redirect_to as string | undefined
if (!product_id) return json({ error: 'Product ID is required' }, 400)

if (!isOriginAllowed(req)) {
  console.warn('Origin not in allowlist for Teams OAuth init:', req.headers.get('origin'))
  // Soft-enforce for now to avoid breaking existing flows
}

const state = await createStateRecord(supabase, product_id, 'teams', redirect_to)
await logAudit(supabase, 'oauth_initiated', { provider: 'teams', product_id, state })

const authUrl = new URL(`https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/authorize`)
authUrl.searchParams.set('client_id', clientId)
authUrl.searchParams.set('response_type', 'code')
authUrl.searchParams.set('redirect_uri', redirectUri)
authUrl.searchParams.set('response_mode', 'query')
authUrl.searchParams.set('scope', 'offline_access Chat.ReadWrite ChannelMessage.Send Team.ReadBasic.All')
authUrl.searchParams.set('state', state)

return json({ auth_url: authUrl.toString() })
    }

    return json({ error: 'Method not allowed' }, 405)
  } catch (error: any) {
    console.error('Teams OAuth error:', error)
    return json({ error: error.message || 'Unexpected error' }, 400)
  }
})
