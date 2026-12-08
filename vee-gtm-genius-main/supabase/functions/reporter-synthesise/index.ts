import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.52.0";

/**
 * Reporter — bounded synthesis and rendering.
 *
 * Claude is called directly through Anthropic. OpenAI and Gemini retain their
 * existing gateway route. Every external request is time-bounded and a failed
 * synthesis degrades to the verified upstream content, so a STAR execution can
 * never remain indefinitely stuck on a Reporter node.
 */

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const DEFAULT_MODEL = "claude-sonnet-4-6";
const MAX_OBJECTIVE_CHARS = 24_000;
const MAX_PAYLOAD_CHARS = 80_000;
const ANTHROPIC_TIMEOUT_MS = 45_000;
const GATEWAY_TIMEOUT_MS = 25_000;
const CHART_TIMEOUT_MS = 8_000;

const DEFAULT_BRAND = {
  primary_hex: "#594CE8",
  secondary_hex: "#323052",
  logo_url: null as string | null,
};

type JsonObject = Record<string, unknown>;
type Brand = typeof DEFAULT_BRAND;
type Route = "direct_anthropic" | "lovable_gateway";

type ModelResult = {
  content: string;
  modelUsed: string;
  route: Route;
};

type ChartSuggestion = {
  title: string;
  type: string;
  chartConfig?: JsonObject;
  mermaid?: string;
};

type Synthesis = {
  body: string;
  charts: ChartSuggestion[];
};

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function isObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function limit(value: string, maximum: number): { value: string; truncated: boolean } {
  if (value.length <= maximum) return { value, truncated: false };
  return {
    value: `${value.slice(0, maximum)}\n\n[Reporter input truncated after ${maximum.toLocaleString()} characters.]`,
    truncated: true,
  };
}

function stringify(value: unknown): string {
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value ?? "");
  }
}

function extractText(value: unknown, depth = 0): string | null {
  if (depth > 4 || value == null) return null;
  if (typeof value === "string") return value.trim() || null;
  if (!isObject(value)) return null;
  for (const key of ["payload", "content", "formatted", "output", "body", "text", "raw_output"]) {
    if (!(key in value)) continue;
    const text = extractText(value[key], depth + 1);
    if (text) return text;
  }
  return null;
}

function isFinishedReport(value: string): boolean {
  if (value.length < 300) return false;
  const sample = value.slice(0, 5_000).toUpperCase();
  const hasTitle = sample.includes("REPAIRS RISK AND INTERVENTION BRIEF")
    || sample.includes("EXECUTIVE BRIEF")
    || /^#\s+.+(?:REPORT|BRIEF)/m.test(value.slice(0, 2_000));
  const headings = [
    "DATA STATUS",
    "BOTTOM LINE",
    "PERFORMANCE SCORECARD",
    "MATERIAL FINDINGS",
    "RECOMMENDED INTERVENTIONS",
    "DATA QUALITY",
    "ASSURANCE",
  ].filter((heading) => sample.includes(heading)).length;
  return hasTitle && headings >= 3;
}

function provider(model: string): "anthropic" | "openai" | "google" {
  const lower = model.toLowerCase();
  if (lower.startsWith("openai/") || lower.startsWith("gpt-") || lower.startsWith("o1") || lower.startsWith("o3")) return "openai";
  if (lower.startsWith("google/") || lower.includes("gemini")) return "google";
  return "anthropic";
}

function anthropicModel(model: string): string {
  return model.replace(/^anthropic\//, "") || DEFAULT_MODEL;
}

async function callAnthropic(model: string, system: string, user: string): Promise<ModelResult> {
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not configured for Reporter.");

  const result = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    signal: AbortSignal.timeout(ANTHROPIC_TIMEOUT_MS),
    body: JSON.stringify({
      model: anthropicModel(model),
      max_tokens: 5_000,
      temperature: 0.2,
      system,
      messages: [{ role: "user", content: user }],
    }),
  });

  const raw = await result.text();
  if (!result.ok) throw new Error(`Anthropic ${result.status}: ${raw.slice(0, 800)}`);
  const parsed = JSON.parse(raw) as { model?: string; content?: Array<{ type?: string; text?: string }> };
  const content = (parsed.content ?? [])
    .filter((part) => part.type === "text" && typeof part.text === "string")
    .map((part) => part.text ?? "")
    .join("\n");
  if (!content.trim()) throw new Error("Anthropic returned no Reporter content.");
  return { content, modelUsed: parsed.model ?? anthropicModel(model), route: "direct_anthropic" };
}

function gatewayCandidates(selectedProvider: "openai" | "google", requested: string): string[] {
  const normalised = requested.includes("/")
    ? requested
    : selectedProvider === "openai" ? `openai/${requested}` : `google/${requested}`;
  const fallbacks = selectedProvider === "openai"
    ? ["openai/gpt-5.6-terra", "openai/gpt-5.4-mini"]
    : ["google/gemini-3.6-flash", "google/gemini-3.1-pro-preview"];
  return Array.from(new Set([normalised, ...fallbacks])).slice(0, 2);
}

async function callGateway(selectedProvider: "openai" | "google", model: string, system: string, user: string): Promise<ModelResult> {
  const apiKey = Deno.env.get("LOVABLE_API_KEY");
  if (!apiKey) throw new Error("LOVABLE_API_KEY is not configured for the selected Reporter provider.");

  let lastError = "Gateway call failed";
  for (const candidate of gatewayCandidates(selectedProvider, model)) {
    try {
      const supportsTemperature = !/gpt-5|\/o1|\/o3/.test(candidate);
      const result = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(GATEWAY_TIMEOUT_MS),
        body: JSON.stringify({
          model: candidate,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
          ...(supportsTemperature ? { temperature: 0.2 } : {}),
        }),
      });
      const raw = await result.text();
      if (!result.ok) {
        lastError = `${candidate} returned ${result.status}: ${raw.slice(0, 500)}`;
        continue;
      }
      const parsed = JSON.parse(raw) as { choices?: Array<{ message?: { content?: string } }> };
      const content = parsed.choices?.[0]?.message?.content ?? "";
      if (!content.trim()) {
        lastError = `${candidate} returned no content`;
        continue;
      }
      return { content, modelUsed: candidate, route: "lovable_gateway" };
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
  }
  throw new Error(lastError);
}

async function callModel(model: string, system: string, user: string): Promise<ModelResult> {
  const selectedProvider = provider(model);
  if (selectedProvider === "anthropic") return callAnthropic(model, system, user);
  return callGateway(selectedProvider, model, system, user);
}

async function brandFor(productId: string | null): Promise<Brand> {
  if (!productId) return { ...DEFAULT_BRAND };
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return { ...DEFAULT_BRAND };
  try {
    const client = createClient(url, key);
    const { data } = await client
      .from("products")
      .select("brand_primary_hex,brand_secondary_hex,brand_logo_url")
      .eq("id", productId)
      .maybeSingle();
    return {
      primary_hex: data?.brand_primary_hex ?? DEFAULT_BRAND.primary_hex,
      secondary_hex: data?.brand_secondary_hex ?? DEFAULT_BRAND.secondary_hex,
      logo_url: data?.brand_logo_url ?? DEFAULT_BRAND.logo_url,
    };
  } catch {
    return { ...DEFAULT_BRAND };
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>\"]/g, (character) => {
    if (character === "&") return "&amp;";
    if (character === "<") return "&lt;";
    if (character === ">") return "&gt;";
    return "&quot;";
  });
}

function parseSynthesis(content: string): Synthesis {
  const cleaned = content.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();
  try {
    const parsed = JSON.parse(cleaned) as { body?: unknown; charts?: unknown };
    const charts: ChartSuggestion[] = [];
    if (Array.isArray(parsed.charts)) {
      for (const value of parsed.charts.slice(0, 5)) {
        if (!isObject(value) || typeof value.title !== "string" || typeof value.type !== "string") continue;
        charts.push({
          title: value.title,
          type: value.type,
          chartConfig: isObject(value.chartConfig) ? value.chartConfig : undefined,
          mermaid: typeof value.mermaid === "string" ? value.mermaid : undefined,
        });
      }
    }
    return { body: typeof parsed.body === "string" ? parsed.body : content, charts };
  } catch {
    return { body: content, charts: [] };
  }
}

async function renderChart(chart: ChartSuggestion, brand: Brand): Promise<{ title: string; url: string } | null> {
  if (!chart.chartConfig) return null;
  try {
    const config = JSON.parse(JSON.stringify(chart.chartConfig)) as any;
    const colours = [brand.primary_hex, brand.secondary_hex, "#8B84EF", "#B5B1F5", "#D8D6FA"];
    const datasets = config?.data?.datasets;
    if (Array.isArray(datasets)) {
      for (const dataset of datasets) {
        if (!Array.isArray(dataset?.data)) continue;
        dataset.backgroundColor = dataset.data.map((_: unknown, index: number) => colours[index % colours.length]);
        dataset.borderColor = brand.primary_hex;
      }
    }
    const result = await fetch("https://quickchart.io/chart/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(CHART_TIMEOUT_MS),
      body: JSON.stringify({ chart: config, backgroundColor: "white", version: "4", width: 600, height: 360 }),
    });
    if (!result.ok) return null;
    const parsed = await result.json() as { url?: string };
    return typeof parsed.url === "string" ? { title: chart.title, url: parsed.url } : null;
  } catch {
    return null;
  }
}

function assemble(
  format: string,
  body: string,
  objective: string,
  charts: Array<{ title: string; url: string }>,
  suggestions: ChartSuggestion[],
  brand: Brand,
): unknown {
  const heading = objective.slice(0, 180) || "Report";
  if (format === "html") {
    const logo = brand.logo_url ? `<img src="${escapeHtml(brand.logo_url)}" alt="" style="max-height:32px;margin-bottom:16px"/>` : "";
    const images = charts.map((chart) => `<figure><img src="${escapeHtml(chart.url)}" alt="${escapeHtml(chart.title)}" style="max-width:100%;height:auto"/><figcaption>${escapeHtml(chart.title)}</figcaption></figure>`).join("");
    return `<div style="font-family:Arial,sans-serif;color:#10141A;max-width:720px;margin:0 auto;padding:24px">${logo}<h1 style="color:${brand.primary_hex}">${escapeHtml(heading)}</h1><div style="white-space:pre-wrap;line-height:1.6">${escapeHtml(body)}</div>${images}</div>`;
  }
  if (format === "slack_blocks") {
    return { blocks: [
      { type: "header", text: { type: "plain_text", text: heading.slice(0, 150) } },
      { type: "section", text: { type: "mrkdwn", text: body.slice(0, 2_900) } },
      ...charts.slice(0, 1).map((chart) => ({ type: "image", image_url: chart.url, alt_text: chart.title })),
    ] };
  }
  if (format === "teams_cards") {
    return {
      type: "AdaptiveCard",
      $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
      version: "1.5",
      body: [
        { type: "TextBlock", text: heading, weight: "Bolder", size: "Large" },
        { type: "TextBlock", text: body, wrap: true },
        ...charts.map((chart) => ({ type: "Image", url: chart.url, altText: chart.title, size: "Stretch" })),
      ],
    };
  }
  if (format === "mermaid") {
    const diagrams = suggestions
      .filter((chart) => chart.mermaid)
      .map((chart) => `\n\n### ${chart.title}\n\n\`\`\`mermaid\n${chart.mermaid}\n\`\`\``)
      .join("");
    return `${body}${diagrams}`;
  }
  return `${body}${charts.map((chart) => `\n\n![${chart.title}](${chart.url})`).join("")}`;
}

function audienceInstruction(audience: string): string {
  if (audience === "technical") return "Write for technical leadership and preserve safe, exact evidence references.";
  if (audience === "gtm") return "Write for go-to-market leadership and emphasise verified changes and next actions.";
  if (audience === "customer_facing") return "Write for an external customer in polished plain language without internal identifiers.";
  return "Write for executive leadership. Lead with the bottom line, material risks and recommended interventions.";
}

serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return response({ status: "error", error: "Method not allowed" }, 405);

  try {
    const input = await request.json() as JsonObject;
    const payload = input.payload;
    const objectiveInput = typeof input.objective === "string" ? input.objective : "";
    const audience = typeof input.audience === "string" ? input.audience : "executive";
    const format = typeof input.format === "string" ? input.format : "markdown";
    const visualsEnabled = input.visualsEnabled === true;
    const comprehensive = input.dataDensity === "comprehensive";
    const productId = typeof input.productId === "string" ? input.productId : null;
    const requestedModel = typeof input.model === "string" && input.model.trim() ? input.model.trim() : DEFAULT_MODEL;
    const brand = await brandFor(productId);
    const warnings: string[] = [];

    const upstreamText = extractText(payload);
    if (upstreamText && isFinishedReport(upstreamText)) {
      return response({
        status: "completed",
        format,
        payload: assemble(format, upstreamText, objectiveInput, [], [], brand),
        chart_urls: [],
        warnings: ["Upstream content was already report-ready; Reporter synthesis was skipped."],
        model_used: "pass_through",
        execution_route: "pass_through",
      });
    }

    const objective = limit(objectiveInput, MAX_OBJECTIVE_CHARS);
    const rawPayload = limit(stringify(payload), MAX_PAYLOAD_CHARS);
    if (objective.truncated) warnings.push("The report objective was truncated to the safe Reporter input limit.");
    if (rawPayload.truncated) warnings.push("The upstream payload was truncated to the safe Reporter input limit.");

    const maximumCharts = visualsEnabled ? (comprehensive ? 4 : 2) : 0;
    const systemPrompt = `You are the Reporter for Made Tech Autonomy. Transform verified upstream analysis into a concise destination-ready report. ${audienceInstruction(audience)} Use only supplied evidence. Preserve mandatory warnings, caveats, exact metrics and pseudonymous evidence references. Never describe historic data as current. Never introduce external benchmarks or recalculate trusted measures. Return valid JSON only in this shape: {"body":"markdown report body","charts":[{"title":"title","type":"bar|line|doughnut|pie|horizontalBar|sankey","chartConfig":{},"mermaid":"optional"}]}. Return no more than ${maximumCharts} charts. ${visualsEnabled ? "Only chart values explicitly supplied in the verified payload." : "Return charts as an empty array."}`;
    const userPrompt = `REPORT OBJECTIVE\n${objective.value || "Create a concise executive report."}\n\nVERIFIED UPSTREAM PAYLOAD\n${rawPayload.value}`;

    let modelResult: ModelResult;
    try {
      modelResult = await callModel(requestedModel, systemPrompt, userPrompt);
    } catch (error) {
      const fallback = upstreamText || rawPayload.value || "The Reporter received no usable upstream content.";
      warnings.push(`Reporter model call did not complete: ${error instanceof Error ? error.message : String(error)}`);
      return response({
        status: "degraded",
        format,
        payload: assemble(format, fallback, objective.value, [], [], brand),
        chart_urls: [],
        warnings,
        error: warnings[warnings.length - 1],
        model_used: null,
        execution_route: "deterministic_fallback",
      });
    }

    const synthesis = parseSynthesis(modelResult.content);
    const rendered: Array<{ title: string; url: string }> = [];
    if (visualsEnabled && format !== "mermaid") {
      const candidates = synthesis.charts.filter((chart) => chart.chartConfig).slice(0, maximumCharts);
      const results = await Promise.all(candidates.map((chart) => renderChart(chart, brand)));
      for (const result of results) {
        if (result) rendered.push(result);
        else warnings.push("A chart could not be rendered; the report continues as text.");
      }
    }

    return response({
      status: warnings.length ? "degraded" : "completed",
      format,
      payload: assemble(format, synthesis.body, objective.value, rendered, synthesis.charts, brand),
      chart_urls: rendered.map((chart) => chart.url),
      warnings: warnings.length ? warnings : undefined,
      model_used: modelResult.modelUsed,
      execution_route: modelResult.route,
    });
  } catch (error) {
    return response({
      status: "error",
      error: error instanceof Error ? error.message : String(error),
    });
  }
});
