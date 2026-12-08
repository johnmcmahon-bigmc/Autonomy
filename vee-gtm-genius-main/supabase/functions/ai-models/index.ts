import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

// ============================================================================
// ai-models — live text-model catalogue for THINK nodes.
//
// OpenAI and Google models are discovered from the Lovable AI gateway because
// those providers execute through that gateway. Claude models are discovered
// independently from Anthropic because Claude THINK nodes execute directly.
//
// Media, embedding, transcription and audio-only models are deliberately
// excluded from THINK. They belong in dedicated Asset or specialist nodes.
// ============================================================================

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type Tier = "fast" | "balanced" | "smart";
type ModelEntry = { id: string; displayName: string; tier: Tier };
type Provider = "openai" | "google" | "anthropic";

const PROVIDER_ALIASES: Record<string, Provider> = {
  openai: "openai",
  google: "google",
  gemini: "google",
  anthropic: "anthropic",
  claude: "anthropic",
};

function isTextChatModel(model: string): boolean {
  const s = model.toLowerCase();
  return !/(image|tts|embedding|transcrib|realtime|audio)/.test(s);
}

function tierOf(provider: Provider, model: string): Tier {
  const s = model.toLowerCase();

  if (provider === "openai") {
    if (s.includes("luna") || s.includes("nano")) return "fast";
    if (s.includes("sol") || s.includes("-pro")) return "smart";
    if (s.includes("terra") || s.includes("mini")) return "balanced";
    if (s.startsWith("gpt-")) return "balanced";
  }

  if (provider === "google") {
    if (s.includes("flash-lite")) return "fast";
    if (s.includes("pro")) return "smart";
    if (s.includes("flash")) return "balanced";
  }

  if (provider === "anthropic") {
    if (s.includes("haiku")) return "fast";
    if (s.includes("opus")) return "smart";
    if (s.includes("sonnet")) return "balanced";
  }

  return "balanced";
}

function versionScore(id: string): number {
  const withoutDate = id.replace(/-\d{6,}$/, "");
  const nums = withoutDate.match(/\d+(?:\.\d+)?/g);
  if (!nums) return 0;
  const major = parseFloat(nums[0] ?? "0") || 0;
  const minor = parseFloat(nums[1] ?? "0") || 0;
  return major * 1000 + minor;
}

function prettify(provider: Provider, modelPart: string): string {
  const s = modelPart.replace(/-\d{6,}$/, "").replace(/-(exp|latest)$/g, "");

  if (provider === "openai") {
    const match = s.match(/^gpt-(\d+(?:\.\d+)?)(?:-(.+))?$/);
    if (match) {
      const suffix = match[2] ? " " + match[2].split("-").map(cap).join(" ") : "";
      return `GPT-${match[1]}${suffix}`;
    }
  }

  if (provider === "google") {
    return s
      .split("-")
      .map((part, index) => index === 0 ? "Gemini" : /^\d/.test(part) ? part : cap(part))
      .join(" ")
      .replace(/ Preview$/, "")
      .trim();
  }

  if (provider === "anthropic") {
    return s
      .split("-")
      .map((part, index) => index === 0 ? "Claude" : /^\d/.test(part) ? part : cap(part))
      .join(" ")
      .trim();
  }

  return s.split(/[-.]/).map(cap).join(" ");
}

function cap(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

export function foldToTiers(rawIds: string[]): Record<string, ModelEntry[]> {
  const best: Record<string, Partial<Record<Tier, { id: string; score: number }>>> = {};

  for (const raw of rawIds) {
    const [prefixRaw, ...rest] = raw.split("/");
    const provider = PROVIDER_ALIASES[prefixRaw.toLowerCase()];
    if (!provider || rest.length === 0) continue;

    const modelPart = rest.join("/");
    if (!isTextChatModel(modelPart)) continue;

    const tier = tierOf(provider, modelPart);
    const score = versionScore(modelPart);
    const bucket = (best[provider] ??= {});
    const current = bucket[tier];
    if (!current || score > current.score) bucket[tier] = { id: modelPart, score };
  }

  const out: Record<string, ModelEntry[]> = {};
  for (const [providerKey, tiers] of Object.entries(best)) {
    const provider = providerKey as Provider;
    const entries: ModelEntry[] = [];
    for (const tier of ["fast", "balanced", "smart"] as Tier[]) {
      const pick = tiers[tier];
      if (pick) entries.push({ id: pick.id, displayName: prettify(provider, pick.id), tier });
    }
    if (entries.length) out[provider] = entries;
  }
  return out;
}

async function fetchGatewayModels(apiKey: string | undefined): Promise<string[]> {
  if (!apiKey) return [];
  const response = await fetch("https://ai.gateway.lovable.dev/v1/models", {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!response.ok) throw new Error(`Lovable gateway model catalogue returned ${response.status}`);
  const body = await response.json();
  return Array.isArray(body?.data)
    ? body.data.map((model: { id?: string }) => model?.id).filter((id: unknown): id is string => typeof id === "string")
    : [];
}

async function fetchAnthropicModels(apiKey: string | undefined): Promise<string[]> {
  if (!apiKey) return [];
  const response = await fetch("https://api.anthropic.com/v1/models?limit=100", {
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
  });
  if (!response.ok) throw new Error(`Anthropic model catalogue returned ${response.status}`);
  const body = await response.json();
  return Array.isArray(body?.data)
    ? body.data
        .map((model: { id?: string }) => model?.id)
        .filter((id: unknown): id is string => typeof id === "string")
        .map((id: string) => `anthropic/${id}`)
    : [];
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };
  const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
  const anthropicApiKey = Deno.env.get("ANTHROPIC_API_KEY");
  const warnings: string[] = [];

  const [gatewayResult, anthropicResult] = await Promise.allSettled([
    fetchGatewayModels(lovableApiKey),
    fetchAnthropicModels(anthropicApiKey),
  ]);

  const rawIds: string[] = [];
  if (gatewayResult.status === "fulfilled") rawIds.push(...gatewayResult.value);
  else warnings.push(gatewayResult.reason instanceof Error ? gatewayResult.reason.message : String(gatewayResult.reason));

  if (anthropicResult.status === "fulfilled") rawIds.push(...anthropicResult.value);
  else warnings.push(anthropicResult.reason instanceof Error ? anthropicResult.reason.message : String(anthropicResult.reason));

  const providers = foldToTiers(rawIds);
  return new Response(
    JSON.stringify({
      source: Object.keys(providers).length ? "live" : "fallback",
      providers,
      warnings,
      fetchedAt: new Date().toISOString(),
    }),
    { headers: jsonHeaders },
  );
});
