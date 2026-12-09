// ─────────────────────────────────────────────────────────────────────────
// RBAC Phase F — API key verification helper for edge functions
//
// Usage from an edge function that wants to accept either a Clerk JWT OR
// a Vee API key as its auth:
//
//   const auth = await authenticate(req, admin);
//   if (auth.kind === 'unauthorized') return new Response('unauthorized', { status: 401 });
//   if (auth.kind === 'api_key' && !auth.scopes.includes('api:write')) {
//     return new Response('forbidden', { status: 403 });
//   }
//
// The token format on the wire is:   Bearer <prefix>.<secret>
// where <prefix> is the 12+ char public identifier and <secret> is a
// 32-char random string. We SHA-256 the secret and hand both parts to
// verify_api_key().
// ─────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';

export type ApiKeyAuth = {
  kind: 'api_key';
  key_id: string;
  organization_id: string;
  scopes: string[];
  created_by: string;
};

export type JwtAuth = {
  kind: 'jwt';
  token: string;
};

export type UnauthorizedAuth = {
  kind: 'unauthorized';
  reason: string;
};

export type AuthResult = ApiKeyAuth | JwtAuth | UnauthorizedAuth;

async function sha256Hex(input: string): Promise<string> {
  const buf = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function clientIp(req: Request): string | null {
  const xf = req.headers.get('x-forwarded-for');
  if (xf) return xf.split(',')[0].trim();
  const real = req.headers.get('x-real-ip');
  if (real) return real.trim();
  return null;
}

/**
 * Distinguish a Vee API key from a Clerk JWT by shape:
 *   - API keys look like `<prefix>.<secret>` where prefix starts with "vee_"
 *     and contains no dots.
 *   - JWTs contain two dots and are much longer.
 *
 * Callers that only want to accept one mode can check `auth.kind`.
 */
export async function authenticate(
  req: Request,
  admin: SupabaseClient,
): Promise<AuthResult> {
  const header = req.headers.get('Authorization') ?? '';
  const token = header.replace(/^Bearer\s+/i, '').trim();
  if (!token) return { kind: 'unauthorized', reason: 'missing Authorization header' };

  // Heuristic: a Vee API key is `<prefix>.<secret>` with exactly one '.'.
  // JWTs have two '.' (header.payload.signature).
  const dots = token.split('.').length - 1;
  if (dots === 1 && token.startsWith('vee_')) {
    return await verifyApiKey(token, admin, clientIp(req));
  }

  // Anything else we treat as a JWT and hand back to the caller so they
  // can run their existing `auth.getUser(token)` path.
  return { kind: 'jwt', token };
}

async function verifyApiKey(
  rawToken: string,
  admin: SupabaseClient,
  ip: string | null,
): Promise<AuthResult> {
  const idx = rawToken.indexOf('.');
  if (idx <= 0 || idx === rawToken.length - 1) {
    return { kind: 'unauthorized', reason: 'malformed api key' };
  }
  const prefix = rawToken.slice(0, idx);
  const secret = rawToken.slice(idx + 1);
  if (secret.length < 16) return { kind: 'unauthorized', reason: 'malformed api key' };

  const key_hash = await sha256Hex(secret);
  const { data, error } = await admin.rpc('verify_api_key', {
    p_prefix: prefix,
    p_key_hash: key_hash,
    p_ip: ip,
  });
  if (error) {
    console.error('[api_keys] verify_api_key rpc error', error);
    return { kind: 'unauthorized', reason: 'verify failed' };
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.id) return { kind: 'unauthorized', reason: 'invalid or revoked api key' };

  return {
    kind: 'api_key',
    key_id: row.id as string,
    organization_id: row.organization_id as string,
    scopes: (row.scopes as string[]) ?? [],
    created_by: row.created_by as string,
  };
}

/**
 * Client-side helper for the `manage-api-keys` edge function only — it
 * mints the prefix + secret and returns both the raw token (shown once)
 * and the SHA-256 hash to hand off to `create_api_key`.
 */
export async function mintApiKeyMaterial(): Promise<{
  prefix: string;
  secret: string;
  key_hash: string;
  raw_token: string;
}> {
  const randomHex = (bytes: number) => {
    const arr = new Uint8Array(bytes);
    crypto.getRandomValues(arr);
    return Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('');
  };
  const prefix = `vee_live_${randomHex(4)}`;     // 8 hex chars → ~4B
  const secret = randomHex(24);                    // 48 hex chars → 192 bits
  const key_hash = await sha256Hex(secret);
  const raw_token = `${prefix}.${secret}`;
  return { prefix, secret, key_hash, raw_token };
}
