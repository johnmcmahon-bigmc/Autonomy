import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.52.0";

// Policy-change impact analysis (Add Source PRD Phase 4 / FR10). Given a
// governed source, work out which of a service area's procedures it affects and
// how the resident experience would change (a new question, a changed deadline,
// a new evidence requirement, a human-review gate…), with before/after text.
// Results are persisted as reviewable knowledge_change_impacts — nothing here
// changes a live decision model; that's a separate, approved recompile.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

const IMPACT_TYPES = [
  "new_question", "removed_question", "changed_deadline", "changed_decision",
  "new_evidence", "new_exception", "human_review", "communication", "other",
];
const SEVERITIES = ["low", "medium", "high", "critical"];
const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const supabase = createClient(supabaseUrl, serviceKey);

  try {
    const { organization_id, service_area_id, knowledge_document_id, created_by } = (await req.json()) as {
      organization_id?: string; service_area_id?: string; knowledge_document_id?: string; created_by?: string;
    };
    if (!organization_id || !service_area_id || !knowledge_document_id) {
      return json({ error: "organization_id, service_area_id and knowledge_document_id are required" }, 400);
    }
    if (!lovableApiKey) return json({ available: false, impacts: [] });

    const { data: doc } = await supabase.from("knowledge_documents")
      .select("id,title,document_type,binding_status,authority_level").eq("id", knowledge_document_id).maybeSingle();
    if (!doc) return json({ error: "Source not found" }, 404);

    const { data: chunks } = await supabase.from("internal_knowledge_chunks")
      .select("content").eq("knowledge_document_id", knowledge_document_id).limit(20);
    const sourceText = (chunks ?? []).map((c: { content: string }) => c.content).join("\n").slice(0, 12000);
    if (!sourceText.trim()) return json({ available: true, impacts: [], note: "Source not indexed yet." });

    const { data: procs, error: procErr } = await supabase.from("service_area_procedures")
      .select("id,procedure_key,intent,star_definition_id").eq("service_area_id", service_area_id);
    if (procErr) { console.error("proc load", procErr); return json({ error: procErr.message }, 500); }
    const starIds = Array.from(new Set((procs ?? []).map((p: any) => p.star_definition_id).filter(Boolean)));
    const starNames = new Map<string, string>();
    if (starIds.length) {
      const { data: stars } = await supabase.from("star_definitions").select("id,name").in("id", starIds);
      (stars ?? []).forEach((s: any) => starNames.set(s.id, s.name));
    }
    const procList = (procs ?? []).map((p: any) => ({
      id: p.id as string,
      key: p.procedure_key as string,
      name: starNames.get(p.star_definition_id) ?? p.procedure_key,
      intent: (p.intent as string) ?? "",
    }));
    if (procList.length === 0) return json({ available: true, impacts: [], note: "No procedures to assess yet." });

    const { data: model } = await supabase.from("service_decision_models")
      .select("model").eq("service_area_id", service_area_id).eq("status", "published")
      .order("version", { ascending: false }).limit(1).maybeSingle();
    const currentModel = model ? JSON.stringify((model as { model: unknown }).model).slice(0, 4000) : "(no published model yet)";

    const procLines = procList.map((p) => `- key:${p.key} name:"${p.name}" intent:"${p.intent}"`).join("\n");
    const systemPrompt =
      "You assess how a UK public-service policy source changes the resident experience of specific procedures. " +
      "Only claim an impact that is genuinely supported by the source text. Return ONLY a JSON object " +
      '{ "impacts": Impact[] } where Impact = { "procedure_key": string, "impact_type": string, "severity": string, ' +
      '"summary": string, "before": string, "after": string, "source_ref": string }.\n' +
      `procedure_key MUST be one of the provided keys. impact_type MUST be one of: ${IMPACT_TYPES.join(", ")}. ` +
      `severity MUST be one of: ${SEVERITIES.join(", ")}. ` +
      '"before" is the current resident-facing behaviour (a question, deadline, decision or message); "after" is the ' +
      "proposed behaviour implied by this source. If nothing changes, return an empty impacts array.";
    const userMessage =
      `SOURCE: ${doc.title} (${doc.document_type}, ${doc.binding_status}, authority ${doc.authority_level})\n\n` +
      `Source text:\n"""${sourceText}"""\n\nProcedures in this service area:\n${procLines}\n\n` +
      `Current published decision model (for context):\n${currentModel}`;

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${lovableApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userMessage }],
      }),
    });
    if (!res.ok) return json({ available: false, impacts: [] });
    const completion = await res.json();
    let parsed: { impacts?: any[] };
    try { parsed = JSON.parse(completion.choices?.[0]?.message?.content ?? "{}"); }
    catch { return json({ available: false, impacts: [] }); }

    const byKey = new Map(procList.map((p) => [p.key, p]));
    const rows = (parsed.impacts ?? [])
      .filter((i) => i && byKey.has(i.procedure_key) && typeof i.summary === "string" && i.summary.trim())
      .map((i) => {
        const proc = byKey.get(i.procedure_key)!;
        return {
          organization_id, service_area_id, knowledge_document_id,
          service_area_procedure_id: proc.id, procedure_key: proc.key, procedure_name: proc.name,
          impact_type: IMPACT_TYPES.includes(i.impact_type) ? i.impact_type : "other",
          severity: SEVERITIES.includes(i.severity) ? i.severity : "medium",
          summary: String(i.summary).slice(0, 1000),
          before_text: i.before ? String(i.before).slice(0, 1000) : null,
          after_text: i.after ? String(i.after).slice(0, 1000) : null,
          source_ref: i.source_ref ? String(i.source_ref).slice(0, 300) : null,
          review_status: "pending", created_by: created_by ?? null,
        };
      });

    // Replace any prior pending impacts for this source (a re-analysis supersedes them).
    await supabase.from("knowledge_change_impacts").delete()
      .eq("knowledge_document_id", knowledge_document_id).eq("review_status", "pending");
    if (rows.length) {
      const { error } = await supabase.from("knowledge_change_impacts").insert(rows);
      if (error) return json({ error: error.message }, 500);
    }

    return json({ available: true, impacts: rows, count: rows.length });
  } catch (err) {
    console.error("analyze-source-impact error:", err);
    return json({ error: (err as Error)?.message ?? "Analysis failed" }, 500);
  }
});
