import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.52.0";

// Sandbox simulation (Add Source PRD Phase 5, §7.2). Compare a sandbox policy
// edit against its original and show how the resident experience would change —
// a before/after scripted exchange plus the concrete differences. Writes only
// to policy_sandboxes.last_simulation; never touches production sources, packs
// or decision models.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const supabase = createClient(supabaseUrl, serviceKey);

  try {
    const { sandbox_id } = (await req.json()) as { sandbox_id?: string };
    if (!sandbox_id) return json({ error: "sandbox_id is required" }, 400);
    if (!lovableApiKey) return json({ available: false });

    const { data: sb } = await supabase.from("policy_sandboxes")
      .select("id,service_area_id,base_title,original_text,sandbox_text").eq("id", sandbox_id).maybeSingle();
    if (!sb) return json({ error: "Sandbox not found" }, 404);
    const sandbox = sb as { id: string; service_area_id: string | null; base_title: string | null; original_text: string; sandbox_text: string };

    if (sandbox.original_text.trim() === sandbox.sandbox_text.trim()) {
      const noChange = { available: true, diff_summary: "No changes yet — edit the sandbox policy to simulate.", changes: [], resident_before: [], resident_after: [] };
      await supabase.from("policy_sandboxes").update({ last_simulation: noChange }).eq("id", sandbox_id);
      return json(noChange);
    }

    let procLines = "(none)";
    if (sandbox.service_area_id) {
      const { data: procs } = await supabase.from("service_area_procedures")
        .select("procedure_key,intent,star_definitions(name)").eq("service_area_id", sandbox.service_area_id);
      procLines = (procs ?? []).map((p: any) => `- ${(p.star_definitions?.name as string) ?? p.procedure_key}: ${p.intent ?? ""}`).join("\n") || "(none)";
    }

    const systemPrompt =
      "You demonstrate how a change to a UK public-service policy changes the RESIDENT experience of an AI assistant. " +
      "You are given the ORIGINAL policy text and a PROPOSED (sandbox) version, plus the procedures in this service area. " +
      "Return ONLY JSON: { \"diff_summary\": string, \"changes\": [{ \"type\": string, \"before\": string, \"after\": string, \"reason\": string }], " +
      "\"resident_before\": [{ \"role\": \"assistant\"|\"resident\", \"text\": string }], " +
      "\"resident_after\": [{ \"role\": \"assistant\"|\"resident\", \"text\": string }] }. " +
      "resident_before and resident_after are the SAME short scenario (3-5 turns) played once under the original policy and once under the " +
      "proposed policy, so the difference — a changed question, ordering, classification, timeframe or explanation — is visible side by side. " +
      "Ground every change in the actual text difference; do not invent unrelated changes. Plain English, reading age ~9.";
    const userMessage =
      `Procedures:\n${procLines}\n\nORIGINAL policy (${sandbox.base_title ?? "source"}):\n"""${sandbox.original_text.slice(0, 8000)}"""\n\n` +
      `PROPOSED (sandbox) policy:\n"""${sandbox.sandbox_text.slice(0, 8000)}"""`;

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${lovableApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userMessage }],
      }),
    });
    if (!res.ok) return json({ available: false });
    const completion = await res.json();
    let parsed: Record<string, unknown>;
    try { parsed = JSON.parse(completion.choices?.[0]?.message?.content ?? "{}"); }
    catch { return json({ available: false }); }

    const result = {
      available: true,
      diff_summary: typeof parsed.diff_summary === "string" ? parsed.diff_summary : "",
      changes: Array.isArray(parsed.changes) ? parsed.changes.slice(0, 8) : [],
      resident_before: Array.isArray(parsed.resident_before) ? parsed.resident_before.slice(0, 8) : [],
      resident_after: Array.isArray(parsed.resident_after) ? parsed.resident_after.slice(0, 8) : [],
      simulated_at: new Date().toISOString(),
    };
    await supabase.from("policy_sandboxes").update({ last_simulation: result }).eq("id", sandbox_id);
    return json(result);
  } catch (err) {
    console.error("simulate-policy-change error:", err);
    return json({ error: (err as Error)?.message ?? "Simulation failed" }, 500);
  }
});
