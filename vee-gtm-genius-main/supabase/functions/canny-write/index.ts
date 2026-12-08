import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ── Canny write edge function ──────────────────────────────────────────────
// Minimal write surface for the chat-initiated `propose_update` tool.
// Supported operations:
//   - create_post     → POST /v1/posts/create
//   - update_post     → POST /v1/posts/update (title / details / status)
//   - add_comment     → POST /v1/comments/create
//
// Auth: API key stored in integration_secrets.encrypted_access_token,
// mirroring canny-sync. Every Canny request is a JSON POST with the apiKey
// in the body.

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

// ── Token decryption (shared with canny-sync) ─────────────────────────────
const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

async function getCryptoKeyOptional(): Promise<CryptoKey | null> {
  const keyB64 = Deno.env.get("ENCRYPTION_KEY");
  if (!keyB64) return null;
  const raw = b64ToBytes(keyB64);
  return await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
}

async function decryptToken(stored: string): Promise<string> {
  const key = await getCryptoKeyOptional();
  if (!key || !stored?.includes(":")) return stored;
  const [ivB64, ctB64] = stored.split(":");
  const iv = b64ToBytes(ivB64);
  const ct = b64ToBytes(ctB64);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
  return new TextDecoder().decode(plain);
}

// ── Canny POST helper ─────────────────────────────────────────────────────
async function cannyPost(
  endpoint: string,
  apiKey: string,
  body: Record<string, unknown> = {},
): Promise<{ ok: boolean; status: number; data: any }> {
  const res = await fetch(`https://canny.io/api/v1/${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ apiKey, ...body }),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

// ── Operations ────────────────────────────────────────────────────────────
type OpResult = { id: string | null; url: string | null; raw: unknown };

async function createPost(apiKey: string, payload: Record<string, unknown>): Promise<OpResult> {
  const boardId = payload.board_id as string | undefined;
  const title = String(payload.title ?? "");
  const details = String(payload.details ?? payload.content ?? "");
  const authorId = payload.author_id as string | undefined;
  if (!boardId) throw new Error("board_id is required");
  if (!title.trim()) throw new Error("title is required");

  const body: Record<string, unknown> = {
    boardID: boardId,
    title,
    details,
  };
  if (authorId) body.authorID = authorId;

  const res = await cannyPost("posts/create", apiKey, body);
  if (!res.ok) throw new Error(`Canny create_post failed: ${res.status} ${JSON.stringify(res.data)}`);
  const post = res.data?.post ?? res.data;
  return {
    id: (post?.id as string | undefined) ?? null,
    url: (post?.url as string | undefined) ?? null,
    raw: res.data,
  };
}

async function updatePost(apiKey: string, payload: Record<string, unknown>): Promise<OpResult> {
  const postId = payload.post_id as string | undefined;
  if (!postId) throw new Error("post_id is required");
  const body: Record<string, unknown> = { postID: postId };
  if (payload.title !== undefined) body.title = String(payload.title);
  if (payload.details !== undefined) body.details = String(payload.details);
  if (payload.status !== undefined) body.status = String(payload.status);
  if (Object.keys(body).length === 1) {
    throw new Error("Provide at least one of title, details, or status to update");
  }
  const res = await cannyPost("posts/update", apiKey, body);
  if (!res.ok) throw new Error(`Canny update_post failed: ${res.status} ${JSON.stringify(res.data)}`);
  return {
    id: postId,
    url: (res.data?.post?.url as string | undefined) ?? null,
    raw: res.data,
  };
}

async function addComment(apiKey: string, payload: Record<string, unknown>): Promise<OpResult> {
  const postId = payload.post_id as string | undefined;
  const value = String(payload.value ?? payload.body ?? payload.content ?? "");
  const authorId = payload.author_id as string | undefined;
  if (!postId) throw new Error("post_id is required");
  if (!value.trim()) throw new Error("value is required");
  const body: Record<string, unknown> = { postID: postId, value };
  if (authorId) body.authorID = authorId;
  const res = await cannyPost("comments/create", apiKey, body);
  if (!res.ok) {
    throw new Error(`Canny add_comment failed: ${res.status} ${JSON.stringify(res.data)}`);
  }
  const comment = res.data?.comment ?? res.data;
  return {
    id: (comment?.id as string | undefined) ?? null,
    url: null,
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

    const { data: secret } = await supabase
      .from("integration_secrets")
      .select("encrypted_access_token")
      .eq("integration_id", integration_id)
      .maybeSingle();
    if (!secret?.encrypted_access_token) {
      return json({ error: "No Canny API key — reconnect Canny" }, 401);
    }
    const apiKey = await decryptToken(secret.encrypted_access_token);

    let result: OpResult;
    if (operation === "create_post") {
      result = await createPost(apiKey, payload ?? {});
    } else if (operation === "update_post") {
      result = await updatePost(apiKey, payload ?? {});
    } else if (operation === "add_comment") {
      result = await addComment(apiKey, payload ?? {});
    } else {
      return json({ error: `Unknown operation: ${operation}` }, 400);
    }

    return json({
      success: true,
      operation,
      canny_id: result.id,
      url: result.url,
      response: result.raw,
    });
  } catch (err: any) {
    console.error("canny-write error:", err);
    return json({ error: err.message ?? "Internal error" }, 500);
  }
});
