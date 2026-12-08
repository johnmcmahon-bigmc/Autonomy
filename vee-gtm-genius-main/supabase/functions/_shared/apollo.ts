// ─────────────────────────────────────────────────────────────────────────
// Apollo shared helpers — token decryption, transparent refresh, backoff
// loop for outbound HTTP. Used by apollo-enrichment, apollo-search,
// apollo-sequence-add, apollo-contact-update.
//
// Why a shared module (not copy-paste like Canny/HubSpot):
//   - dry_run safety relies on the side-effecting fetch sitting behind a
//     single helper (apolloRequest); easier to audit one call site than
//     four divergent copies.
//   - refresh is non-trivial (race window + re-encrypt + re-store) and
//     should not drift between functions.
// ─────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0'

const APOLLO_API_BASE = 'https://api.apollo.io'
const APOLLO_TOKEN_URL = 'https://app.apollo.io/api/v1/oauth/token'
const REFRESH_LEEWAY_MS = 5 * 60 * 1000   // refresh if within 5 min of expiry
const MAX_RETRIES = 3

// ── AES-GCM helpers ──────────────────────────────────────────────────────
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

async function decryptToken(stored?: string | null): Promise<string | null> {
  if (!stored) return null
  if (!stored.includes(':')) return stored   // plaintext fallback
  const key = await getCryptoKeyOptional()
  if (!key) throw new Error('ENCRYPTION_KEY missing; cannot decrypt Apollo token')
  const [ivB64, ctB64] = stored.split(':')
  const iv = b64ToBytes(ivB64)
  const ct = b64ToBytes(ctB64)
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct)
  return new TextDecoder().decode(plain)
}

// ── Audit log ────────────────────────────────────────────────────────────
export async function auditApollo(
  supabase: SupabaseClient,
  action: string,
  metadata: Record<string, unknown>,
) {
  try {
    await supabase.from('audit_logs').insert({
      action,
      resource_type: 'integration',
      metadata,
    })
  } catch (e) {
    console.error('apollo audit log insert failed', e)
  }
}

// ── Resolve integration row ──────────────────────────────────────────────
export interface ApolloIntegrationRow {
  id: string
  product_id: string
  account_name: string | null
  token_expires_at: string | null
  metadata_json: any
  connection_data: any
}

export async function getApolloIntegration(
  supabase: SupabaseClient,
  productId: string,
): Promise<ApolloIntegrationRow | null> {
  const { data, error } = await supabase
    .from('integrations')
    .select('id, product_id, account_name, token_expires_at, metadata_json, connection_data')
    .eq('product_id', productId)
    .eq('integration_type', 'apollo')
    .maybeSingle()
  if (error) {
    console.error('getApolloIntegration error:', error)
    return null
  }
  return data as ApolloIntegrationRow | null
}

// ── Access token resolution (with transparent refresh) ──────────────────
async function refreshAccessToken(
  supabase: SupabaseClient,
  integrationId: string,
  refreshTokenPlain: string,
): Promise<string> {
  const clientId = Deno.env.get('APOLLO_CLIENT_ID')
  const clientSecret = Deno.env.get('APOLLO_CLIENT_SECRET')
  if (!clientId || !clientSecret) {
    throw new Error('APOLLO_CLIENT_ID/APOLLO_CLIENT_SECRET not configured')
  }

  const res = await fetch(APOLLO_TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshTokenPlain,
    }),
  })
  if (!res.ok) {
    const text = await res.text()
    // 4xx on refresh = the refresh token itself is dead. Mark for reconnect
    // so the UI shows the prompt instead of looping.
    await supabase
      .from('integrations')
      .update({ metadata_json: { requires_reconnect: true, last_refresh_error: text.slice(0, 200) } })
      .eq('id', integrationId)
    throw new Error(`Apollo token refresh failed: ${res.status} ${text.slice(0, 200)}`)
  }
  const data = await res.json()
  const newAccess = data.access_token as string
  const newRefresh = (data.refresh_token as string | undefined) ?? refreshTokenPlain
  const expiresInSec = Number(data.expires_in ?? 3600)

  const encAccess = await encryptToken(newAccess)
  const encRefresh = await encryptToken(newRefresh)
  await supabase.from('integration_secrets').update({
    encrypted_access_token: encAccess,
    encrypted_refresh_token: encRefresh,
  }).eq('integration_id', integrationId)
  await supabase.from('integrations').update({
    token_expires_at: new Date(Date.now() + expiresInSec * 1000).toISOString(),
    metadata_json: { requires_reconnect: false },
  }).eq('id', integrationId)
  return newAccess
}

export async function getApolloAccessToken(
  supabase: SupabaseClient,
  integration: ApolloIntegrationRow,
): Promise<string> {
  const { data: secret } = await supabase
    .from('integration_secrets')
    .select('encrypted_access_token, encrypted_refresh_token')
    .eq('integration_id', integration.id)
    .maybeSingle()
  if (!secret?.encrypted_access_token) {
    throw new Error('NO_TOKEN: Apollo not connected — reconnect Apollo')
  }

  const expiresAt = integration.token_expires_at ? new Date(integration.token_expires_at).getTime() : 0
  const willExpireSoon = expiresAt > 0 && (expiresAt - Date.now()) < REFRESH_LEEWAY_MS

  if (willExpireSoon && secret.encrypted_refresh_token) {
    const refreshPlain = await decryptToken(secret.encrypted_refresh_token)
    if (refreshPlain) {
      try {
        return await refreshAccessToken(supabase, integration.id, refreshPlain)
      } catch (e) {
        console.warn('Refresh failed, falling back to existing access token:', e)
        // Fall through to use the existing (possibly expired) token. If it
        // really is dead, the call will return 401 and bubble up.
      }
    }
  }

  const access = await decryptToken(secret.encrypted_access_token)
  if (!access) throw new Error('NO_TOKEN: failed to decrypt Apollo access token')
  return access
}

// ── Outbound HTTP with backoff (mirrors hubspot-write pattern) ──────────
export interface ApolloRequestResult {
  ok: boolean
  status: number
  data: any
}

export async function apolloRequest(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  accessToken: string,
  body?: Record<string, unknown>,
): Promise<ApolloRequestResult> {
  const url = path.startsWith('http') ? path : `${APOLLO_API_BASE}${path}`
  let delay = 1000
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 30_000)
    try {
      const res = await fetch(url, {
        method,
        headers: {
          // Apollo OAuth: Bearer header (NOT X-Api-Key, which is for the
          // legacy API-key auth path).
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      })
      clearTimeout(timer)
      if (res.status === 429) {
        const retryAfter = parseInt(res.headers.get('Retry-After') ?? '', 10)
        const waitMs = retryAfter > 0 ? retryAfter * 1000 : delay
        console.warn(`Apollo 429, waiting ${waitMs}ms`)
        await new Promise(r => setTimeout(r, waitMs))
        delay = Math.min(delay * 2, 30_000)
        continue
      }
      const data = await res.json().catch(() => ({}))
      return { ok: res.ok, status: res.status, data }
    } catch (err) {
      clearTimeout(timer)
      if (attempt === MAX_RETRIES) throw err
      await new Promise(r => setTimeout(r, delay))
      delay = Math.min(delay * 2, 30_000)
    }
  }
  throw new Error('Exhausted retries')
}

// ── 401 handling: mark integration as needing reconnect ─────────────────
export async function markRequiresReconnect(supabase: SupabaseClient, integrationId: string) {
  await supabase
    .from('integrations')
    .update({ metadata_json: { requires_reconnect: true } })
    .eq('id', integrationId)
}

// ── Standard JSON envelope ──────────────────────────────────────────────
export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}
