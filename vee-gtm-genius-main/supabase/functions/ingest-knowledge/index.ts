import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.52.0";

// Ingest a document, chunk it, embed it, and persist retrievable chunks.
// A governed knowledge_document_id may be supplied so indexed content is linked
// to its authority, validity, review, citation and policy-pack metadata.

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

const MAX_CHUNK_CHARS = 1200;
const MIN_CHUNK_CHARS = 80;

function chunkDocument(content: string): string[] {
  const sections = content.split(/\n(?=#{1,6}\s)/g).map((s) => s.trim()).filter(Boolean);
  const chunks: string[] = [];
  for (const section of sections) {
    if (section.length <= MAX_CHUNK_CHARS) {
      chunks.push(section);
      continue;
    }
    const paragraphs = section.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    let buf = "";
    for (const para of paragraphs) {
      if (buf.length + para.length + 2 > MAX_CHUNK_CHARS && buf.length > 0) {
        chunks.push(buf);
        buf = para;
      } else {
        buf = buf ? `${buf}\n\n${para}` : para;
      }
    }
    if (buf.length > 0) chunks.push(buf);
  }
  return chunks.filter((c) => c.length >= MIN_CHUNK_CHARS);
}

async function embedViaFunction(supabaseUrl: string, serviceKey: string, texts: string[]): Promise<number[][]> {
  const res = await fetch(`${supabaseUrl}/functions/v1/embed-text`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${serviceKey}`,
      apikey: serviceKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ texts }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`embed-text ${res.status}: ${body.slice(0, 300)}`);
  }
  const data = await res.json();
  return (data.embeddings as number[][]) ?? [];
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const supabase = createClient(supabaseUrl, serviceKey);
  let governedDocumentId: string | undefined;

  try {
    const body = (await req.json()) as {
      organization_id?: string;
      product_id?: string;
      service_area_id?: string;
      knowledge_document_id?: string;
      title?: string;
      source?: string;
      uri?: string;
      content?: string;
      created_by?: string;
      document_id?: string;
    };

    if (!body.organization_id) return json({ error: "organization_id is required" }, 400);
    if (!body.title) return json({ error: "title is required" }, 400);
    if (!body.content) return json({ error: "content is required" }, 400);
    governedDocumentId = body.knowledge_document_id;

    if (governedDocumentId) {
      await (supabase as any).from("knowledge_documents").update({
        indexing_status: "fetching",
        error_message: null,
      }).eq("id", governedDocumentId).eq("organization_id", body.organization_id);
    }

    const chunks = chunkDocument(body.content);
    if (chunks.length === 0) {
      return json({ document_id: body.document_id ?? null, chunks_inserted: 0, chunks_skipped: 0 });
    }

    const embeddings = await embedViaFunction(supabaseUrl, serviceKey, chunks);
    if (embeddings.length !== chunks.length) {
      throw new Error(`Embedding count mismatch: ${embeddings.length} vs ${chunks.length}`);
    }

    const docId = body.document_id ?? governedDocumentId ??
      (globalThis.crypto?.randomUUID?.() ?? `doc_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);

    if (body.document_id || governedDocumentId) {
      const deleteQuery = (supabase as any)
        .from("internal_knowledge_chunks")
        .delete()
        .eq("organization_id", body.organization_id);
      if (governedDocumentId) deleteQuery.eq("knowledge_document_id", governedDocumentId);
      else deleteQuery.eq("document_id", body.document_id);
      await deleteQuery;
    }

    const rows = chunks.map((content, idx) => ({
      organization_id: body.organization_id,
      product_id: body.product_id ?? null,
      service_area_id: body.service_area_id ?? null,
      knowledge_document_id: governedDocumentId ?? null,
      document_id: docId,
      title: body.title,
      source: body.source ?? null,
      uri: body.uri ?? null,
      chunk_index: idx,
      content,
      token_count: Math.ceil(content.length / 4),
      embedding: embeddings[idx],
      created_by: body.created_by ?? null,
    }));

    const { error } = await (supabase as any).from("internal_knowledge_chunks").insert(rows);
    if (error) throw new Error(error.message);

    if (governedDocumentId) {
      await (supabase as any).from("knowledge_documents").update({
        indexing_status: "indexed",
        indexed_at: new Date().toISOString(),
        chunk_count: rows.length,
        error_message: null,
      }).eq("id", governedDocumentId);
    }

    return json({
      document_id: docId,
      knowledge_document_id: governedDocumentId ?? null,
      chunks_inserted: rows.length,
      chunks_skipped: 0,
    });
  } catch (err: any) {
    console.error("ingest-knowledge error:", err);
    if (governedDocumentId) {
      await (supabase as any).from("knowledge_documents").update({
        indexing_status: "failed",
        error_message: String(err?.message ?? "Indexing failed").slice(0, 1000),
      }).eq("id", governedDocumentId);
    }
    return json({ error: err.message ?? "Internal error" }, 500);
  }
});