import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ── HubSpot write edge function ────────────────────────────────────────────
// Minimal POST/PATCH surface for the chat-initiated `propose_update` tool.
// Supported operations:
//   - append_note        → add an engagement (type NOTE) on a deal/contact
//   - update_deal        → PATCH /crm/v3/objects/deals/{id}
//   - update_contact     → PATCH /crm/v3/objects/contacts/{id}
//
// Auth: reuses the global HUBSPOT_ACCESS_TOKEN env var (matches the pattern
// used by hubspot-search / hubspot-list-contacts). Per-integration tokens can
// be plumbed in later.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

const HUBSPOT_BASE = "https://api.hubapi.com";

interface OpDef {
  build: (payload: Record<string, unknown>) => {
    method: string;
    path: string;
    body?: Record<string, unknown>;
  };
}

const OPERATIONS: Record<string, OpDef> = {
  // Append a note to a deal (or contact when `contact_id` is set).
  append_note: {
    build: (p) => {
      const dealId = p.deal_id as string | undefined;
      const contactId = p.contact_id as string | undefined;
      const noteBody = String(p.note ?? p.content ?? "");
      // HubSpot engagements API: create a note, then associate.
      const associations: any[] = [];
      if (dealId) {
        associations.push({
          to: { id: dealId },
          types: [{ associationCategory: "HUBSPOT_DEFINED", associationTypeId: 214 }],
        });
      }
      if (contactId) {
        associations.push({
          to: { id: contactId },
          types: [{ associationCategory: "HUBSPOT_DEFINED", associationTypeId: 202 }],
        });
      }
      return {
        method: "POST",
        path: "/crm/v3/objects/notes",
        body: {
          properties: {
            hs_note_body: noteBody,
            hs_timestamp: new Date().toISOString(),
          },
          associations,
        },
      };
    },
  },

  update_deal: {
    build: (p) => {
      const dealId = p.deal_id as string;
      if (!dealId) throw new Error("deal_id is required");
      const properties = (p.properties ?? p.fields ?? {}) as Record<string, unknown>;
      return {
        method: "PATCH",
        path: `/crm/v3/objects/deals/${encodeURIComponent(dealId)}`,
        body: { properties },
      };
    },
  },

  update_contact: {
    build: (p) => {
      const contactId = p.contact_id as string;
      if (!contactId) throw new Error("contact_id is required");
      const properties = (p.properties ?? p.fields ?? {}) as Record<string, unknown>;
      return {
        method: "PATCH",
        path: `/crm/v3/objects/contacts/${encodeURIComponent(contactId)}`,
        body: { properties },
      };
    },
  },
};

// ── Rate-limited fetch with backoff (mirrors productboard-write) ────────────
const MAX_RETRIES = 3;

async function hubspotRequest(
  method: string,
  url: string,
  apiKey: string,
  body?: Record<string, unknown>,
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
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.status === 429) {
        const retryAfter = parseInt(res.headers.get("Retry-After") ?? "", 10);
        const waitMs = retryAfter > 0 ? retryAfter * 1000 : delay;
        console.warn(`HubSpot 429, waiting ${waitMs}ms`);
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

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    // Auth — expect a Clerk / Supabase JWT; same pattern as hubspot-search.
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return json({ error: "Unauthorized" }, 401);
    }
    const authClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: userResult, error: authErr } = await authClient.auth.getUser();
    if (authErr || !userResult?.user) return json({ error: "Unauthorized" }, 401);

    const { operation, payload } = (await req.json()) as {
      operation?: string;
      payload?: Record<string, unknown>;
    };

    if (!operation) return json({ error: "Missing operation" }, 400);
    const opDef = OPERATIONS[operation];
    if (!opDef) return json({ error: `Unknown operation: ${operation}` }, 400);

    const apiKey = Deno.env.get("HUBSPOT_ACCESS_TOKEN");
    if (!apiKey) return json({ error: "HUBSPOT_ACCESS_TOKEN not configured" }, 500);

    const { method, path, body } = opDef.build(payload ?? {});
    const url = `${HUBSPOT_BASE}${path}`;

    console.log(`HubSpot ${operation}: ${method} ${url}`);
    const result = await hubspotRequest(method, url, apiKey, body);

    if (!result.ok) {
      console.error(`HubSpot ${result.status}:`, JSON.stringify(result.data));
      return json(
        {
          error: `HubSpot API ${result.status}: ${result.data?.message ?? result.data?.error ?? "Unknown error"}`,
          details: result.data,
        },
        result.status >= 500 ? 502 : result.status,
      );
    }

    const hsId = result.data?.id ?? null;
    return json({
      success: true,
      operation,
      hubspot_id: hsId,
      url: hsId
        ? operation === "append_note"
          ? `https://app.hubspot.com/contacts/engagements/${hsId}`
          : null
        : null,
      response: result.data,
    });
  } catch (err: any) {
    console.error("hubspot-write error:", err);
    return json({ error: err.message ?? "Internal error" }, 500);
  }
});
