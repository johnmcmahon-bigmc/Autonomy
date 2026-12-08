// Slack OAuth Edge Function - Updated 2025-01-05 16:42 - Force redeploy for secrets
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

// Validate Slack secrets centrally - updated for proper secret handling with database fallback
async function getSlackSecrets(supabase: any) {
  let clientId = Deno.env.get('SLACK_CLIENT_ID') || '';
  let clientSecret = Deno.env.get('SLACK_CLIENT_SECRET') || '';
  
  console.log('slack-oauth env secrets loaded:', { 
    hasId: !!clientId, 
    hasSecret: !!clientSecret 
  });
  
  // Fallback to app_secrets table if env vars are not available
  if (!clientId || !clientSecret) {
    console.log('Attempting to load secrets from app_secrets table...');
    
    try {
      const { data: secrets } = await supabase
        .from('app_secrets')
        .select('name, secret')
        .in('name', ['SLACK_CLIENT_ID', 'SLACK_CLIENT_SECRET']);
      
      if (secrets) {
        for (const secret of secrets) {
          if (secret.name === 'SLACK_CLIENT_ID' && !clientId) {
            clientId = secret.secret;
          } else if (secret.name === 'SLACK_CLIENT_SECRET' && !clientSecret) {
            clientSecret = secret.secret;
          }
        }
      }
      
      console.log('slack-oauth fallback secrets loaded:', { 
        hasId: !!clientId, 
        hasSecret: !!clientSecret 
      });
    } catch (error) {
      console.error('Failed to load secrets from app_secrets:', error);
    }
  }
  
  const missing: string[] = [];
  if (!clientId) missing.push('SLACK_CLIENT_ID');
  if (!clientSecret) missing.push('SLACK_CLIENT_SECRET');
  
  return { id: clientId, secret: clientSecret, missing };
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

  // Debug endpoint to troubleshoot secret availability
  if (req.method === 'GET' && url.pathname.endsWith('/debug')) {
    const secrets = await getSlackSecrets(supabase);
    const envVars = Object.fromEntries(
      Object.entries(Deno.env.toObject())
        .filter(([key]) => key.startsWith('SLACK_') || key.includes('URL') || key.includes('KEY'))
        .map(([key, value]) => [key, value ? `***${value.slice(-4)}` : 'NOT_SET'])
    );
    return json({ 
      secrets: { hasId: !!secrets.id, hasSecret: !!secrets.secret, missing: secrets.missing },
      envVars,
      timestamp: new Date().toISOString()
    });
  }

  try {
    if (req.method === 'GET') {
      // OAuth callback
      const code = url.searchParams.get('code')
      const state = url.searchParams.get('state')
      if (!code || !state) {
        await logAudit(supabase, 'oauth_error', { provider: 'slack', reason: 'missing_code_or_state' })
        return json({ error: 'Missing authorization code or state' }, 400)
      }

      console.log('Slack OAuth callback received:', { code: code.substring(0, 8) + '...', state })

      // Validate state and get product_id
let productId: string
let redirectTo: string | undefined
try {
  const stateData = await validateAndConsumeState(supabase, state, 'slack')
  productId = stateData.product_id
  redirectTo = stateData.redirect_to || undefined
} catch (e) {
  await logAudit(supabase, 'oauth_error', { provider: 'slack', reason: 'invalid_state' })
  return json({ error: 'Invalid or expired state' }, 400)
}

      // Exchange code for access token
      const { id: clientId, secret: clientSecret, missing } = await getSlackSecrets(supabase);
      if (missing.length) {
        console.error('Slack secrets missing on callback:', missing);
        await logAudit(supabase, 'oauth_error', { provider: 'slack', step: 'callback_secrets', missing });
        return json({ error: 'Slack configuration incomplete', missing }, 500);
      }
      const redirectUri = `${Deno.env.get('SUPABASE_URL')}/functions/v1/slack-oauth`

      const tokenResponse = await fetch('https://slack.com/api/oauth.v2.access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId!,
          client_secret: clientSecret!,
          code,
          redirect_uri: redirectUri,
        }),
      })

      if (!tokenResponse.ok) {
        const errorText = await tokenResponse.text()
        console.error('Token exchange failed:', errorText)
        await logAudit(supabase, 'oauth_error', { provider: 'slack', step: 'token', error: errorText })
        return json({ error: 'Token exchange failed' }, 400)
      }

      const tokenData = await tokenResponse.json()
      if (!tokenData.ok) {
        console.error('Slack OAuth error:', tokenData.error)
        await logAudit(supabase, 'oauth_error', { provider: 'slack', step: 'token', error: tokenData.error })
        return json({ error: 'Slack OAuth error' }, 400)
      }

      // Get workspace info
      let teamName = tokenData.team?.name
      try {
        const teamInfoResponse = await fetch('https://slack.com/api/team.info', {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        })
        const teamInfo = await teamInfoResponse.json()
        teamName = teamInfo.team?.name || teamName
      } catch (e) {
        console.warn('Failed to fetch team.info, continuing with token payload')
      }

// Store integration (without tokens)
      const { data: integration, error: integrationError } = await supabase
        .from('integrations')
        .upsert({
          product_id: productId,
          integration_type: 'slack',
          account_name: teamName || tokenData.team?.name,
          connection_data: {
            team_id: tokenData.team?.id,
            team_name: teamName || tokenData.team?.name,
            user_id: tokenData.authed_user?.id,
            scope: tokenData.scope,
            app_id: tokenData.app_id,
            bot_user_id: tokenData.bot_user_id,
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
}, { onConflict: 'integration_id' });
        } catch (e) {
          console.warn('Failed to store encrypted token:', e);
        }
      }

      if (integrationError) {
        console.error('Failed to store integration:', integrationError)
        await logAudit(supabase, 'oauth_error', { provider: 'slack', step: 'store', error: integrationError.message })
        return json({ error: 'Failed to store integration' }, 500)
      }

      await logAudit(supabase, 'oauth_success', { provider: 'slack', product_id: productId, integration_id: integration.id })

const siteUrl = Deno.env.get('SITE_URL') || 'http://localhost:5173'
const redirectUrl = new URL(redirectTo || `${siteUrl}/integrations`)
redirectUrl.searchParams.set('slack_connected', 'true')
return new Response(null, { status: 302, headers: { ...corsHeaders, Location: redirectUrl.toString() } })
    }

    if (req.method === 'POST') {
      // Initiate OAuth flow
      const body = await req.json().catch(() => ({}))
      const product_id = body.product_id as string | undefined
      if (!product_id) return json({ error: 'Product ID is required' }, 400)

      if (!isOriginAllowed(req)) {
        console.warn('Origin not in allowlist for Slack OAuth init:', req.headers.get('origin'))
        // Soft-enforce for now to avoid breaking existing flows
      }

const state = await createStateRecord(supabase, product_id, 'slack', body.redirect_to as string | undefined)
await logAudit(supabase, 'oauth_initiated', { provider: 'slack', product_id, state })

const { id: clientId, missing } = await getSlackSecrets(supabase);
const redirectUri = `${Deno.env.get('SUPABASE_URL')}/functions/v1/slack-oauth`
if (missing.includes('SLACK_CLIENT_ID')) {
  console.error('Slack CLIENT_ID missing on init:', missing);
  await logAudit(supabase, 'oauth_error', { provider: 'slack', step: 'init_secrets', missing });
  return json({ error: 'Slack configuration incomplete', missing }, 500);
}
const scopes = 'channels:read,chat:write,chat:write.public,users:read'

const authUrl = new URL('https://slack.com/oauth/v2/authorize')
authUrl.searchParams.set('client_id', clientId)
authUrl.searchParams.set('redirect_uri', redirectUri)
authUrl.searchParams.set('scope', scopes)
authUrl.searchParams.set('state', state)

return json({ auth_url: authUrl.toString() })
    }

    return new Response('Method not allowed', { status: 405, headers: corsHeaders })
  } catch (error: any) {
    console.error('Slack OAuth error:', error)
    return json({ error: error.message || 'Unexpected error' }, 400)
  }
})