import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ── Jira write edge function ───────────────────────────────────────────────
// Minimal write surface for the chat-initiated `propose_update` tool.
// Supported operations:
//   - create_issue          → POST /rest/api/3/issue
//   - add_comment           → POST /rest/api/3/issue/{key}/comment
//   - update_issue_status   → POST /rest/api/3/issue/{key}/transitions
//                             (resolves transition name → id at runtime)
//
// Auth: OAuth with refresh-on-401, mirroring the pattern used by jira-sync
// (per-integration encrypted access + refresh tokens, site_id in
// integrations.connection_data).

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

// ── Token encryption (shared with jira-sync) ───────────────────────────────
const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const bytesToB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));

async function getCryptoKey(): Promise<CryptoKey | null> {
  const keyB64 = Deno.env.get("ENCRYPTION_KEY");
  if (!keyB64) return null;
  const raw = b64ToBytes(keyB64);
  return await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

async function decryptToken(cipher: string): Promise<string> {
  const key = await getCryptoKey();
  if (!key || !cipher?.includes(":")) return cipher;
  const [ivB64, ctB64] = cipher.split(":");
  const iv = b64ToBytes(ivB64);
  const ct = b64ToBytes(ctB64);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
  return new TextDecoder().decode(plain);
}

async function encryptToken(plain: string): Promise<string> {
  const key = await getCryptoKey();
  if (!key) return plain;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(plain)),
  );
  return `${bytesToB64(iv)}:${bytesToB64(ct)}`;
}

// ── Get (and refresh if needed) a valid access token ──────────────────────
async function getValidAccessToken(
  supabase: any,
  integrationId: string,
): Promise<{ accessToken: string; cloudId: string }> {
  const { data: integration, error: intErr } = await supabase
    .from("integrations")
    .select("connection_data")
    .eq("id", integrationId)
    .single();
  if (intErr || !integration) throw new Error("Integration not found: " + integrationId);
  const cloudId: string | undefined = integration.connection_data?.site_id;
  if (!cloudId) throw new Error("No site_id stored on integration");

  const { data: secrets } = await supabase
    .from("integration_secrets")
    .select("encrypted_access_token, encrypted_refresh_token")
    .eq("integration_id", integrationId)
    .single();
  if (!secrets?.encrypted_access_token) throw new Error("No Jira tokens for integration");

  const accessToken = await decryptToken(secrets.encrypted_access_token);
  const probe = await fetch(`https://api.atlassian.com/ex/jira/${cloudId}/rest/api/3/myself`, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
  });
  if (probe.status !== 401) return { accessToken, cloudId };

  // Refresh on 401.
  const refreshToken = await decryptToken(secrets.encrypted_refresh_token);
  const { data: appSecrets } = await supabase
    .from("app_secrets")
    .select("name, secret")
    .in("name", ["JIRA_CLIENT_ID", "JIRA_CLIENT_SECRET"]);
  const clientId = (appSecrets as any[])?.find((s: any) => s.name === "JIRA_CLIENT_ID")?.secret;
  const clientSecret = (appSecrets as any[])?.find((s: any) => s.name === "JIRA_CLIENT_SECRET")?.secret;
  if (!clientId || !clientSecret) throw new Error("Jira OAuth client secrets missing");

  const tokenRes = await fetch("https://auth.atlassian.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "refresh_token",
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
    }),
  });
  if (!tokenRes.ok) throw new Error("Jira token refresh failed: " + (await tokenRes.text()));
  const newTokens = await tokenRes.json();
  await supabase
    .from("integration_secrets")
    .update({
      encrypted_access_token: await encryptToken(newTokens.access_token),
      encrypted_refresh_token: await encryptToken(newTokens.refresh_token),
    })
    .eq("integration_id", integrationId);
  return { accessToken: newTokens.access_token as string, cloudId };
}

// ── Jira REST helpers ─────────────────────────────────────────────────────
async function jiraReq(
  cloudId: string,
  token: string,
  method: string,
  path: string,
  body?: Record<string, unknown>,
): Promise<{ ok: boolean; status: number; data: any }> {
  const res = await fetch(`https://api.atlassian.com/ex/jira/${cloudId}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

function toAdf(text: string): Record<string, unknown> {
  // Minimal Atlassian Document Format v1 wrapper for a single-paragraph body.
  return {
    type: "doc",
    version: 1,
    content: [
      { type: "paragraph", content: [{ type: "text", text }] },
    ],
  };
}

// ── Operations ────────────────────────────────────────────────────────────
async function createIssue(
  cloudId: string,
  token: string,
  payload: Record<string, unknown>,
): Promise<{ id: string | null; key: string | null; url: string | null; raw: unknown }> {
  const projectKey = payload.project_key as string | undefined;
  const summary = String(payload.summary ?? payload.title ?? "");
  if (!projectKey) throw new Error("project_key is required");
  if (!summary.trim()) throw new Error("summary is required");

  const issueType = String(payload.issue_type ?? payload.type ?? "Task");
  const description = payload.description
    ? toAdf(String(payload.description))
    : undefined;
  const priority = payload.priority ? { name: String(payload.priority) } : undefined;

  const body: Record<string, unknown> = {
    fields: {
      project: { key: projectKey },
      summary,
      issuetype: { name: issueType },
      ...(description ? { description } : {}),
      ...(priority ? { priority } : {}),
    },
  };

  const res = await jiraReq(cloudId, token, "POST", "/rest/api/3/issue", body);
  if (!res.ok) throw new Error(`Jira create_issue failed: ${res.status} ${JSON.stringify(res.data)}`);
  const issueKey = res.data?.key ?? null;
  return {
    id: res.data?.id ?? null,
    key: issueKey,
    url: issueKey
      ? `https://${(res.data?.self ?? "").match(/\/\/([^\/]+)/)?.[1] ?? ""}/browse/${issueKey}`
      : null,
    raw: res.data,
  };
}

async function addComment(
  cloudId: string,
  token: string,
  payload: Record<string, unknown>,
): Promise<{ id: string | null; url: string | null; raw: unknown }> {
  const issueKey = String(payload.issue_key ?? payload.issue_id ?? "");
  const body = String(payload.body ?? payload.content ?? "");
  if (!issueKey) throw new Error("issue_key is required");
  if (!body.trim()) throw new Error("body is required");
  const res = await jiraReq(
    cloudId,
    token,
    "POST",
    `/rest/api/3/issue/${encodeURIComponent(issueKey)}/comment`,
    { body: toAdf(body) },
  );
  if (!res.ok) throw new Error(`Jira add_comment failed: ${res.status} ${JSON.stringify(res.data)}`);
  return { id: res.data?.id ?? null, url: null, raw: res.data };
}

async function updateIssueStatus(
  cloudId: string,
  token: string,
  payload: Record<string, unknown>,
): Promise<{ id: string | null; url: string | null; raw: unknown }> {
  const issueKey = String(payload.issue_key ?? payload.issue_id ?? "");
  const transitionName = payload.transition_name as string | undefined;
  const explicitId = payload.transition_id as string | undefined;
  if (!issueKey) throw new Error("issue_key is required");
  if (!transitionName && !explicitId) {
    throw new Error("transition_name or transition_id is required");
  }

  let transitionId = explicitId;
  if (!transitionId && transitionName) {
    const list = await jiraReq(
      cloudId,
      token,
      "GET",
      `/rest/api/3/issue/${encodeURIComponent(issueKey)}/transitions`,
    );
    if (!list.ok) throw new Error(`Jira transitions lookup failed: ${list.status}`);
    const match = (list.data?.transitions as any[] | undefined)?.find(
      (t) =>
        String(t.name).toLowerCase() === transitionName.toLowerCase() ||
        String(t.to?.name ?? "").toLowerCase() === transitionName.toLowerCase(),
    );
    if (!match) throw new Error(`No transition matching "${transitionName}"`);
    transitionId = match.id as string;
  }

  const res = await jiraReq(
    cloudId,
    token,
    "POST",
    `/rest/api/3/issue/${encodeURIComponent(issueKey)}/transitions`,
    { transition: { id: transitionId } },
  );
  if (!res.ok && res.status !== 204) {
    throw new Error(`Jira update_issue_status failed: ${res.status} ${JSON.stringify(res.data)}`);
  }
  return { id: issueKey, url: null, raw: res.data };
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

    const { accessToken, cloudId } = await getValidAccessToken(supabase, integration_id);

    let result: { id: string | null; key?: string | null; url: string | null; raw: unknown };
    if (operation === "create_issue") {
      result = await createIssue(cloudId, accessToken, payload ?? {});
    } else if (operation === "add_comment") {
      result = await addComment(cloudId, accessToken, payload ?? {});
    } else if (operation === "update_issue_status") {
      result = await updateIssueStatus(cloudId, accessToken, payload ?? {});
    } else {
      return json({ error: `Unknown operation: ${operation}` }, 400);
    }

    return json({
      success: true,
      operation,
      jira_id: result.id,
      jira_key: (result as any).key ?? null,
      url: result.url,
      response: result.raw,
    });
  } catch (err: any) {
    console.error("jira-write error:", err);
    return json({ error: err.message ?? "Internal error" }, 500);
  }
});
