import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

// AI-assisted classification for the Add Source flow (PRD Step 3 / FR4).
// Given extracted source text (plus the org's service areas and procedures),
// suggest the governance metadata — document type, authority, publisher,
// dates, jurisdiction, applicability and key obligations — each with a
// confidence indicator. Every suggestion is editable in the UI; this only
// pre-fills. Degrades gracefully to "unavailable" so the form still works.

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

const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");

const DOCUMENT_TYPES = [
  "primary_legislation", "secondary_legislation", "statutory_guidance",
  "local_policy", "procedure", "service_standard", "operational_guidance",
  "faq", "research",
];
const BINDING_KEYS = [
  "legally_binding", "statutorily_required", "org_mandatory", "contractual",
  "approved_guidance", "recommended", "informative", "unverified",
];

interface AreaRef { id: string; name: string; domain?: string }
interface ProcRef { key: string; name: string }

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const empty = { available: false, suggestions: {}, confidence: {} };

  try {
    const body = (await req.json()) as {
      title?: string;
      filename?: string;
      content?: string;
      serviceAreas?: AreaRef[];
      procedures?: ProcRef[];
    };

    if (!body.content || !body.content.trim()) return json({ ...empty, error: "content is required" }, 400);
    if (!lovableApiKey) {
      console.warn("[classify-knowledge-source] LOVABLE_API_KEY not configured");
      return json(empty);
    }

    const excerpt = body.content.slice(0, 12000);
    const areas = (body.serviceAreas ?? []).map((a) => `- id:${a.id} name:"${a.name}"${a.domain ? ` domain:${a.domain}` : ""}`).join("\n") || "(none provided)";
    const procs = (body.procedures ?? []).map((p) => `- key:${p.key} name:"${p.name}"`).join("\n") || "(none provided)";

    const systemPrompt =
      "You classify a UK public-sector knowledge source for a governed knowledge base. " +
      "Read the source text and return ONLY a JSON object. Do not invent facts that are not supported by the text; " +
      "when a field cannot be determined, use null and mark its confidence 'low'.\n\n" +
      `document_type MUST be one of: ${DOCUMENT_TYPES.join(", ")}.\n` +
      `binding_key MUST be one of: ${BINDING_KEYS.join(", ")}.\n` +
      "Dates MUST be ISO (YYYY-MM-DD) or null.\n" +
      "likely_service_area_ids MUST be a subset of the provided service-area ids; likely_procedure_keys a subset of the provided procedure keys.\n\n" +
      "Return this exact shape:\n" +
      "{\n" +
      '  "suggestions": {\n' +
      '    "title": string|null, "document_type": string, "publisher": string|null,\n' +
      '    "issuing_authority_type": string|null, "jurisdiction": string|null,\n' +
      '    "effective_from": string|null, "effective_to": string|null, "version_label": string|null,\n' +
      '    "binding_key": string, "likely_service_area_ids": string[], "likely_procedure_keys": string[],\n' +
      '    "key_obligations": string[], "key_definitions": string[], "evidence_requirements": string[], "deadlines": string[],\n' +
      '    "reason": string\n' +
      "  },\n" +
      '  "confidence": { "document_type": "high"|"review"|"low", "binding_key": "high"|"review"|"low", "publisher": "high"|"review"|"low", "effective_from": "high"|"review"|"low", "applicability": "high"|"review"|"low" }\n' +
      "}";

    const userMessage =
      `Provided service areas:\n${areas}\n\nProvided procedures:\n${procs}\n\n` +
      `Filename: ${body.filename ?? "(pasted text)"}\nSupplied title: ${body.title ?? "(none)"}\n\n` +
      `Source text (may be truncated):\n"""${excerpt}"""`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${lovableApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage },
        ],
        temperature: 0.1,
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) {
      console.error("[classify-knowledge-source] gateway", response.status, await response.text().catch(() => ""));
      return json(empty);
    }

    const completion = await response.json();
    const raw = completion.choices?.[0]?.message?.content ?? "";
    let parsed: { suggestions?: Record<string, unknown>; confidence?: Record<string, string> };
    try {
      parsed = JSON.parse(raw);
    } catch {
      console.error("[classify-knowledge-source] non-JSON completion");
      return json(empty);
    }

    const s = parsed.suggestions ?? {};
    // Validate the LLM didn't hallucinate an out-of-set enum or a non-existent id.
    if (typeof s.document_type === "string" && !DOCUMENT_TYPES.includes(s.document_type)) s.document_type = null;
    if (typeof s.binding_key === "string" && !BINDING_KEYS.includes(s.binding_key)) s.binding_key = null;
    const areaIds = new Set((body.serviceAreas ?? []).map((a) => a.id));
    const procKeys = new Set((body.procedures ?? []).map((p) => p.key));
    if (Array.isArray(s.likely_service_area_ids)) s.likely_service_area_ids = s.likely_service_area_ids.filter((x) => typeof x === "string" && areaIds.has(x));
    if (Array.isArray(s.likely_procedure_keys)) s.likely_procedure_keys = s.likely_procedure_keys.filter((x) => typeof x === "string" && procKeys.has(x));

    return json({ available: true, suggestions: s, confidence: parsed.confidence ?? {} });
  } catch (err) {
    console.error("classify-knowledge-source error:", err);
    return json(empty);
  }
});
