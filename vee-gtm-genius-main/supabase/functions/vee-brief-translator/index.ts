// ─────────────────────────────────────────────────────────────────────────────
// vee-brief-translator — translate natural-language briefs into a structured
// veeQueryConfig (for Data Source nodes) or fieldPatches (for Strategy Update).
//
// Called at design time from the Data Source / Strategy Update modals when the
// user presses ↵ in the brief textarea. Returns:
//   {
//     veeQueryConfig?: { object, recordSelector, lookback, maxResults },
//     fieldPatches?: Record<string, unknown>,
//     suggestionItems?: Array<{ targetPath, proposedValue, ... }>,
//     warnings?: string[]
//   }
//
// One-shot LLM call (no streaming), keyed by objectKey + mode. Fails open so
// the user can still hand-edit the typed query chips if the model returns
// garbage.
// ─────────────────────────────────────────────────────────────────────────────

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { VEE_OBJECTS, VeeObjectKey, canonicalObjectKey } from "../_shared/veeObjects.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

interface TranslateRequest {
  mode: "read" | "write";
  objectKey: VeeObjectKey;
  brief: string;
  /** For write mode only. */
  writeMode?: "suggest" | "draft_version" | "patch_active";
  /** Optional sample of the current record so the LLM can target diffs. */
  currentRecord?: unknown;
}

function buildReadPrompt(spec: typeof VEE_OBJECTS[VeeObjectKey], brief: string): string {
  const filterableFields = spec.read.filterableFields
    .map((f) => `- ${f.field} (${f.schemaType}): ${f.label}${f.examples ? `, e.g. ${f.examples.join(", ")}` : ""}`)
    .join("\n");
  return [
    `You are a query parser. Translate a natural-language brief into a structured`,
    `read query for the Vee "${spec.label}" object.`,
    ``,
    `Filterable fields:`,
    filterableFields || "(none — singleton or derived object; no field filters available)",
    ``,
    `Brief: "${brief}"`,
    ``,
    `Return JSON of shape:`,
    `{`,
    `  "object": "${spec.key}",`,
    `  "recordSelector": { "kind": "singleton" }   // OR { "kind": "by_field", "field": "...", "value": "..." }   OR { "kind": "by_id", "id": "..." },`,
    `  "lookback": "7d" | "30d" | "90d" | "all",`,
    `  "maxResults": number (1–500, default 50),`,
    `  "warnings": string[]`,
    `}`,
    ``,
    spec.read.cardinality === "singleton"
      ? `Always use { kind: "singleton" } as the recordSelector. There's exactly one of these per product.`
      : `Pick a recordSelector that matches the brief. If the brief doesn't constrain to a single record, omit recordSelector.`,
    ``,
    `Respond with raw JSON only. No commentary.`,
  ].join("\n");
}

function buildWritePrompt(
  spec: typeof VEE_OBJECTS[VeeObjectKey],
  brief: string,
  writeMode: "suggest" | "draft_version" | "patch_active",
  currentRecord?: unknown,
): string {
  const writableFields = spec.write.writableFields.map((f) => `- ${f}`).join("\n");
  const currentBlock = currentRecord
    ? `\nCurrent record (truncated):\n${JSON.stringify(currentRecord).slice(0, 2000)}\n`
    : "";

  if (writeMode === "suggest") {
    return [
      `You are a suggestion generator. Convert a natural-language brief into a`,
      `list of suggested changes to the Vee "${spec.label}" object.`,
      ``,
      `Writable field paths:\n${writableFields}`,
      currentBlock,
      `Brief: "${brief}"`,
      ``,
      `Return JSON:`,
      `{`,
      `  "suggestionItems": [`,
      `    {`,
      `      "targetPath": "field.path",`,
      `      "proposedValue": <the proposed new value, matching the field's schema>,`,
      `      "rationale": "1 sentence",`,
      `      "sources": [{ "type": "agent_analysis" }],`,
      `      "confidence": 0..1`,
      `    },`,
      `    ...`,
      `  ],`,
      `  "warnings": string[]`,
      `}`,
      ``,
      `Each suggestion must target one of the writable field paths above. Respond with raw JSON only.`,
    ].join("\n");
  }

  return [
    `You are a patch generator. Convert a natural-language brief into structured`,
    `field patches for the Vee "${spec.label}" object.`,
    ``,
    `Writable field paths:\n${writableFields}`,
    currentBlock,
    `Brief: "${brief}"`,
    ``,
    `Return JSON:`,
    `{`,
    `  "fieldPatches": { "field.path": <new value>, ... },`,
    `  "warnings": string[]`,
    `}`,
    ``,
    `Only set fields whose new value differs from the current record. Respond with raw JSON only.`,
  ].join("\n");
}

async function callGateway(prompt: string): Promise<unknown> {
  const apiKey = Deno.env.get("LOVABLE_API_KEY") ?? Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) throw new Error("No LOVABLE_API_KEY / OPENAI_API_KEY configured");

  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-5-mini",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) {
    throw new Error(`Gateway returned ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content ?? "{}";
  return JSON.parse(text);
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  let body: TranslateRequest;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const canonical = canonicalObjectKey(body.objectKey);
  if (!canonical) {
    return json({ error: `Invalid objectKey: ${body.objectKey}` }, 400);
  }
  const spec = VEE_OBJECTS[canonical];

  if (!body.brief || body.brief.trim().length < 5) {
    return json({ error: "Brief must be at least 5 chars" }, 400);
  }

  try {
    const prompt = body.mode === "read"
      ? buildReadPrompt(spec, body.brief)
      : buildWritePrompt(spec, body.brief, body.writeMode ?? "suggest", body.currentRecord);

    const parsed = await callGateway(prompt);
    return json(parsed);
  } catch (e) {
    return json({
      error: `Translator unavailable: ${e instanceof Error ? e.message : String(e)}`,
      warnings: ["Hand-edit the chips below — the brief could not be translated automatically."],
    }, 200);
  }
});
