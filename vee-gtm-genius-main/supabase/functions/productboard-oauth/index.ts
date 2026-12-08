import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Token encryption helpers (application-layer encryption)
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
  if (!key) return plain; // fallback to plaintext if key missing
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
async function createStateRecord(supabase: any, productId: string, provider: string, redirectTo?: string) {
  const state = generateState();
  const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const payload: any = { state, product_id: productId, provider, expires_at: expires };
  if (redirectTo) payload.redirect_to = redirectTo;
  const { error } = await supabase.from('oauth_states').insert(payload);
  if (error) throw new Error('Failed to create OAuth state');
  return state;
}
async function validateAndConsumeState(supabase: any, state: string, provider: string) {
  const { data: row, error } = await supabase
    .from('oauth_states')
    .select('product_id, expires_at, provider, redirect_to')
    .eq('state', state)
    .eq('provider', provider)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  if (error || !row) throw new Error('Invalid or expired OAuth state');
  await supabase.from('oauth_states').delete().eq('state', state).eq('provider', provider);
  return { product_id: row.product_id as string, redirect_to: row.redirect_to as string | null };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  try {
    if (req.method === 'GET') {
      // ── OAuth callback ──────────────────────────────────────────────
      const url = new URL(req.url);
      const code = url.searchParams.get('code');
      const state = url.searchParams.get('state');

      if (!code || !state) {
        console.error('Missing code or state parameter');
        return new Response('Missing required parameters', { status: 400 });
      }

      const stateData = await validateAndConsumeState(supabase, state, 'productboard');
      const productId = stateData.product_id;
      const redirectTo = stateData.redirect_to || undefined;
      console.log('Processing ProductBoard OAuth callback for product:', productId);

      // Exchange code for access token
      const clientId = Deno.env.get('PRODUCTBOARD_CLIENT_ID') ?? '';
      const clientSecret = Deno.env.get('PRODUCTBOARD_CLIENT_SECRET') ?? '';
      const redirectUri = `${Deno.env.get('SUPABASE_URL')}/functions/v1/productboard-oauth`;

      console.log('Exchanging code for token with ProductBoard...');
      console.log('Client ID:', clientId ? 'Present' : 'Missing');
      console.log('Client Secret:', clientSecret ? 'Present' : 'Missing');

      const tokenResponse = await fetch('https://app.productboard.com/oauth2/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          code,
        }),
      });

      if (!tokenResponse.ok) {
        const errorText = await tokenResponse.text();
        console.error('Token exchange failed:', tokenResponse.status, errorText);
        return new Response(`Token exchange failed: ${errorText}`, { status: 400 });
      }

      const tokenData = await tokenResponse.json();
      console.log('Token exchange successful');
      console.log('Access token received:', tokenData.access_token ? 'Present' : 'Missing');
      console.log('Refresh token received:', tokenData.refresh_token ? 'Present' : 'Missing');

      // Fetch basic account info to confirm connection
      const userResponse = await fetch('https://api.productboard.com/members/me', {
        headers: {
          'Authorization': `Bearer ${tokenData.access_token}`,
          'X-Version': '1',
        },
      });

      let accountName = 'ProductBoard Account';
      if (userResponse.ok) {
        const userData = await userResponse.json();
        accountName = userData.data?.name || userData.data?.email || accountName;
        console.log('ProductBoard account:', accountName);
      } else {
        console.warn('Could not fetch ProductBoard user info:', userResponse.status);
      }

      // Calculate token expiry
      const expiresAt = tokenData.expires_in
        ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString()
        : null;

      // Store integration (without tokens in main table)
      const { data: integration, error } = await supabase
        .from('integrations')
        .upsert({
          product_id: productId,
          integration_type: 'productboard',
          account_name: accountName,
          token_expires_at: expiresAt,
          connection_data: {
            connected_at: new Date().toISOString(),
            account_name: accountName,
          },
          last_synced_at: new Date().toISOString(),
        }, {
          onConflict: 'product_id,integration_type'
        })
        .select()
        .single();

      if (error) {
        console.error('Database error:', error);
        return new Response('Database error', { status: 500 });
      }

      // Store encrypted tokens
      if (integration?.id) {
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

      console.log('ProductBoard integration stored:', integration.id);

      // Trigger initial sync
      try {
        await supabase.functions.invoke('productboard-sync', {
          body: { integration_id: integration.id }
        });
        console.log('Initial sync triggered');
      } catch (syncError) {
        console.error('Failed to trigger sync:', syncError);
      }

      // Redirect back to app
      const siteUrl = Deno.env.get('SITE_URL') || 'http://localhost:5173';
      const urlTo = new URL(redirectTo || `${siteUrl}/integrations`);
      urlTo.searchParams.set('productboard_connected', 'true');
      return new Response(null, {
        status: 302,
        headers: {
          ...corsHeaders,
          'Location': urlTo.toString(),
        },
      });

    } else if (req.method === 'POST') {
      // ── OAuth initiation ────────────────────────────────────────────
      const { product_id, redirect_to } = await req.json();

      if (!product_id) {
        return new Response(
          JSON.stringify({ error: 'Product ID is required' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const clientId = Deno.env.get('PRODUCTBOARD_CLIENT_ID');
      if (!clientId) {
        return new Response(
          JSON.stringify({ error: 'ProductBoard OAuth is not configured. Missing PRODUCTBOARD_CLIENT_ID.' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const redirectUri = `${Deno.env.get('SUPABASE_URL')}/functions/v1/productboard-oauth`;
      const state = await createStateRecord(supabase, product_id, 'productboard', redirect_to);

      const authUrl = `https://app.productboard.com/oauth2/authorize?` +
        `client_id=${clientId}&` +
        `redirect_uri=${encodeURIComponent(redirectUri)}&` +
        `response_type=code&` +
        `state=${state}`;

      return new Response(
        JSON.stringify({ auth_url: authUrl }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );

    } else {
      return new Response('Method not allowed', {
        status: 405,
        headers: corsHeaders
      });
    }

  } catch (error) {
    console.error('OAuth error:', error);
    return new Response('Internal server error', {
      status: 500,
      headers: corsHeaders
    });
  }
});
