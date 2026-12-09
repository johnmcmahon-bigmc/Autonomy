import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface JiraAccessToken {
  access_token: string
  refresh_token: string
  expires_in: number
  scope: string
  token_type: string
}

interface JiraSite {
  id: string
  name: string
  url: string
  scopes: string[]
  avatarUrl: string
}

// Token encryption helpers (same as Linear)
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
  if (!key) return plain;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plain);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded));
  return `${bytesToB64(iv)}:${bytesToB64(cipher)}`;
}

function generateState(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}
async function createStateRecord(supabase: any, productId: string, provider: string, userId?: string, redirectTo?: string) {
  const state = generateState();
  const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const payload: any = { state, product_id: productId, provider, expires_at: expires };
  if (userId) payload.user_id = userId;
  if (redirectTo) payload.redirect_to = redirectTo;
  const { error } = await supabase.from('oauth_states').insert(payload);
  if (error) throw new Error('Failed to create OAuth state');
  return state;
}
async function validateAndConsumeState(supabase: any, state: string, provider: string) {
  const { data: row, error } = await supabase
    .from('oauth_states')
    .select('product_id, expires_at, provider, redirect_to, user_id')
    .eq('state', state)
    .eq('provider', provider)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  if (error || !row) throw new Error('Invalid or expired OAuth state');
  await supabase.from('oauth_states').delete().eq('state', state).eq('provider', provider);
  return { 
    product_id: row.product_id as string, 
    redirect_to: row.redirect_to as string | null,
    user_id: row.user_id as string | null
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  )

  try {
    if (req.method === 'GET') {
      // === PHASE 4 RECOVERY: Debug logging at function start ===
      console.log('=== JIRA OAUTH CALLBACK - PHASE 4 DEBUG ===');
      console.log('Request URL:', req.url);
      console.log('Request method:', req.method);
      console.log('Request headers:', Object.fromEntries(req.headers.entries()));
      
      // Handle OAuth callback (similar to Linear)
      const url = new URL(req.url);
      const code = url.searchParams.get('code');
      const state = url.searchParams.get('state');
      const oauthError = url.searchParams.get('error');
      const errorDescription = url.searchParams.get('error_description');
      
      console.log('Query parameters:', {
        code: code ? `PRESENT (${code.substring(0, 10)}...)` : 'MISSING',
        state: state ? `PRESENT (${state.substring(0, 10)}...)` : 'MISSING',
        error: oauthError || 'NONE',
        error_description: errorDescription || 'NONE',
        allParams: Object.fromEntries(url.searchParams.entries())
      });
      
      if (oauthError) {
        console.error('OAuth error from Atlassian:', { error: oauthError, errorDescription });
        return new Response(`OAuth error: ${oauthError} - ${errorDescription}`, { status: 400 });
      }
      
      if (!code || !state) {
        console.error('Missing code or state parameter');
        return new Response('Missing required parameters', { status: 400 });
      }

      const stateData = await validateAndConsumeState(supabase, state, 'jira');
      const productId = stateData.product_id;
      const userId = stateData.user_id;
      const redirectTo = stateData.redirect_to || undefined;
      console.log('Processing Jira OAuth callback for product:', productId, 'user:', userId);

      // Exchange code for access token
      // Read credentials from environment variables (NOT from app_secrets table)
      const jiraClientId = Deno.env.get('JIRA_CLIENT_ID');
      const jiraClientSecret = Deno.env.get('JIRA_CLIENT_SECRET');

      if (!jiraClientId || !jiraClientSecret) {
        console.error('Missing Jira credentials in environment variables');
        return new Response('Missing Jira credentials. Please configure JIRA_CLIENT_ID and JIRA_CLIENT_SECRET as edge function secrets.', { status: 500 });
      }

      const redirectUri = `${Deno.env.get('SUPABASE_URL')}/functions/v1/jira-oauth`;
      
      // === PHASE 4 RECOVERY: Enhanced token exchange logging ===
      console.log('=== TOKEN EXCHANGE DEBUG ===');
      console.log('Exchanging code for token with Jira...', {
        clientId: jiraClientId ? `PRESENT (${jiraClientId.substring(0, 8)}...)` : 'MISSING',
        clientSecret: jiraClientSecret ? `PRESENT (${jiraClientSecret.substring(0, 4)}...)` : 'MISSING',
        redirectUri: redirectUri,
        codeReceived: code ? `PRESENT (${code.substring(0, 10)}...)` : 'MISSING',
        supabaseUrl: Deno.env.get('SUPABASE_URL')
      });

      const tokenRequestBody = {
        grant_type: 'authorization_code',
        client_id: jiraClientId,
        client_secret: jiraClientSecret,
        code: code,
        redirect_uri: redirectUri
      };

      console.log('Token request payload:', {
        grant_type: tokenRequestBody.grant_type,
        client_id: tokenRequestBody.client_id ? `PRESENT (${tokenRequestBody.client_id.substring(0, 8)}...)` : 'MISSING',
        client_secret: tokenRequestBody.client_secret ? 'PRESENT' : 'MISSING',
        code: tokenRequestBody.code ? `PRESENT (${tokenRequestBody.code.substring(0, 10)}...)` : 'MISSING',
        redirect_uri: tokenRequestBody.redirect_uri
      });

      const tokenResponse = await fetch('https://auth.atlassian.com/oauth/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(tokenRequestBody)
      })

      console.log('Token response status:', tokenResponse.status);
      console.log('Token response headers:', Object.fromEntries(tokenResponse.headers.entries()));

      if (!tokenResponse.ok) {
        const error = await tokenResponse.text()
        console.error('=== TOKEN EXCHANGE FAILED ===');
        console.error('Status:', tokenResponse.status);
        console.error('Status text:', tokenResponse.statusText);
        console.error('Response body:', error);
        console.error('Request details for debugging:', {
          url: 'https://auth.atlassian.com/oauth/token',
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          bodyKeys: Object.keys(tokenRequestBody)
        });
        console.error('=== END TOKEN EXCHANGE FAILED ===');
        return new Response(`Token exchange failed: ${error}`, { status: 400 });
      }

      const tokens: JiraAccessToken = await tokenResponse.json()
      console.log('=== TOKEN EXCHANGE SUCCESS ===');
      console.log('Token exchange successful, received:', {
        access_token: tokens.access_token ? `PRESENT (${tokens.access_token.substring(0, 10)}...)` : 'MISSING',
        refresh_token: tokens.refresh_token ? `PRESENT (${tokens.refresh_token.substring(0, 10)}...)` : 'MISSING',
        expires_in: tokens.expires_in,
        scope: tokens.scope,
        token_type: tokens.token_type
      });
      console.log('=== END TOKEN EXCHANGE SUCCESS ===');

      // Get accessible resources (Jira sites)
      const sitesResponse = await fetch('https://api.atlassian.com/oauth/token/accessible-resources', {
        headers: {
          'Authorization': `Bearer ${tokens.access_token}`,
          'Accept': 'application/json'
        }
      })

      if (!sitesResponse.ok) {
        console.error('Failed to get Jira sites')
        return new Response('Failed to get Jira sites', { status: 400 });
      }

      const sites: JiraSite[] = await sitesResponse.json()
      console.log(`Found ${sites.length} Jira sites`)

      // Store integration (pick first site for now, similar pattern to Linear)
      const primarySite = sites[0];
      if (!primarySite) {
        return new Response('No Jira sites accessible', { status: 400 });
      }

      // Always store by product_id so get_integrations_for_product RPC can find it.
      // Also store user_id for reference when available.
      const integrationData: any = {
        integration_type: 'jira',
        product_id: productId,
        account_name: primarySite.name,
        connection_data: {
          site_id: primarySite.id,
          site_url: primarySite.url,
          sites: sites
        },
        last_synced_at: new Date().toISOString(),
      };

      if (userId) {
        integrationData.user_id = userId;
      }

      const { data: integration, error: integrationError } = await supabase
        .from('integrations')
        .upsert(integrationData, { onConflict: 'product_id,integration_type' })
        .select()
        .single();

      if (!integrationError && integration?.id) {
        try {
          const encAccess = await encryptToken(tokens.access_token);
          const encRefresh = await encryptToken(tokens.refresh_token);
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
        console.error('Database error:', integrationError);
        return new Response('Database error', { status: 500 });
      }

      console.log('Integration stored:', integration.id);

      // Get site URL from secrets for redirect
      const { data: siteUrlSecret } = await supabase
        .from('app_secrets')
        .select('secret')
        .eq('name', 'SITE_URL')
        .single();
      
      const siteUrl = siteUrlSecret?.secret || 'https://preview--vee-gtm-genius.lovable.app';
      console.log('Site URL for redirect:', {
        fromSecrets: !!siteUrlSecret?.secret,
        siteUrl: siteUrl
      });
      const urlTo = new URL(redirectTo || `${siteUrl}/integrations`);
      urlTo.searchParams.set('jira_connected', 'true');
      return new Response(null, {
        status: 302,
        headers: {
          ...corsHeaders,
          'Location': urlTo.toString(),
        },
      });

    } else if (req.method === 'POST') {
      // Handle OAuth initiation (similar to Linear)
      const { product_id, user_id, redirect_to, minimal_scope } = await req.json();

      if (!product_id) {
        return new Response('Product ID is required', { status: 400 });
      }

      console.log('Initiating Jira OAuth for product:', product_id, 'user:', user_id, 'minimal_scope:', minimal_scope);

      // Read credentials from environment variables (NOT from app_secrets table)
      const jiraClientId = Deno.env.get('JIRA_CLIENT_ID');

      if (!jiraClientId) {
        console.error('JIRA_CLIENT_ID not configured in environment');
        return new Response('Jira client ID not configured. Please add JIRA_CLIENT_ID as an edge function secret.', { status: 500 });
      }

      const redirectUri = `${Deno.env.get('SUPABASE_URL')}/functions/v1/jira-oauth`;
      
      // Use minimal scopes for testing, full scopes for production
      const scopes = minimal_scope 
        ? ['read:jira-user'] // Minimal scope for testing
        : ['read:jira-work', 'read:jira-user', 'write:jira-work', 'offline_access']; // Full scopes
      
      const state = await createStateRecord(supabase, product_id, 'jira', user_id, redirect_to);
      
      // Jira OAuth URL with precise parameter order (Atlassian is strict about this)
      const authUrl = `https://auth.atlassian.com/authorize?` +
        `audience=api.atlassian.com&` +
        `client_id=${encodeURIComponent(jiraClientId)}&` +
        `scope=${encodeURIComponent(scopes.join(' '))}&` +
        `redirect_uri=${encodeURIComponent(redirectUri)}&` +
        `state=${encodeURIComponent(state)}&` +
        `response_type=code&` +
        `prompt=consent`;

      console.log('=== JIRA OAUTH URL GENERATION ===');
      console.log('Generated Jira auth URL:', authUrl);
      console.log('Auth URL breakdown:', {
        clientId: jiraClientId ? 'PRESENT' : 'MISSING',
        clientIdLength: jiraClientId?.length || 0,
        redirectUri: redirectUri,
        scopes: scopes.join(' '),
        scopeCount: scopes.length,
        state: state ? 'PRESENT' : 'MISSING',
        stateLength: state?.length || 0,
        minimalScope: minimal_scope || false
      });
      console.log('Raw components for manual verification:');
      console.log('- Client ID:', jiraClientId);
      console.log('- Redirect URI:', redirectUri);
      console.log('- Scopes:', scopes);
      console.log('- State:', state);
      console.log('=== END JIRA OAUTH URL GENERATION ===');

      return new Response(
        JSON.stringify({ 
          auth_url: authUrl,
          debug: {
            client_id: jiraClientId,
            redirect_uri: redirectUri,
            scopes: scopes,
            minimal_scope: minimal_scope || false
          }
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );

    } else {
      return new Response('Method not allowed', { 
        status: 405, 
        headers: corsHeaders 
      });
    }

  } catch (error) {
    console.error('Jira OAuth error:', error)
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})