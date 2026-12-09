import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ── Linear write edge function ─────────────────────────────────────────────
// Minimal GraphQL write surface for the chat-initiated `propose_update` tool.
// Supported operations:
//   - create_issue       → issueCreate mutation
//   - post_comment       → commentCreate mutation
//   - update_issue_state → issueUpdate with stateId lookup
//
// Auth: uses the per-integration encrypted access token pattern (mirrors
// linear-sync). Callers must pass `integration_id`.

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

// ── Token decryption (shared pattern with linear-sync) ─────────────────────
const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

async function getCryptoKeyOptional(): Promise<CryptoKey | null> {
  const keyB64 = Deno.env.get("ENCRYPTION_KEY");
  if (!keyB64) return null;
  const raw = b64ToBytes(keyB64);
  return await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
}

async function decryptToken(data?: string | null): Promise<string | null> {
  if (!data) return null;
  if (!data.includes(":")) return data;
  const key = await getCryptoKeyOptional();
  if (!key) throw new Error("ENCRYPTION_KEY not configured");
  const [ivB64, ctB64] = data.split(":");
  const iv = b64ToBytes(ivB64);
  const ct = b64ToBytes(ctB64);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
  return new TextDecoder().decode(plain);
}

// ── Linear GraphQL ────────────────────────────────────────────────────────
const LINEAR_GQL = "https://api.linear.app/graphql";

interface GqlResult<T = any> {
  ok: boolean;
  status: number;
  data?: T;
  errors?: any;
}

async function linearGql<T = any>(
  apiKey: string,
  query: string,
  variables?: Record<string, unknown>,
): Promise<GqlResult<T>> {
  const res = await fetch(LINEAR_GQL, {
    method: "POST",
    headers: {
      Authorization: apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body?.errors) {
    return { ok: false, status: res.status, data: body?.data, errors: body?.errors };
  }
  return { ok: true, status: res.status, data: body?.data };
}

// ── Operations ────────────────────────────────────────────────────────────

type OpResult = { success: boolean; id?: string | null; url?: string | null; raw: unknown };

async function createIssue(apiKey: string, payload: Record<string, unknown>): Promise<OpResult> {
  const teamId = payload.team_id as string | undefined;
  if (!teamId) throw new Error("team_id is required");
  const title = String(payload.title ?? payload.name ?? "New Issue");
  const description = payload.description ? String(payload.description) : undefined;
  const priority = payload.priority as number | undefined;

  const query = `
    mutation IssueCreate($input: IssueCreateInput!) {
      issueCreate(input: $input) {
        success
        issue { id identifier url }
      }
    }
  `;
  const input: Record<string, unknown> = { teamId, title };
  if (description) input.description = description;
  if (priority !== undefined) input.priority = priority;

  const res = await linearGql(apiKey, query, { input });
  if (!res.ok) throw new Error(`Linear issueCreate failed: ${JSON.stringify(res.errors)}`);
  const issue = (res.data as any)?.issueCreate?.issue;
  return {
    success: Boolean((res.data as any)?.issueCreate?.success),
    id: issue?.id ?? null,
    url: issue?.url ?? null,
    raw: res.data,
  };
}

async function postComment(apiKey: string, payload: Record<string, unknown>): Promise<OpResult> {
  const issueId = payload.issue_id as string | undefined;
  const body = String(payload.body ?? payload.content ?? "");
  if (!issueId) throw new Error("issue_id is required");
  if (!body.trim()) throw new Error("body is required");

  const query = `
    mutation CommentCreate($input: CommentCreateInput!) {
      commentCreate(input: $input) {
        success
        comment { id url }
      }
    }
  `;
  const res = await linearGql(apiKey, query, { input: { issueId, body } });
  if (!res.ok) throw new Error(`Linear commentCreate failed: ${JSON.stringify(res.errors)}`);
  const comment = (res.data as any)?.commentCreate?.comment;
  return {
    success: Boolean((res.data as any)?.commentCreate?.success),
    id: comment?.id ?? null,
    url: comment?.url ?? null,
    raw: res.data,
  };
}

async function updateIssueState(apiKey: string, payload: Record<string, unknown>): Promise<OpResult> {
  const issueId = payload.issue_id as string | undefined;
  const stateId = payload.state_id as string | undefined;
  const stateName = payload.state_name as string | undefined;
  if (!issueId) throw new Error("issue_id is required");
  if (!stateId && !stateName) throw new Error("state_id or state_name is required");

  // Resolve stateId from name if needed. Look up the team via the issue.
  let resolvedStateId = stateId;
  if (!resolvedStateId && stateName) {
    const lookupQ = `
      query IssueStates($id: String!) {
        issue(id: $id) {
          team { states { nodes { id name } } }
        }
      }
    `;
    const lookup = await linearGql(apiKey, lookupQ, { id: issueId });
    if (!lookup.ok) throw new Error(`Linear state lookup failed: ${JSON.stringify(lookup.errors)}`);
    const states = ((lookup.data as any)?.issue?.team?.states?.nodes ?? []) as Array<{ id: string; name: string }>;
    const match = states.find((s) => s.name.toLowerCase() === stateName.toLowerCase());
    if (!match) throw new Error(`No state matching "${stateName}"`);
    resolvedStateId = match.id;
  }

  const updateQ = `
    mutation IssueUpdate($id: String!, $input: IssueUpdateInput!) {
      issueUpdate(id: $id, input: $input) {
        success
        issue { id identifier url state { name } }
      }
    }
  `;
  const res = await linearGql(apiKey, updateQ, {
    id: issueId,
    input: { stateId: resolvedStateId },
  });
  if (!res.ok) throw new Error(`Linear issueUpdate failed: ${JSON.stringify(res.errors)}`);
  const issue = (res.data as any)?.issueUpdate?.issue;
  return {
    success: Boolean((res.data as any)?.issueUpdate?.success),
    id: issue?.id ?? null,
    url: issue?.url ?? null,
    raw: res.data,
  };
}

// ── Main handler ─────────────────────────────────────────────────────────
serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);

    const authClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: userResult, error: authErr } = await authClient.auth.getUser();
    if (authErr || !userResult?.user) return json({ error: "Unauthorized" }, 401);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const { integration_id, operation, payload } = (await req.json()) as {
      integration_id?: string;
      operation?: string;
      payload?: Record<string, unknown>;
    };

    if (!integration_id) return json({ error: "Missing integration_id" }, 400);
    if (!operation) return json({ error: "Missing operation" }, 400);

    // Fetch and decrypt the per-integration access token.
    const { data: secretRow } = await supabase
      .from("integration_secrets")
      .select("encrypted_access_token")
      .eq("integration_id", integration_id)
      .maybeSingle();

    let apiKey = await decryptToken(secretRow?.encrypted_access_token);
    if (!apiKey) {
      // Fallback to plain-text token on the integrations table (dev mode).
      const { data: integration } = await supabase
        .from("integrations")
        .select("access_token")
        .eq("id", integration_id)
        .maybeSingle();
      apiKey = (integration?.access_token as string | null) ?? null;
    }
    if (!apiKey) return json({ error: "No Linear access token — reconnect Linear" }, 401);

    let result: OpResult;
    if (operation === "create_issue") {
      result = await createIssue(apiKey, payload ?? {});
    } else if (operation === "post_comment") {
      result = await postComment(apiKey, payload ?? {});
    } else if (operation === "update_issue_state") {
      result = await updateIssueState(apiKey, payload ?? {});
    } else {
      return json({ error: `Unknown operation: ${operation}` }, 400);
    }

    return json({
      success: result.success,
      operation,
      linear_id: result.id,
      url: result.url,
      response: result.raw,
    });
  } catch (err: any) {
    console.error("linear-write error:", err);
    return json({ error: err.message ?? "Internal error" }, 500);
  }
});
