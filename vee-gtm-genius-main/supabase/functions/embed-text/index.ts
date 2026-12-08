import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

// ── embed-text ────────────────────────────────────────────────────────────
// Produces 1536-dimension embeddings for ingest-knowledge, query-knowledge and
// the semantic cache. Primary provider is the Lovable AI Gateway
// (google/gemini-embedding-001, dimensions=1536). OpenAI text-embedding-3-small
// is used only as a fallback when an OPENAI_API_KEY is configured and the
// gateway call fails, so a lapsed OpenAI balance can no longer break indexing.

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

const DIMENSIONS = 1536;
const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/embeddings";
const GATEWAY_MODEL = "google/gemini-embedding-001";
const OPENAI_URL = "https://api.openai.com/v1/embeddings";
const OPENAI_MODEL = "text-embedding-3-small";

async function embedBatch(
  url: string,
  apiKey: string,
  model: string,
  texts: string[],
  label: string,
): Promise<number[][]> {
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 50) {
    const chunk = texts.slice(i, i + 50);
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, input: chunk, dimensions: DIMENSIONS }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`${label} embeddings ${res.status}: ${body.slice(0, 300)}`);
    }
    const data = await res.json();
    for (const item of data.data as Array<{ embedding: number[] }>) {
      if (item.embedding?.length !== DIMENSIONS) {
        throw new Error(`${label} returned ${item.embedding?.length ?? 0} dimensions, expected ${DIMENSIONS}`);
      }
      out.push(item.embedding);
    }
  }
  return out;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const gatewayKey = Deno.env.get("LOVABLE_API_KEY");
    const openaiKey = Deno.env.get("OPENAI_API_KEY");
    if (!gatewayKey && !openaiKey) return json({ error: "No embedding provider is configured" }, 500);

    const body = (await req.json()) as { text?: string; texts?: string[] };
    const inputs = (body.texts ?? (body.text ? [body.text] : []))
      .map((t) => (typeof t === "string" ? t.trim() : ""))
      .filter((t) => t.length > 0);

    if (inputs.length === 0) {
      return json({ error: "Provide `text` or a non-empty `texts` array." }, 400);
    }

    let embeddings: number[][] | null = null;
    let model = GATEWAY_MODEL;
    let gatewayError: unknown = null;

    if (gatewayKey) {
      try {
        embeddings = await embedBatch(GATEWAY_URL, gatewayKey, GATEWAY_MODEL, inputs, "Lovable AI Gateway");
      } catch (err) {
        gatewayError = err;
        console.error("embed-text gateway failed:", err);
      }
    }

    if (!embeddings && openaiKey) {
      embeddings = await embedBatch(OPENAI_URL, openaiKey, OPENAI_MODEL, inputs, "OpenAI");
      model = OPENAI_MODEL;
    }

    if (!embeddings) {
      throw gatewayError instanceof Error ? gatewayError : new Error("Embedding generation failed");
    }

    return json({ model, dimensions: embeddings[0]?.length ?? 0, embeddings });
  } catch (err: any) {
    console.error("embed-text error:", err);
    return json({ error: err.message ?? "Internal error" }, 500);
  }
});
