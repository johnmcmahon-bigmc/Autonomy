// LinkedIn OAuth Edge Function — Personal profile posting (w_member_social)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

async function logAudit(supabase: any, action: string, metadata: Record<string, unknown>) {
  try {
    await supabase.from('audit_logs').insert({ action, resource_type: 'integration', metadata })
  } catch (e) {
    console.error('audit log insert failed', e)
  }
}

// Token encryption helpers (same as slack-oauth)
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

function getLinkedInSecrets() {
  const clientId = Deno.env.get('LINKEDIN_PERSONAL_CLIENT_ID') || '';
  const clientSecret = Deno.env.get('LINKEDIN_PERSONAL_CLIENT_SECRET') || '';
  const missing: string[] = [];
  if (!clientId) missing.push('LINKEDIN_PERSONAL_CLIENT_ID');
  if (!clientSecret) missing.push('LINKEDIN_PERSONAL_CLIENT_SECRET');
  return { clientId, clientSecret, missing };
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

  try {
    if (req.method === 'GET') {
      // ── OAuth callback from LinkedIn ──────────────────────────────
      const code = url.searchParams.get('code')
      const state = url.searchParams.get('state')
      const errorParam = url.searchParams.get('error')

      if (errorParam) {
        console.error('LinkedIn OAuth denied:', errorParam, url.searchParams.get('error_description'))
        await logAudit(supabase, 'oauth_error', { provider: 'linkedin', reason: 'user_denied', error: errorParam })
        const siteUrl = Deno.env.get('SITE_URL') || 'http://localhost:5173'
        return new Response(null, { status: 302, headers: { ...corsHeaders, Location: `${siteUrl}/integrations?linkedin_error=${errorParam}` } })
      }

      if (!code || !state) {
        await logAudit(supabase, 'oauth_error', { provider: 'linkedin', reason: 'missing_code_or_state' })
        return json({ error: 'Missing authorization code or state' }, 400)
      }

      console.log('LinkedIn OAuth callback received:', { code: code.substring(0, 8) + '...', state })

      // Validate state
      let productId: string
      let redirectTo: string | undefined
      try {
        const stateData = await validateAndConsumeState(supabase, state, 'linkedin')
        productId = stateData.product_id
        redirectTo = stateData.redirect_to || undefined
      } catch (e) {
        await logAudit(supabase, 'oauth_error', { provider: 'linkedin', reason: 'invalid_state' })
        return json({ error: 'Invalid or expired state' }, 400)
      }

      // Exchange code for tokens
      const { clientId, clientSecret, missing } = getLinkedInSecrets();
      if (missing.length) {
        console.error('LinkedIn secrets missing on callback:', missing);
        await logAudit(supabase, 'oauth_error', { provider: 'linkedin', step: 'callback_secrets', missing });
        return json({ error: 'LinkedIn configuration incomplete', missing }, 500);
      }
      const redirectUri = `${Deno.env.get('SUPABASE_URL')}/functions/v1/linkedin-oauth`

      const tokenResponse = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirectUri,
          client_id: clientId,
          client_secret: clientSecret,
        }),
      })

      const tokenData = await tokenResponse.json()
      if (!tokenResponse.ok || tokenData.error) {
        console.error('LinkedIn token exchange failed:', tokenData)
        await logAudit(supabase, 'oauth_error', { provider: 'linkedin', step: 'token', error: tokenData.error || tokenData.error_description })
        return json({ error: 'Token exchange failed', detail: tokenData.error_description }, 400)
      }

      console.log('LinkedIn token exchange succeeded, expires_in:', tokenData.expires_in)

      // Fetch user identity via OpenID userinfo endpoint
      let personUrn = ''
      let displayName = ''
      let email = ''
      try {
        const userInfoRes = await fetch('https://api.linkedin.com/v2/userinfo', {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        })
        const userInfo = await userInfoRes.json()
        personUrn = userInfo.sub || '' // LinkedIn person URN (format: string ID)
        displayName = userInfo.name || `${userInfo.given_name || ''} ${userInfo.family_name || ''}`.trim()
        email = userInfo.email || ''
        console.log('LinkedIn userinfo:', { personUrn, displayName, email: email ? '***' : 'N/A' })
      } catch (e) {
        console.warn('Failed to fetch LinkedIn userinfo:', e)
      }

      if (!personUrn) {
        await logAudit(supabase, 'oauth_error', { provider: 'linkedin', step: 'userinfo', reason: 'no_person_urn' })
        return json({ error: 'Failed to retrieve LinkedIn user identity' }, 400)
      }

      // Calculate token expiry
      const expiresAt = tokenData.expires_in
        ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString()
        : null;

      // Store integration (without tokens)
      const { data: integration, error: integrationError } = await supabase
        .from('integrations')
        .upsert({
          product_id: productId,
          integration_type: 'linkedin',
          account_name: displayName || 'LinkedIn User',
          token_expires_at: expiresAt,
          connection_data: {
            person_urn: personUrn,
            display_name: displayName,
            email,
            scope: 'openid profile w_member_social',
            tier: 'personal',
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
          console.warn('Failed to store encrypted token:', e);
        }
      }

      if (integrationError) {
        console.error('Failed to store LinkedIn integration:', integrationError)
        await logAudit(supabase, 'oauth_error', { provider: 'linkedin', step: 'store', error: integrationError.message })
        return json({ error: 'Failed to store integration' }, 500)
      }

      await logAudit(supabase, 'oauth_success', { provider: 'linkedin', product_id: productId, integration_id: integration.id })

      const siteUrl = Deno.env.get('SITE_URL') || 'http://localhost:5173'
      const redirectUrl = new URL(redirectTo || `${siteUrl}/integrations`)
      redirectUrl.searchParams.set('linkedin_connected', 'true')
      return new Response(null, { status: 302, headers: { ...corsHeaders, Location: redirectUrl.toString() } })
    }

    if (req.method === 'POST') {
      // ── Initiate OAuth flow ───────────────────────────────────────
      const body = await req.json().catch(() => ({}))
      const product_id = body.product_id as string | undefined
      if (!product_id) return json({ error: 'Product ID is required' }, 400)

      const state = await createStateRecord(supabase, product_id, 'linkedin', body.redirect_to as string | undefined)
      await logAudit(supabase, 'oauth_initiated', { provider: 'linkedin', product_id, state })

      const { clientId, missing } = getLinkedInSecrets();
      if (missing.includes('LINKEDIN_PERSONAL_CLIENT_ID')) {
        console.error('LinkedIn CLIENT_ID missing on init:', missing);
        await logAudit(supabase, 'oauth_error', { provider: 'linkedin', step: 'init_secrets', missing });
        return json({ error: 'LinkedIn configuration incomplete', missing }, 500);
      }

      const redirectUri = `${Deno.env.get('SUPABASE_URL')}/functions/v1/linkedin-oauth`
      const scopes = 'openid profile w_member_social'

      const authUrl = new URL('https://www.linkedin.com/oauth/v2/authorization')
      authUrl.searchParams.set('response_type', 'code')
      authUrl.searchParams.set('client_id', clientId)
      authUrl.searchParams.set('redirect_uri', redirectUri)
      authUrl.searchParams.set('scope', scopes)
      authUrl.searchParams.set('state', state)

      return json({ auth_url: authUrl.toString() })
    }

    return new Response('Method not allowed', { status: 405, headers: corsHeaders })
  } catch (error: any) {
    console.error('LinkedIn OAuth error:', error)
    return json({ error: error.message || 'Unexpected error' }, 400)
  }
})
