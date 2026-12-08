import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.52.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// ── Encryption (shared pattern with productboard-sync) ──────────────────────

const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const tryB64ToBytes = (v: string): Uint8Array | null => { try { return b64ToBytes(v); } catch { return null; } };
const isValidAesKeyLength = (b: Uint8Array) => [16, 24, 32].includes(b.byteLength);
const bytesEqual = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);

async function getCryptoKeysOptional(usages: KeyUsage[]): Promise<CryptoKey[]> {
  const envKey = Deno.env.get("ENCRYPTION_KEY");
  if (!envKey) return [];
  const candidates: Uint8Array[] = [];
  const b64 = tryB64ToBytes(envKey);
  if (b64 && isValidAesKeyLength(b64)) candidates.push(b64);
  const utf8 = new TextEncoder().encode(envKey);
  if (isValidAesKeyLength(utf8) && !candidates.some((c) => bytesEqual(c, utf8))) candidates.push(utf8);
  const keys: CryptoKey[] = [];
  for (const raw of candidates) {
    try { keys.push(await crypto.subtle.importKey("raw", raw.buffer as ArrayBuffer, "AES-GCM", false, usages)); } catch { /* skip */ }
  }
  return keys;
}

async function decryptToken(data?: string | null): Promise<string | null> {
  if (!data) return null;
  if (!data.includes(":")) return data;
  const [ivB64, ctB64] = data.split(":");
  const iv = ivB64 ? tryB64ToBytes(ivB64) : null;
  const ct = ctB64 ? tryB64ToBytes(ctB64) : null;
  if (!iv || !ct) return null;
  const keys = await getCryptoKeysOptional(["decrypt"]);
  for (const key of keys) {
    try {
      const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: iv.buffer as ArrayBuffer }, key, (ct as Uint8Array).buffer as ArrayBuffer);
      return new TextDecoder().decode(plain);
    } catch { /* next */ }
  }
  return null;
}

// ── Operation dispatch table ────────────────────────────────────────────────

const PB_BASE = "https://api.productboard.com";

interface OpDef {
  method: string;
  path: (id?: string) => string;
  requiresId: boolean;
  buildBody: (payload: Record<string, unknown>) => Record<string, unknown>;
}

const OPERATIONS: Record<string, OpDef> = {
  create_insight: {
    method: "POST",
    path: () => "/notes",
    requiresId: false,
    buildBody: (p) => ({
      title: p.title ?? "Vee Insight",
      content: p.content ?? "",
      ...(p.tags ? { tags: p.tags } : {}),
      source: {
        system: "vee",
        ...(p.source_url ? { url: p.source_url } : {}),
      },
      ...(p.feature_id ? { feature: { id: p.feature_id } } : {}),
    }),
  },

  update_feature: {
    method: "PATCH",
    path: (id) => `/features/${id}`,
    requiresId: true,
    buildBody: (p) => {
      // v2 granular PATCH: use `patch` for array fields, `fields` for scalar
      // NEVER mix both — API rejects it
      const body: Record<string, unknown> = {};
      const patchOps: Record<string, unknown> = {};
      const fields: Record<string, unknown> = {};

      if (p.description !== undefined) fields.description = p.description;
      if (p.status !== undefined) fields.status = { name: p.status };
      if (p.name !== undefined) fields.name = p.name;

      // For tags, use addItems to avoid overwriting
      if (p.tags && Array.isArray(p.tags) && p.tags.length > 0) {
        patchOps.tags = { addItems: p.tags };
      }

      if (Object.keys(patchOps).length > 0) {
        body.patch = patchOps;
      } else if (Object.keys(fields).length > 0) {
        body.fields = fields;
      }

      // Fallback: if content is provided but no specific fields, update description
      if (Object.keys(body).length === 0 && p.content) {
        body.fields = { description: p.content };
      }

      return body;
    },
  },

  create_feature: {
    method: "POST",
    path: () => "/features",
    requiresId: false,
    buildBody: (p) => ({
      name: p.title ?? p.name ?? "New Feature",
      description: p.content ?? p.description ?? "",
      ...(p.status ? { status: { name: p.status } } : {}),
      ...(p.component_id ? { parent: { component: { id: p.component_id } } } : {}),
    }),
  },

  create_initiative: {
    method: "POST",
    path: () => "/initiatives",
    requiresId: false,
    buildBody: (p) => ({
      name: p.title ?? p.name ?? "New Initiative",
      description: p.content ?? p.description ?? "",
      ...(p.timeframe_start || p.timeframe_end
        ? {
            timeframe: {
              ...(p.timeframe_start ? { startDate: p.timeframe_start } : {}),
              ...(p.timeframe_end ? { endDate: p.timeframe_end } : {}),
              granularity: p.timeframe_granularity ?? "month",
            },
          }
        : {}),
    }),
  },
};

// ── Rate-limited fetch with backoff ─────────────────────────────────────────

const MAX_RETRIES = 3;

async function pbWrite(
  method: string,
  url: string,
  apiKey: string,
  body: Record<string, unknown>,
): Promise<{ ok: boolean; status: number; data: any }> {
  let delay = 1000;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30_000);

    try {
      const res = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "X-Version": "1",
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (res.status === 429) {
        const retryAfter = parseInt(res.headers.get("Retry-After") ?? "", 10);
        const waitMs = retryAfter > 0 ? retryAfter * 1000 : delay;
        console.warn(`Rate limited (429), retrying in ${waitMs}ms`);
        await new Promise((r) => setTimeout(r, waitMs));
        delay = Math.min(delay * 2, 30_000);
        continue;
      }

      const data = await res.json().catch(() => ({}));
      return { ok: res.ok, status: res.status, data };
    } catch (err) {
      clearTimeout(timer);
      if (attempt === MAX_RETRIES) throw err;
      await new Promise((r) => setTimeout(r, delay));
      delay = Math.min(delay * 2, 30_000);
    }
  }

  throw new Error("Exhausted retries");
}

// ── Main handler ────────────────────────────────────────────────────────────

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const { integration_id, operation, payload, productboard_id } = (await req.json()) as {
      integration_id?: string;
      operation?: string;
      payload?: Record<string, unknown>;
      productboard_id?: string;
    };

    if (!integration_id) return json({ error: "Missing integration_id" }, 400);
    if (!operation) return json({ error: "Missing operation" }, 400);

    const opDef = OPERATIONS[operation];
    if (!opDef) return json({ error: `Unknown operation: ${operation}` }, 400);
    if (opDef.requiresId && !productboard_id) {
      return json({ error: `Operation '${operation}' requires productboard_id` }, 400);
    }

    // ── Load API key ──────────────────────────────────────────────────────
    const { data: secretRow } = await supabase
      .from("integration_secrets")
      .select("encrypted_access_token")
      .eq("integration_id", integration_id)
      .maybeSingle();

    let apiKey = await decryptToken(secretRow?.encrypted_access_token);
    if (!apiKey) {
      const { data: integration } = await supabase
        .from("integrations")
        .select("access_token, connection_data")
        .eq("id", integration_id)
        .single();
      apiKey = integration?.access_token ?? (integration?.connection_data as any)?.api_key ?? null;
    }
    if (!apiKey) return json({ error: "No API key — reconnect Productboard" }, 401);

    // ── Build and execute request ─────────────────────────────────────────
    const path = opDef.path(productboard_id);
    const url = `${PB_BASE}${path}`;
    const body = opDef.buildBody(payload ?? {});

    console.log(`Productboard ${operation}: ${opDef.method} ${url}`);
    console.log("Payload:", JSON.stringify(body).slice(0, 500));

    const result = await pbWrite(opDef.method, url, apiKey, body);

    if (!result.ok) {
      console.error(`Productboard API ${result.status}:`, JSON.stringify(result.data));
      return json(
        {
          error: `Productboard API ${result.status}: ${result.data?.message ?? result.data?.error ?? "Unknown error"}`,
          details: result.data,
        },
        result.status >= 500 ? 502 : result.status,
      );
    }

    const pbId = result.data?.data?.id ?? result.data?.id ?? productboard_id;
    const pbUrl = result.data?.data?.links?.html ?? result.data?.links?.html ?? null;

    console.log(`Productboard ${operation} success: id=${pbId}`);

    return json({
      success: true,
      productboard_id: pbId,
      url: pbUrl,
      operation,
      productboard_response: result.data,
    });
  } catch (err: any) {
    console.error("productboard-write error:", err);
    return json({ error: err.message ?? "Internal error" }, 500);
  }
});
