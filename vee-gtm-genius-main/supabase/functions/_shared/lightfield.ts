/**
 * Shared Lightfield API client for edge functions.
 *
 * Lightfield uses Bearer API keys (not OAuth) plus a required version
 * header. POSTs accept an idempotency key so retries don't double-write.
 * Rate limit is 25 req/s/org with X-RateLimit-* headers; on 429 we honour
 * Retry-After and fall back to exponential backoff for transient 5xx.
 *
 * The API key is decrypted from integration_secrets on first use and held
 * in module scope for the lifetime of the request (NOT cached across
 * invocations — Deno reuses isolates).
 */

const API_BASE_URL = Deno.env.get('LIGHTFIELD_API_BASE_URL') || 'https://api.lightfield.app/v1';
const API_VERSION  = Deno.env.get('LIGHTFIELD_API_VERSION')  || '2026-03-01';

// ── Encryption helpers (mirror canny/elevenlabs/hubspot pattern) ───────────
const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
const bytesToB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

async function getCryptoKeyOptional(): Promise<CryptoKey | null> {
  const keyB64 = Deno.env.get('ENCRYPTION_KEY');
  if (!keyB64) return null;
  const raw = b64ToBytes(keyB64);
  return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function encryptToken(plain?: string | null): Promise<string | null> {
  if (!plain) return null;
  const key = await getCryptoKeyOptional();
  if (!key) return plain;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plain);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded));
  return `${bytesToB64(iv)}:${bytesToB64(cipher)}`;
}

export async function decryptToken(stored?: string | null): Promise<string | null> {
  if (!stored) return null;
  // If ENCRYPTION_KEY isn't set we stored plaintext (dev only).
  if (!stored.includes(':')) return stored;
  const key = await getCryptoKeyOptional();
  if (!key) return stored;
  const [ivB64, cipherB64] = stored.split(':');
  const iv     = b64ToBytes(ivB64);
  const cipher = b64ToBytes(cipherB64);
  const plain  = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
  return new TextDecoder().decode(plain);
}

// ── Fetch API key for an integration ───────────────────────────────────────
export async function getLightfieldKey(supabase: any, integrationId: string): Promise<string> {
  const { data, error } = await supabase
    .from('integration_secrets')
    .select('encrypted_access_token')
    .eq('integration_id', integrationId)
    .maybeSingle();

  if (error || !data?.encrypted_access_token) {
    throw new Error('Lightfield API key not found for integration ' + integrationId);
  }

  const key = await decryptToken(data.encrypted_access_token);
  if (!key) throw new Error('Failed to decrypt Lightfield API key');
  return key;
}

// ── Request signing & headers ─────────────────────────────────────────────
function buildHeaders(apiKey: string, opts?: { idempotencyKey?: string }): Headers {
  const h = new Headers({
    'Authorization':     `Bearer ${apiKey}`,
    'Lightfield-Version': API_VERSION,
    'Content-Type':       'application/json',
  });
  if (opts?.idempotencyKey) {
    h.set('Idempotency-Key', opts.idempotencyKey);
  }
  return h;
}

export function generateIdempotencyKey(): string {
  // RFC 4122 v4-ish. Lightfield treats this opaquely so any unique string works.
  return crypto.randomUUID();
}

// ── Rate-limit-aware fetch with backoff ───────────────────────────────────
export interface LightfieldFetchOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  idempotencyKey?: string;
  /** Caller-provided abort signal */
  signal?: AbortSignal;
  /** Max retries on transient errors (default 4) */
  maxRetries?: number;
}

export interface LightfieldResponse<T> {
  ok: boolean;
  status: number;
  data?: T;
  errorText?: string;
  rateLimit?: {
    limit?: number;
    remaining?: number;
    resetAt?: number;
  };
}

async function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    if (signal) {
      signal.addEventListener('abort', () => {
        clearTimeout(t);
        reject(new Error('aborted'));
      }, { once: true });
    }
  });
}

/**
 * Call the Lightfield API. Retries 429 / 5xx automatically.
 * Returns the parsed JSON on success; errorText with the raw body on failure.
 */
export async function lightfieldFetch<T = unknown>(
  apiKey: string,
  path: string,
  opts: LightfieldFetchOptions = {},
): Promise<LightfieldResponse<T>> {
  const maxRetries = opts.maxRetries ?? 4;
  const url        = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  const headers    = buildHeaders(apiKey, { idempotencyKey: opts.idempotencyKey });

  let attempt = 0;
  while (true) {
    const res = await fetch(url, {
      method:  opts.method ?? 'GET',
      headers,
      body:    opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal:  opts.signal,
    });

    const rateLimit = {
      limit:     Number(res.headers.get('x-ratelimit-limit')     || 0) || undefined,
      remaining: Number(res.headers.get('x-ratelimit-remaining') || 0) || undefined,
      resetAt:   Number(res.headers.get('x-ratelimit-reset')     || 0) || undefined,
    };

    // 429 — honour Retry-After then backoff
    if (res.status === 429 && attempt < maxRetries) {
      const retryAfter = Number(res.headers.get('retry-after') || 0);
      const waitMs = retryAfter > 0 ? retryAfter * 1000 : Math.min(2 ** attempt * 250, 8000);
      console.warn(`[lightfield] 429 — waiting ${waitMs}ms (attempt ${attempt + 1}/${maxRetries})`);
      await sleep(waitMs, opts.signal);
      attempt += 1;
      continue;
    }

    // Transient 5xx — exponential backoff
    if (res.status >= 500 && res.status < 600 && attempt < maxRetries) {
      const waitMs = Math.min(2 ** attempt * 250, 8000);
      console.warn(`[lightfield] ${res.status} — waiting ${waitMs}ms (attempt ${attempt + 1}/${maxRetries})`);
      await sleep(waitMs, opts.signal);
      attempt += 1;
      continue;
    }

    if (!res.ok) {
      const errorText = await res.text();
      return { ok: false, status: res.status, errorText, rateLimit };
    }

    // 204 / empty body
    if (res.status === 204) {
      return { ok: true, status: 204, data: undefined, rateLimit };
    }

    const data = (await res.json()) as T;
    return { ok: true, status: res.status, data, rateLimit };
  }
}

// ── Pagination helper ──────────────────────────────────────────────────────
// Lightfield's list endpoints return cursor-paginated results. The shape of
// the response is { data: T[], next_cursor?: string }. We auto-page until
// next_cursor is null/undefined or the caller-imposed page cap is hit.
export interface PageOptions {
  limit?: number;
  filter?: Record<string, unknown>;
  maxPages?: number;
}

export async function* lightfieldPaginate<T = unknown>(
  apiKey: string,
  path: string,
  opts: PageOptions = {},
): AsyncGenerator<T[], void, void> {
  // Lightfield caps page size at 25 — passing more returns:
  //   HTTP 400 { "code": "limit_too_large", "message": "Limit must be less
  //   than or equal to 25." }
  // We compensate with more pages instead.
  const limit    = Math.min(opts.limit ?? 25, 25);
  const maxPages = opts.maxPages ?? 400;
  let cursor: string | undefined;
  let page = 0;

  while (page < maxPages) {
    const params = new URLSearchParams();
    params.set('limit', String(limit));
    if (cursor) params.set('cursor', cursor);
    for (const [k, v] of Object.entries(opts.filter ?? {})) {
      if (v !== undefined && v !== null) params.set(k, String(v));
    }
    const sep = path.includes('?') ? '&' : '?';
    const fullPath = `${path}${sep}${params.toString()}`;

    const res = await lightfieldFetch<{ data?: T[]; next_cursor?: string | null }>(apiKey, fullPath);
    if (!res.ok) {
      throw new Error(`Lightfield paginate ${path} failed: HTTP ${res.status} ${res.errorText ?? ''}`);
    }
    const items = res.data?.data ?? [];
    if (items.length === 0) return;
    yield items;
    // Defensive: if the API gave us fewer items than we asked for, we've
    // reached the end of the data regardless of what next_cursor says.
    // Lightfield's /tasks endpoint has been observed to return a stale
    // next_cursor past the last page, which then 400s with limit_too_large
    // on the next request. Trusting items.length is safer than trusting
    // the cursor.
    if (items.length < limit) return;
    cursor = res.data?.next_cursor || undefined;
    if (!cursor) return;
    page += 1;
  }
}
