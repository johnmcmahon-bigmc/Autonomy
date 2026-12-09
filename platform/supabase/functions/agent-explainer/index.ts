import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_PROMPT = `You are Vee, an AI that explains agent workflows. Given an agent's configuration JSON, output a STRICT JSON object matching this exact shape:

{
  "purpose": string,         // one short sentence on what the agent does (~12 words)
  "outcome": string,         // one short sentence on the business outcome the user gets (~12 words)
  "runs": string,            // one or two words: e.g. "Daily", "Hourly", "On webhook", "Manual"
  "connections": string[],   // brand-cased names of integrations used. Pull from the agent's context_scope + delivery_channels (e.g. "HubSpot", "Slack", "OpenAI", "Apollo"). 2-6 items.
  "steps": [                 // 3-4 ordered steps describing the agent's data flow
    {
      "apps": string[],      // 1 or 2 app names involved in this step (must be from "connections")
      "title": string,       // short imperative title (~3 words), e.g. "Fetch target accounts"
      "description": string  // one short sentence describing the step (~10-14 words). Wrap app names in **bold** markdown.
    }
  ],
  "insight": string          // one sentence value-add observation about why this agent is useful (~20 words)
}

CRITICAL RULES:
- Output ONLY the JSON object. No code fences, no prose, no explanation before or after.
- Use the agent's own integration names; do not invent integrations.
- Keep every string short and specific. Avoid filler words.
- For multi-app steps (e.g. notify Slack and update HubSpot in the same step), include both apps in "apps".`;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { agent_json } = await req.json();
    if (!agent_json) {
      return new Response(JSON.stringify({ error: "agent_json is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-lite",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: `Explain this agent:\n\n${JSON.stringify(agent_json, null, 2)}`,
          },
        ],
      }),
    });

    if (!response.ok) {
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limited, try again shortly." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ error: "AI gateway error" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();
    const raw: string = data.choices?.[0]?.message?.content ?? "";

    // Strip code fences if the model emitted any, then take the first {...} block.
    const stripped = raw
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/```\s*$/i, "")
      .trim();
    const match = stripped.match(/\{[\s\S]*\}/);
    const candidate = match ? match[0] : stripped;

    let explanation: Record<string, unknown>;
    try {
      explanation = JSON.parse(candidate);
    } catch {
      console.error("Failed to parse explainer JSON:", raw);
      return new Response(JSON.stringify({ error: "Malformed AI response" }), {
        status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ explanation }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("agent-explainer error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
