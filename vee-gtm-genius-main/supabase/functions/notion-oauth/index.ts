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

async function validateAndConsumeStateWithRedirect(supabase: any, state: string, provider: string) {
  const { data: stateRow, error } = await supabase
    .from('oauth_states')
    .select('product_id, expires_at, provider, redirect_to')
    .eq('state', state)
    .eq('provider', provider)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle()
  if (error || !stateRow) throw new Error('Invalid or expired OAuth state')
  await supabase.from('oauth_states').delete().eq('state', state).eq('provider', provider)
  return { productId: stateRow.product_id as string, redirectTo: stateRow.redirect_to as string | null }
}

async function validateAndConsumeState(supabase: any, state: string, provider: string) {
  const { data: stateRow, error } = await supabase
    .from('oauth_states')
    .select('product_id, expires_at, provider')
    .eq('state', state)
    .eq('provider', provider)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle()
  if (error || !stateRow) throw new Error('Invalid or expired OAuth state')
  await supabase.from('oauth_states').delete().eq('state', state).eq('provider', provider)
  return stateRow.product_id as string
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

  try {
    if (req.method === 'GET') {
      // OAuth callback
      const code = url.searchParams.get('code')
      const state = url.searchParams.get('state')
      if (!code || !state) {
        await logAudit(supabase, 'oauth_error', { provider: 'notion', reason: 'missing_code_or_state' })
        return json({ error: 'Missing authorization code or state' }, 400)
      }

      console.log('Notion OAuth callback received:', { code: code.substring(0, 8) + '...', state })

      // Validate state and get product_id + redirect_to
      let productId: string
      let redirectTo: string | null = null
      try {
        const result = await validateAndConsumeStateWithRedirect(supabase, state, 'notion')
        productId = result.productId
        redirectTo = result.redirectTo
      } catch (e) {
        await logAudit(supabase, 'oauth_error', { provider: 'notion', reason: 'invalid_state' })
        return json({ error: 'Invalid or expired state' }, 400)
      }

      // Exchange code for access token
      const clientId = Deno.env.get('NOTION_CLIENT_ID')
      const clientSecret = Deno.env.get('NOTION_CLIENT_SECRET')
      const redirectUri = `${Deno.env.get('SUPABASE_URL')}/functions/v1/notion-oauth`

      const basicAuth = btoa(`${clientId}:${clientSecret}`)

      const tokenResponse = await fetch('https://api.notion.com/v1/oauth/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Basic ${basicAuth}`,
          'Notion-Version': '2022-06-28',
        },
        body: JSON.stringify({
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirectUri,
        }),
      })

      if (!tokenResponse.ok) {
        const errorText = await tokenResponse.text()
        console.error('Token exchange failed:', errorText)
        await logAudit(supabase, 'oauth_error', { provider: 'notion', step: 'token', error: errorText })
        return json({ error: 'Token exchange failed' }, 400)
      }

      const tokenData = await tokenResponse.json()
      console.log('Token exchange successful')

// Store integration (without tokens)
      const { data: integration, error: integrationError } = await supabase
        .from('integrations')
        .upsert({
          product_id: productId,
          integration_type: 'notion',
          account_name: tokenData.workspace_name || tokenData.workspace_id,
          connection_data: {
            workspace_id: tokenData.workspace_id,
            workspace_name: tokenData.workspace_name,
            workspace_icon: tokenData.workspace_icon,
            bot_id: tokenData.bot_id,
            owner: tokenData.owner,
          },
        }, { onConflict: 'product_id,integration_type' })
        .select()
        .single();

      if (!integrationError && integration?.id) {
        try {
          const encAccess = await encryptToken(tokenData.access_token);
          await supabase.from('integration_secrets').upsert({
            integration_id: integration.id,
            encrypted_access_token: encAccess,
            key_id: 'v1',
          });
        } catch (e) {
          console.warn('Failed to store encrypted token:', e);
        }
      }

      if (integrationError) {
        console.error('Failed to store integration:', integrationError)
        await logAudit(supabase, 'oauth_error', { provider: 'notion', step: 'store', error: integrationError.message })
        return json({ error: 'Failed to store integration' }, 500)
      }

      await logAudit(supabase, 'oauth_success', { provider: 'notion', product_id: productId, integration_id: integration.id })

      const siteUrl = Deno.env.get('SITE_URL') || 'http://localhost:5173'
      let redirectUrl = `${siteUrl}/integrations?status=connected`
      
      // If redirectTo was provided during OAuth initiation, use it instead
      if (redirectTo) {
        redirectUrl = redirectTo.includes('?') 
          ? `${redirectTo}&notion_connected=true` 
          : `${redirectTo}?notion_connected=true`
      }
      
      return new Response(null, { status: 302, headers: { ...corsHeaders, Location: redirectUrl } })
    }

    if (req.method === 'POST') {
      // Initiate OAuth flow
      const body = await req.json().catch(() => ({}))
      const product_id = body.product_id as string | undefined
      const redirect_to = body.redirect_to as string | undefined
      if (!product_id) return json({ error: 'Product ID is required' }, 400)

      if (!isOriginAllowed(req)) {
        console.warn('Origin not in allowlist for Notion OAuth init:', req.headers.get('origin'))
        // Soft-enforce for now to avoid breaking existing flows
      }

      const state = await createStateRecord(supabase, product_id, 'notion', redirect_to)
      await logAudit(supabase, 'oauth_initiated', { provider: 'notion', product_id, state, redirect_to })

      const clientId = Deno.env.get('NOTION_CLIENT_ID')
      const redirectUri = `${Deno.env.get('SUPABASE_URL')}/functions/v1/notion-oauth`

      const authUrl = new URL('https://api.notion.com/v1/oauth/authorize')
      authUrl.searchParams.set('client_id', clientId!)
      authUrl.searchParams.set('redirect_uri', redirectUri)
      authUrl.searchParams.set('response_type', 'code')
      authUrl.searchParams.set('state', state)

      return json({ auth_url: authUrl.toString() })
    }

    return new Response('Method not allowed', { status: 405, headers: corsHeaders })
  } catch (error: any) {
    console.error('Notion OAuth error:', error)
    return json({ error: error.message || 'Unexpected error' }, 400)
  }
})