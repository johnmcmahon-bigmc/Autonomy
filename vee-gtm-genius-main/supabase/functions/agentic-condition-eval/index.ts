import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

/**
 * Agentic Condition Evaluation
 *
 * Receives a natural-language evaluation prompt and a context object of
 * resolved variable values.  Calls an LLM to assess whether the condition
 * is TRUE or FALSE, returning a structured result with reasoning.
 *
 * Request body:
 *   { prompt: string, context: Record<string, string>, model?: string }
 *
 * Response:
 *   { result: boolean, reasoning: string }
 */

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { prompt, context, model } = await req.json();

    if (!prompt || typeof prompt !== "string") {
      return new Response(
        JSON.stringify({ error: "Missing or invalid 'prompt' field" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const openaiKey = Deno.env.get("OPENAI_API_KEY");
    if (!openaiKey) {
      return new Response(
        JSON.stringify({ error: "OPENAI_API_KEY not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Build the context summary for the LLM
    const contextLines = Object.entries(context ?? {})
      .map(([key, value]) => `  ${key}: ${typeof value === "object" ? JSON.stringify(value) : String(value)}`)
      .join("\n");

    const systemPrompt = `You are a condition evaluator for a workflow automation system.
You will receive an evaluation prompt describing a condition and a set of data context values.
Your job is to determine whether the described condition is TRUE or FALSE based on the provided data.

IMPORTANT:
- You MUST respond with valid JSON only: { "result": true/false, "reasoning": "..." }
- The "result" field must be a boolean (true or false)
- The "reasoning" field should be a concise 1-3 sentence explanation of your assessment
- Be objective and precise — base your assessment strictly on the data provided
- If insufficient data is available to make a determination, default to false and explain why`;

    const userMessage = `## Evaluation Prompt
${prompt}

## Data Context
${contextLines || "(no context variables provided)"}

Evaluate this condition and respond with JSON: { "result": true/false, "reasoning": "..." }`;

    const llmModel = model || "gpt-4o-mini";

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openaiKey}`,
      },
      body: JSON.stringify({
        model: llmModel,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage },
        ],
        temperature: 0.1,
        max_tokens: 300,
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      console.error("OpenAI API error:", response.status, errBody);
      return new Response(
        JSON.stringify({ error: `LLM API error: ${response.status}`, details: errBody }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const completion = await response.json();
    const content = completion.choices?.[0]?.message?.content ?? "";

    let parsed: { result: boolean; reasoning: string };
    try {
      parsed = JSON.parse(content);
      // Normalize result to boolean
      parsed.result = parsed.result === true || parsed.result === "true";
    } catch {
      console.error("Failed to parse LLM response:", content);
      parsed = {
        result: false,
        reasoning: `LLM response could not be parsed as JSON. Raw: ${content.slice(0, 200)}`,
      };
    }

    return new Response(
      JSON.stringify({
        result: parsed.result,
        reasoning: parsed.reasoning,
        model: llmModel,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (err) {
    console.error("agentic-condition-eval error:", err);
    return new Response(
      JSON.stringify({ error: err.message ?? "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
