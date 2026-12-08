// LinkedIn Post Edge Function — Create posts on personal profiles
// Handles text posts and text+image posts via LinkedIn v2 Posts API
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

// Token encryption helpers
const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
async function getCryptoKeyOptional(): Promise<CryptoKey | null> {
  const keyB64 = Deno.env.get('ENCRYPTION_KEY');
  if (!keyB64) return null;
  const raw = b64ToBytes(keyB64);
  return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function decryptToken(data?: string | null): Promise<string | null> {
  if (!data) return null;
  if (!data.includes(':')) return data; // plaintext fallback
  const key = await getCryptoKeyOptional();
  if (!key) throw new Error('ENCRYPTION_KEY missing; cannot decrypt');
  const [ivB64, ctB64] = data.split(':');
  const iv = b64ToBytes(ivB64);
  const ct = b64ToBytes(ctB64);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
  return new TextDecoder().decode(plain);
}
const bytesToB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
async function encryptToken(plain?: string | null): Promise<string | null> {
  if (!plain) return null;
  const key = await getCryptoKeyOptional();
  if (!key) return plain;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plain);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded));
  return `${bytesToB64(iv)}:${bytesToB64(cipher)}`;
}

const LINKEDIN_API_VERSION = Deno.env.get('LINKEDIN_API_VERSION') || '202501';

interface PostRequest {
  integration_id: string;
  person_urn: string;
  commentary: string;
  visibility?: 'PUBLIC' | 'CONNECTIONS';
  post_type?: 'text' | 'image';
  media_url?: string | null; // URL of image to upload (for image posts)
}

async function getAccessToken(supabase: any, integrationId: string): Promise<string> {
  const { data: secret, error } = await supabase
    .from('integration_secrets')
    .select('encrypted_access_token, encrypted_refresh_token')
    .eq('integration_id', integrationId)
    .maybeSingle();

  if (error || !secret?.encrypted_access_token) {
    throw new Error('LinkedIn access token not found');
  }

  // Check if token is about to expire
  const { data: integration } = await supabase
    .from('integrations')
    .select('token_expires_at')
    .eq('id', integrationId)
    .maybeSingle();

  const expiresAt = integration?.token_expires_at ? new Date(integration.token_expires_at) : null;
  const isExpiring = expiresAt && (expiresAt.getTime() - Date.now()) < 5 * 60 * 1000; // 5min buffer

  if (isExpiring && secret.encrypted_refresh_token) {
    console.log('[linkedin-post] Token expiring soon, refreshing...');
    return await refreshAccessToken(supabase, integrationId, secret.encrypted_refresh_token);
  }

  return (await decryptToken(secret.encrypted_access_token))!;
}

async function refreshAccessToken(supabase: any, integrationId: string, encryptedRefreshToken: string): Promise<string> {
  const refreshToken = await decryptToken(encryptedRefreshToken);
  if (!refreshToken) throw new Error('Failed to decrypt refresh token');

  const clientId = Deno.env.get('LINKEDIN_PERSONAL_CLIENT_ID') || '';
  const clientSecret = Deno.env.get('LINKEDIN_PERSONAL_CLIENT_SECRET') || '';

  const res = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });

  const data = await res.json();
  if (!res.ok || data.error) {
    console.error('[linkedin-post] Token refresh failed:', data);
    throw new Error(`Token refresh failed: ${data.error_description || data.error}`);
  }

  // Store refreshed tokens
  const encAccess = await encryptToken(data.access_token);
  const encRefresh = data.refresh_token ? await encryptToken(data.refresh_token) : null;
  const updatePayload: any = { encrypted_access_token: encAccess };
  if (encRefresh) updatePayload.encrypted_refresh_token = encRefresh;
  await supabase.from('integration_secrets').update(updatePayload).eq('integration_id', integrationId);

  // Update expiry
  if (data.expires_in) {
    await supabase.from('integrations').update({
      token_expires_at: new Date(Date.now() + data.expires_in * 1000).toISOString(),
    }).eq('id', integrationId);
  }

  console.log('[linkedin-post] Token refreshed successfully');
  return data.access_token;
}

async function uploadImage(accessToken: string, personUrn: string, imageUrl: string): Promise<string> {
  // Step 1: Initialize upload
  const initRes = await fetch('https://api.linkedin.com/rest/images?action=initializeUpload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'LinkedIn-Version': LINKEDIN_API_VERSION,
    },
    body: JSON.stringify({
      initializeUploadRequest: {
        owner: `urn:li:person:${personUrn}`,
      },
    }),
  });

  const initData = await initRes.json();
  if (!initRes.ok) {
    console.error('[linkedin-post] Image upload init failed:', initData);
    throw new Error(`Image upload init failed: ${JSON.stringify(initData)}`);
  }

  const uploadUrl = initData.value?.uploadUrl;
  const imageUrn = initData.value?.image;
  if (!uploadUrl || !imageUrn) {
    throw new Error('Missing uploadUrl or image URN from LinkedIn');
  }

  // Step 2: Download the image from the provided URL
  const imageRes = await fetch(imageUrl);
  if (!imageRes.ok) throw new Error(`Failed to download image from ${imageUrl}`);
  const imageBlob = await imageRes.blob();

  // Step 3: Upload binary to LinkedIn
  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': imageBlob.type || 'application/octet-stream',
    },
    body: imageBlob,
  });

  if (!putRes.ok) {
    const errorText = await putRes.text().catch(() => '');
    throw new Error(`Image upload PUT failed: ${putRes.status} ${errorText}`);
  }

  console.log('[linkedin-post] Image uploaded:', imageUrn);
  return imageUrn;
}

async function createPost(accessToken: string, personUrn: string, commentary: string, visibility: string, imageUrn?: string) {
  const body: any = {
    author: `urn:li:person:${personUrn}`,
    commentary,
    visibility,
    distribution: {
      feedDistribution: 'MAIN_FEED',
      targetEntities: [],
      thirdPartyDistributionChannels: [],
    },
    lifecycleState: 'PUBLISHED',
  };

  if (imageUrn) {
    body.content = {
      media: {
        title: 'Image',
        id: imageUrn,
      },
    };
  }

  const res = await fetch('https://api.linkedin.com/rest/posts', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'LinkedIn-Version': LINKEDIN_API_VERSION,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    console.error('[linkedin-post] Post creation failed:', res.status, errorBody);
    throw new Error(`LinkedIn post failed: ${res.status} ${errorBody.message || JSON.stringify(errorBody)}`);
  }

  // LinkedIn returns 201 with x-restli-id header containing the post URN
  const postUrn = res.headers.get('x-restli-id') || '';
  console.log('[linkedin-post] Post created:', postUrn);
  return { postUrn, status: res.status };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405, headers: corsHeaders })
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  try {
    const body: PostRequest = await req.json();
    const { integration_id, person_urn, commentary, visibility = 'PUBLIC', post_type = 'text', media_url } = body;

    if (!integration_id || !person_urn || !commentary?.trim()) {
      return json({ error: 'Missing required fields: integration_id, person_urn, commentary' }, 400);
    }

    // Get access token (with auto-refresh)
    const accessToken = await getAccessToken(supabase, integration_id);

    // Upload image if this is an image post
    let imageUrn: string | undefined;
    if (post_type === 'image' && media_url) {
      imageUrn = await uploadImage(accessToken, person_urn, media_url);
    }

    // Create the post
    const result = await createPost(accessToken, person_urn, commentary, visibility, imageUrn);

    return json({
      success: true,
      post_urn: result.postUrn,
      post_type,
      visibility,
    });
  } catch (error: any) {
    console.error('[linkedin-post] Error:', error);
    return json({ error: error.message || 'Failed to create LinkedIn post' }, 500);
  }
})
