import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// ── Ontology definition ───────────────────────────────────────────────────────
// This is the single source of truth for Vee's semantic catalog.
// Add new integrations here without requiring a frontend deployment.
// Catalog entries are returned to the frontend at boot time.

const CATALOG = [
  // ── Engineering ──
  sys("jira", "Jira", ["atlassian jira"], ["data", "system_update"]),
  sys("linear", "Linear", [], ["data", "system_update"], "contextual", 10, ["linear growth", "linear regression", "linear relationship", "linear scale", "linear fashion", "linear progression"]),
  sys("github", "GitHub", ["gh", "git hub"], ["data", "trigger"]),
  sys("azure_devops", "Azure DevOps", ["ado", "azure devops"], ["data", "system_update"]),

  // ── Product ──
  sys("productboard", "Productboard", ["product board"], ["data", "system_update"]),
  sys("prodpad", "ProdPad", ["prod pad"], ["data", "system_update"]),
  sys("amplitude", "Amplitude", [], ["data"], "always", 10, [], ["GET"]),
  sys("pendo", "Pendo", [], ["data"], "always", 10, [], ["GET"]),

  // ── Sales ──
  sys("hubspot_sales", "HubSpot Sales", ["hubspot sales", "hs sales", "hubspot crm", "hubspot deals", "hubspot pipeline"], ["data", "trigger", "system_update"]),
  sys("hubspot_marketing", "HubSpot Marketing", ["hubspot marketing", "hs marketing", "hubspot campaigns", "hubspot lists"], ["data", "system_update"]),
  sys("hubspot_service", "HubSpot Service", ["hubspot service", "hs service", "hubspot tickets", "hubspot support", "hub spot"], ["data", "system_update"]),
  sys("salesforce", "Salesforce", ["sfdc", "sf crm", "salesforce crm"], ["data", "trigger", "system_update"]),
  sys("clay", "Clay", [], ["data", "system_update"], "contextual", 10, ["clay model", "clay sculpture", "made of clay"]),
  sys("apollo", "Apollo", ["apollo.io"], ["data"]),
  sys("zoominfo", "ZoomInfo", ["zoom info"], ["data"], "always", 10, [], ["GET"]),
  sys("gong", "Gong", ["gong.io"], ["data"], "always", 10, [], ["GET"]),

  // ── Marketing ──
  sys("marketo", "Marketo", ["marketo engage"], ["data", "system_update"]),

  // ── Success & Support ──
  sys("zendesk", "Zendesk", ["zen desk"], ["data", "system_update"]),
  sys("intercom", "Intercom", [], ["data", "system_update"]),
  sys("gainsight", "Gainsight", [], ["data", "system_update"]),

  // ── Content & Knowledge ──
  sys("notion", "Notion", [], ["data", "delivery", "system_update"], "contextual", 10, ["the notion of", "notion that", "a notion", "this notion", "any notion"]),
  sys("confluence", "Confluence", [], ["data", "delivery"]),

  // ── Delivery & Comms ──
  sys("slack", "Slack", [], ["delivery", "trigger"]),
  sys("teams", "Teams", ["ms teams", "microsoft teams"], ["delivery"], "contextual", 10, ["teams of", "team members", "the team"]),
  sys("email", "Email", ["e-mail", "gmail", "mailto"], ["delivery"]),
  sys("whatsapp", "WhatsApp", ["whats app", "whatsapp message", "wa"], ["delivery"]),
  sys("sms", "SMS", ["text message", "text", "twilio sms"], ["delivery"], "contextual", 10, ["sms-based", "sms gateway as a noun"]),
  sys("linkedin", "LinkedIn", ["linked in", "li post"], ["delivery"]),

  // ── Calendar ──
  sys("google_calendar", "Google Calendar", ["gcal", "google cal"], ["data", "trigger"]),
  sys("outlook_calendar", "Outlook Calendar", ["outlook cal", "outlook"], ["data", "trigger"]),

  // ── Finance ──
  sys("stripe", "Stripe", [], ["data", "trigger"], "contextual", 10, ["stripe pattern", "stripe of", "racing stripe"]),

  // ── Media / Asset generation ──
  sys("heygen", "HeyGen", ["hey gen"], ["asset"]),
  sys("gamma", "Gamma", [], ["asset"], "contextual", 10, ["gamma ray", "gamma radiation", "gamma function"]),
  sys("synthesia", "Synthesia", [], ["asset"]),
  sys("elevenlabs", "ElevenLabs", ["eleven labs", "11labs"], ["asset"]),
  sys("powerpoint", "PowerPoint", ["ppt", "pptx", "ms powerpoint", "microsoft powerpoint"], ["asset"]),
  sys("word", "Word", ["ms word", "microsoft word", "docx"], ["asset"]),

  // ── Internal ──
  sys("vee", "Vee", [], ["intelligence"], "contextual", 10, []),

  // ── Intelligence engines ──
  sys("openai", "OpenAI", ["chatgpt", "gpt"], ["intelligence"]),
  sys("claude", "Claude", ["anthropic"], ["intelligence"]),
  sys("gemini", "Gemini", ["google gemini"], ["intelligence"], "contextual", 10, ["gemini sign", "gemini constellation"]),

  // ── Activities ──
  act("meetings", "meetings", ["meeting", "calls", "call", "syncs", "sync"], ["data"]),
  act("tickets", "tickets", ["ticket", "issues", "issue", "bugs", "bug"], ["data"]),
  act("feedback", "feedback", ["user feedback", "customer feedback"], ["data"]),
  act("release_notes", "release notes", ["changelog", "change log", "releases"], ["asset", "data"]),
  act("deals", "deals", ["deal", "opportunities", "opportunity", "pipeline"], ["data"]),
  act("closed_lost", "closed-lost", ["closed lost", "lost deals", "churn"], ["data"]),
  act("attendees", "attendees", ["attendee", "participants", "participant"], ["data"]),
  act("contacts", "contacts", ["contact", "leads", "lead", "prospects"], ["data"]),
  act("tasks", "tasks", ["task", "to-dos", "action items"], ["data"]),

  // ── Assets ──
  ast("slide_deck", "slide deck", ["slides", "presentation", "deck", "ppt", "powerpoint"], ["asset"]),
  ast("video", "video", ["videos", "recording", "recordings"], ["asset"]),
  ast("document", "document", ["doc", "docs"], ["asset"]),
  ast("pdf", "PDF", ["pdfs"], ["asset"]),
  ast("brief", "brief", ["briefs", "briefing"], ["asset"]),
  ast("report", "report", ["reports", "summary"], ["asset"]),
  ast("battle_card", "battle card", ["battle cards", "battlecard", "battlecards"], ["asset"]),

  // ── Intents ──
  intent("summarize", "summarize", ["summarise", "summary", "recap"], ["intelligence"]),
  intent("classify", "classify", ["categorize", "categorise", "label", "tag"], ["intelligence"]),
  intent("analyze", "analyze", ["analyse", "analysis", "evaluate"], ["intelligence"]),
  intent("draft", "draft", ["write", "compose", "generate", "create"], ["intelligence", "asset"]),
  intent("send", "send", ["deliver", "push", "post", "publish"], ["delivery"]),
  intent("notify", "notify", ["alert", "notification", "ping"], ["delivery"]),
  intent("update", "update", ["sync", "refresh", "modify"], ["system_update"]),
  intent("route", "route", ["forward", "redirect", "dispatch"], ["logic"]),
  intent("approve", "approve", ["review", "sign off", "confirm"], ["logic"]),
  intent("monitor", "monitor", ["watch", "track", "observe"], ["trigger", "data"]),
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function sys(
  id: string,
  canonicalLabel: string,
  aliases: string[],
  roles: string[],
  policy = "always",
  priority = 10,
  negativePhrases: string[] = [],
  methods: string[] = ["GET", "POST"],
) {
  return {
    id,
    canonicalLabel,
    type: "system",
    aliases: [canonicalLabel.toLowerCase(), ...aliases.map((a) => a.toLowerCase())],
    roles,
    autoHighlightPolicy: policy,
    priority,
    negativePhrases,
    methods,
  };
}

function act(id: string, label: string, aliases: string[], roles: string[]) {
  return {
    id,
    canonicalLabel: label,
    type: "activity",
    aliases: [label.toLowerCase(), ...aliases.map((a) => a.toLowerCase())],
    roles,
    autoHighlightPolicy: "always",
    priority: 5,
  };
}

function ast(id: string, label: string, aliases: string[], roles: string[]) {
  return {
    id,
    canonicalLabel: label,
    type: "asset",
    aliases: [label.toLowerCase(), ...aliases.map((a) => a.toLowerCase())],
    roles,
    autoHighlightPolicy: "always",
    priority: 5,
  };
}

function intent(id: string, label: string, aliases: string[], roles: string[]) {
  return {
    id,
    canonicalLabel: label,
    type: "intent",
    aliases: [label.toLowerCase(), ...aliases.map((a) => a.toLowerCase())],
    roles,
    autoHighlightPolicy: "always",
    priority: 3,
  };
}

// ── Server ────────────────────────────────────────────────────────────────────

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  return new Response(
    JSON.stringify({
      version: "1",
      catalog: CATALOG,
      // Increment version when catalog changes — frontend uses this to bust its cache
    }),
    {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        // Cache for 1 hour; frontend also caches in localStorage
        "Cache-Control": "public, max-age=3600",
      },
    },
  );
});
