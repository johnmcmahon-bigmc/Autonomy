import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.52.0";

// ── query-knowledge ───────────────────────────────────────────────────────
// Embeds a natural-language question and runs cosine-similarity retrieval
// against internal_knowledge_chunks (scoped to organization). Returns the
// top-k chunks ordered by similarity.
//
// Request body:
//   {
//     organization_id: string,     // required
//     query: string,               // required
//     top_k?: number,              // default 5, capped at 20
//     product_id?: string          // optional scoping
//   }
// Response:
//   { rows: [{ id, document_id, title, source, uri, content, similarity }] }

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

async function embedQuery(
  supabaseUrl: string,
  serviceKey: string,
  text: string,
): Promise<number[]> {
  const res = await fetch(`${supabaseUrl}/functions/v1/embed-text`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${serviceKey}`,
      apikey: serviceKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`embed-text ${res.status}: ${body.slice(0, 200)}`);
  }
  const data = await res.json();
  const embedding = (data.embeddings as number[][])?.[0];
  if (!embedding) throw new Error("embed-text returned no embedding");
  return embedding;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(supabaseUrl, serviceKey);

    const body = (await req.json()) as {
      organization_id?: string;
      query?: string;
      top_k?: number;
      product_id?: string;
    };

    if (!body.organization_id) return json({ error: "organization_id is required" }, 400);
    if (!body.query || !body.query.trim()) return json({ error: "query is required" }, 400);

    const topK = Math.min(Math.max(body.top_k ?? 5, 1), 20);

    const queryEmbedding = await embedQuery(supabaseUrl, serviceKey, body.query);

    const { data, error } = await (supabase as any).rpc("match_internal_knowledge", {
      p_organization_id: body.organization_id,
      p_query_embedding: queryEmbedding,
      p_match_count: topK,
      p_product_id: body.product_id ?? null,
    });
    if (error) throw new Error(error.message);

    return json({ rows: (data as any[]) ?? [] });
  } catch (err: any) {
    console.error("query-knowledge error:", err);
    return json({ error: err.message ?? "Internal error" }, 500);
  }
});
