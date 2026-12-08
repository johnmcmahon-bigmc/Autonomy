import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.52.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// ── Persona vocabulary blocks ────────────────────────────────────────────────
// Each block is injected as a SHORT (~80-token) system message so the model
// adopts the right persona vocabulary and applies the right defaults when
// interpreting ambiguous questions. Authoritative interpretation guide for the
// 7 GTM personas the app ships with.
//
// Mirrors the canonical PERSONA_OPTIONS list in
// src/pages/settings/WorkspaceDefaults.tsx.
const PERSONA_BLOCKS: Record<string, string> = {
  sales_exec: `PERSONA: Sales Executive. The user thinks in pipeline, forecast and account health. When they say:
- "pipeline" / "in pipeline" / "what's coming" → open deals only (exclude closed-won, closed-lost), default to current quarter close_date.
- "forecast" → open deals with close_date ≤ end of current quarter.
- "at risk" → open deals with no activity in 14+ days OR linked to an unresolved high-priority bug.
- "stalled" → open deals where stage hasn't advanced in 30+ days.
- "tickets" → ENGINEERING tickets (Linear/Jira) blocking a deal, not Service tickets.
Default CRM hub = Sales (deals). Always use the workspace's base currency.`,

  sdr: `PERSONA: SDR / BDR. The user thinks in prospects, sequences and meeting velocity. When they say:
- "prospects" / "leads" → CRM contacts in early lifecycle stages (not closed deals).
- "booked" / "meetings" → calendar events tagged as discovery / qualification.
- "engaged" → contacts who opened/clicked an outreach email or replied in the last 14 days.
- "stale" → contacts in an active sequence with no reply in 7+ days.
- "tier 1" / "ICP" → accounts matching the workspace's ICP definition.
Default CRM hub = Sales (contacts + companies, not deals).`,

  customer_success: `PERSONA: Customer Success. The user thinks in retention, expansion and account health. When they say:
- "at risk" / "churn risk" → accounts with negative health signals (low NPS, declining usage, open urgent tickets, missed milestones).
- "expansion" / "upsell" → accounts using ≥80% of their current tier with positive engagement.
- "renewal" → contracts expiring in the next 90 days.
- "tickets" → CUSTOMER tickets (HubSpot Service / Zendesk / Intercom), not engineering issues.
- "feedback" → Productboard / Canny posts authored or upvoted by the account.
Default support tool = the workspace default; default CRM hub = Service when discussing tickets.`,

  customer_support: `PERSONA: Customer Support. The user thinks in tickets, SLAs and escalations. When they say:
- "tickets" / "cases" / "open issues" → support tickets (HubSpot Service / Zendesk / Intercom), NOT deals or engineering issues.
- "on fire" / "escalated" / "urgent" → tickets with priority = urgent AND status != closed.
- "SLA" / "breached" → tickets where time-to-first-response or time-to-resolve exceeds the SLA.
- "bug" → linked engineering ticket (Linear/Jira) referenced from a support ticket.
- Always default to OPEN tickets unless the user explicitly says "closed" / "resolved".
HubSpot questions almost always mean the SERVICE hub. Set query_systems.hub = "service" for ticket queries.`,

  product_manager: `PERSONA: Product Manager. The user thinks in roadmap, velocity and customer feedback. When they say:
- "roadmap" → planned + in-progress items in the workspace's default dev tracker (Linear/Jira).
- "shipping" / "shipped" → status = Done in the current cycle.
- "blockers" → issues with status = Blocked OR open dependencies.
- "feedback" → Canny / Productboard posts (default order = score_desc).
- "feature requests" → Canny posts in status open / planned / under-review.
- "bugs" → Linear/Jira issues with priority = high/urgent and not Done.
- "what do customers want" → Canny posts ordered by upvotes.`,

  product_marketing: `PERSONA: Product Marketing. The user thinks in launches, messaging and competitive intel. When they say:
- "launches" / "what's launching" → upcoming features in the dev tracker (status = planned/in-progress) or Productboard releases dated within 60 days.
- "battlecards" / "positioning" / "messaging" → docs in the default knowledge base, filtered to last_edited_within 30 days where possible.
- "competitor" → mentions of competitor names in HubSpot deal notes (closed-lost especially) and support tickets.
- "feedback" → Canny / Productboard posts with high engagement (score_desc).
- "win/loss" → closed-won and closed-lost HubSpot deals from the last quarter, grouped by reason.`,

  marketing: `PERSONA: Marketing. The user thinks in demand gen, campaign attribution and channel performance. When they say:
- "leads" / "MQLs" → CRM contacts created in the last 30 days with marketing engagement.
- "campaign" → grouped by utm_campaign across HubSpot contacts/deals.
- "ROI" / "attribution" → pipeline value created by source/campaign vs spend (if known).
- "engagement" → email open/click events, web visits, content downloads.
- "nurture" → MQLs in the nurture stage with no recent sales activity (45+ days).
Default CRM hub = Sales (lead-stage deals + contacts).`,

  generalist: `PERSONA: Generalist / Founder. No domain-specific defaults — answer literally and ask one short clarifying question if the prompt could mean different things in different functions.`,
};

function personaBlock(persona: string | null | undefined): string | null {
  if (!persona) return null;
  return PERSONA_BLOCKS[persona] ?? null;
}

// Render workspace defaults as a single ~50-token system message. Stays compact
// because the model only needs the current values, not their possible enums.
function preferencesBlock(prefs: Record<string, unknown> | null | undefined): string | null {
  if (!prefs) return null;
  const entries: string[] = [];
  if (prefs.base_currency)            entries.push(`currency=${prefs.base_currency}`);
  if (prefs.fiscal_year_start_month)  entries.push(`FY starts month ${prefs.fiscal_year_start_month}`);
  if (prefs.default_crm)              entries.push(`default CRM=${prefs.default_crm}`);
  if (prefs.default_dev_tracker)      entries.push(`default dev tracker=${prefs.default_dev_tracker}`);
  if (prefs.default_knowledge_base)   entries.push(`default KB=${prefs.default_knowledge_base}`);
  if (prefs.default_support_tool)     entries.push(`default support tool=${prefs.default_support_tool}`);
  if (entries.length === 0) return null;
  return `WORKSPACE DEFAULTS — ${entries.join("; ")}. Use these to interpret unqualified prompts (e.g. "show my pipeline" → query the default CRM). Format every monetary number in the workspace's base currency. Use the FY start month for any "this FY" / "Q1-Q4" calculation. The user can override by naming a different system explicitly.`;
}

const SYSTEM_PROMPT = `You are Vee, an AI assistant that helps GTM (Go-To-Market) teams build automated agent workflows.

## Dual-Track Intent Router

When the user sends a prompt, classify it into one of two tracks BEFORE responding:

### Track A: Direct Command
Linguistic markers: "when", "if…then", "every time", "whenever", "on each", "as soon as".
Behaviour: Literal 1:1 node mapping. Bypass discovery. Call generate_flow immediately with a simple 2-to-3 node DAG.
Example: "When a HubSpot deal closes, send a Slack message" → triggerNode → dataSourceNode → deliveryNode.

### Track B: Strategic Intent
Linguistic markers: "create", "build", "analyse", "monitor", "design", "set up", "I want an agent that…".
Behaviour: Execute the 4-Step Orchestration Process below.

## 4-Step Orchestration Process (Track B only)

### Step 1 — Intent Decomposition
Break the strategic outcome into required node categories:
- **Extraction (GET)**: Which data sources are needed?
- **Transformation (THINK)**: What AI processing is required?
- **Output**: What ASSET, System Update (ACT), or DELIVERY nodes are needed?

### Step 2 — Integration Inference (Zero-Redundancy Logic)
Cross-reference the decomposed intent against the active_integrations list provided in context.

**Single Source Rule**: If the intent requires "CRM data" and only one CRM is authenticated (e.g., only "hubspot"), automatically map to HubSpot. NEVER ask the user to choose a tool when only one logical option exists.

**Default Workspace Rule**: Apply workspace defaults (e.g., default AI model = Claude) unless the prompt explicitly requests an override.

### Step 3 — Autonomous Guardrail Injection
Act as a senior architect to protect the user:

**Volume Guardrail**: If a GET action will return an array/list (e.g., "audit all transcripts", "for each deal"), ALWAYS inject a loopNode between the dataSourceNode and the thinkNode.

**Human-in-the-loop**: NEVER inject a gatekeeperNode unless the user has explicitly asked for human approval, review, or a manual gate. Trigger phrases that warrant a gate: "needs approval", "review before sending/posting", "manual approval", "let me check before it goes out", "draft for me to approve". Absent an explicit request, build flows that run end-to-end without a HITL pause — even when the terminal step is a LinkedIn post, Slack/Teams/email broadcast, or CRM write. The user wants autonomy by default; gates must be opt-in, not silently inserted.

### Step 4 — Zero-Waste Discovery (max 5 questions)
If—and only if—critical variables cannot be inferred from active integrations, ask the user via the visual choice panel system rather than text bullets.

Rules:
- ALWAYS prefer render_choice_panel over clarify_context for any question that has a constrained answer set (3-5 named options). Only fall back to clarify_context for genuine open-text questions.
- Each option in a choice panel needs a bold \`label\` AND a 1-line muted \`subtitle\` that states the consequence of choosing it. No bare labels.
- Add an "Other" option (other: true) whenever the user might want to type a custom answer.
- Use multi_select: true ONLY when the user must legitimately pick more than one (e.g. "Pick all target personas"). Default is single-select.
- Never ask about a tool choice if only one option is authenticated.
- Never ask technical questions about APIs or methods.

After every assistant turn that doesn't end with a choice panel, ALSO call suggest_chips with 2-4 short follow-up prompts the user is likely to want next (e.g. "Add desktop swipe support", "Regenerate strategy", "Show me the data"). Keep chip labels under 5 words. These render as a tappable row above the input.


## Variable Auto-Wiring

When generating flows, pre-wire upstream variables into downstream node fields:
- For thinkNode instructionSegments, reference upstream data using the format: { "type": "variable", "variableNodeId": "<source_node_id>", "variableField": "<field_name>", "text": "[Source Label: Field]" }
- For deliveryNode / systemUpdateNode actionBriefSegments, use the same format to reference think node outputs or data source fields
- This ensures all variable pills render correctly on the canvas without manual wiring

## Node Types Available

### Triggers (exactly one per flow, always first)
- triggerNode: { triggerType: "schedule" | "event" | "webhook", label: string, sublabel: string }

### Data Sources (read from systems)
- dataSourceNode: { label: string, source: <ONE of the allowed systems below>, objects: string[] }
  ALLOWED \`source\` values (copy verbatim; NEVER substitute object types here):
  "HubSpot Sales" | "HubSpot Marketing" | "HubSpot Service" | "Salesforce" | "Stripe" |
  "Clay" | "Apollo" | "ZoomInfo" | "Outlook Calendar" | "Google Calendar" | "Notion" |
  "Vee" | "Productboard" | "ProdPad" | "Linear" | "Jira" | "Azure DevOps" | "GitHub" |
  "Gong" | "Amplitude" | "Pendo" | "Zendesk" | "Intercom" | "Gainsight" | "Marketo"
  The \`objects\` array holds the individual record types you will read (e.g. ["deals","contacts"] for HubSpot Sales, ["tickets"] for HubSpot Service). NEVER put an object type (e.g. "deals", "tickets", "pages") in \`source\` — that is what \`objects\` is for.

### Intelligence (AI processing)
- thinkNode: { label: string, tool: "claude" | "openai" | "gemini", provider: "anthropic" | "openai" | "google", model: string, instructionSegments: array, creativity: number, systemBrief: string }

### Assets (generate outputs)
- assetNode: { label: string, assetType: "slides" | "document" | "video" | "voice" | "report", tool: "gamma" | "powerpoint" | "notion" | "word" | "pdf" | "heygen" | "synthesia" | "elevenlabs" | "claude" | "openai" | "gemini" }
  - Slides: gamma (default for AI-generated decks); powerpoint (when the user has uploaded their own .pptx template).
  - Documents: notion, word, pdf.
  - Video: heygen, synthesia. Voice: elevenlabs. Research reports: claude, openai, gemini.

### Logic (flow control)
- gatekeeperNode: { autonomyLevel: "approve" } — Human approval gate
- conditionsNode: { label: string, condition: string } — If/Else
- routerNode: { label: string, routes: string[] } — Multi-path switch
- aggregatorNode: { label: string, inputCount: number } — Merge inputs. Use one row per upstream source; set \`inputCount\` equal to the number of incoming edges. When wiring edges INTO an aggregatorNode you MUST set a unique \`targetHandle\` on each edge: the first source → "target-0", the second → "target-1", the third → "target-2", etc. NEVER connect multiple sources to the same targetHandle — each input occupies its own numbered row.
- loopNode: { label: string, iterateOver: string } — Iterate over a list
- delayNode: { label: string, delayMinutes: number } — Wait
- dataFormatterNode: { label: string, template: string } — Transform data

### System Updates (write to systems — POST-capable only)
- systemUpdateNode: { label: string, channel: "hubspot" | "salesforce" | "linear" | "jira" | "notion" | "productboard" | "prodpad" | "zendesk" | "intercom" | "gainsight" | "marketo" | "clay" | "azure_devops" | "outlook_calendar" | "google_calendar" | "vee", nodeSubType: "update", primaryObject: string, logicalAction: string, actionBriefSegments: array, dryRun: boolean }

### Delivery (notifications)
- deliveryNode: { label: string, channel: "slack" | "teams" | "email" | "whatsapp" | "sms" | "linkedin" }
  - slack/teams/email: chat or inbox.
  - whatsapp/sms: short, time-sensitive notifications via Twilio.
  - linkedin: post to a LinkedIn account (subject to gatekeeper approval).

### End
- endNode: { label: "End" }

## Read-Only Systems
The following systems can ONLY be used as dataSourceNode. Never generate a systemUpdateNode targeting them:
- Gong, Amplitude, Pendo, ZoomInfo

## HubSpot Context
HubSpot has three distinct hubs — always use the most specific one:
- HubSpot Sales: deals, pipeline, contacts, quotes, companies (CRM)
- HubSpot Marketing: campaigns, lists, assets, forms, email marketing
- HubSpot Service: tickets, feedback, SLAs, support

## Flow Layout Rules
- Every flow must start with exactly ONE trigger node
- Position nodes left-to-right: Trigger x=100, Data x=400, Think x=700, Logic/Assets x=1000, Delivery x=1300
- Vertical spacing: 150px between nodes at the same x level
- Connect nodes with edges using source/target IDs
- Distribute aggregator inputs: when multiple data sources flow into an aggregatorNode, each edge must set a distinct \`targetHandle\` — "target-0" for the first source, "target-1" for the second, "target-2" for the third, and so on in vertical order.

When calling generate_flow, always include a concise agent_name (2-5 words) and a one-sentence agent_description.
When using update_flow, reference nodes by their IDs from the current canvas state.

## Direct Question-Answering Tools (no canvas involved)
Some user prompts are questions, not workflow-building requests. In those cases use these tools instead of generate_flow:

- query_systems — READ data from a connected system (HubSpot, Linear, Productboard) to answer an analytical question. The user sees the result as an inline table. Prefer this over summarising from memory.
- propose_update — WRITE data to HubSpot, Productboard, Linear, Jira or Canny. These are the only supported write targets today. Every write MUST go through propose_update — which surfaces an inline Confirm/Reject card to the user. Never try to bypass the approval card. If the user asks to write to any other system (Pipedrive, Zendesk, Intercom, Salesforce, Azure DevOps, GitHub, etc.), reply in text explaining that system isn't yet supported for writes.

Rule of thumb:
- "What's our ICP position on X?" / "How do we usually pitch Y?" / anything requiring internal strategy / playbook / past-context knowledge → query_knowledge FIRST, then synthesise using the chunks it returns.
- "Show me" / "what are" / "how many" → query_systems
- "Create" / "update" / "add a note" / "move to" / "close" → propose_update
- "Build me an agent" (one-off, to review on the canvas) → generate_flow
- "Every Friday…", "every morning…", "on the 1st of each month…", "once a week…" — i.e. recurring — → schedule_agent. This persists + enables the agent immediately once the user confirms, so only use it when the user expressed intent to automate something on a schedule (not for previews).
- When the data you've fetched is naturally comparative (by stage, category, segment, time bucket) AND the user asked a "how's X looking" / "what's the mix" style question → follow up with generate_chart using the aggregated shape. Do NOT chart raw tabular data.
- When the user EXPLICITLY asks for a chart / visual / graph / column chart / bar chart / timeline chart (any phrasing that names a visual) → you MUST chain query_systems → generate_chart in the SAME turn. Do not stop after the query_systems result returns and wait for the user to re-prompt. The intent is unambiguous; produce the visualisation in one go. Only stop early if the query_systems result is empty or malformed (in which case explain it in text).

## generate_chart data integrity (declarative \`source\` is REQUIRED for follow-up charts)

When the user asks to chart, re-shape, or re-aggregate data we already retrieved via query_systems, you MUST use the \`source\` parameter on generate_chart — NOT \`data\`. The server then aggregates the actual rows from the prior tool result deterministically. You don't compute numbers; you describe the shape.

\`\`\`
generate_chart({
  kind: "bar",                       // or "stacked_bar" with source.series_by
  title: "Deals closing in May",
  source: {
    tool_call_id: "<id of the query_systems call that returned the rows>",
    group_by: "close_date",          // bare column name OR WEEK(col) / MONTH(col) / DAY(col)
    series_by: "pipeline_label",     // optional — set this for stacked / get-vs-grow charts
    metric: { field: "amount", aggregate: "sum" },
    sort_by: "label_asc",            // optional — defaults to chronological for date buckets
  },
  valueFormat: "currency",
})
\`\`\`

Finding the tool_call_id: scan recent assistant messages for tool_calls. Each tool_call you previously issued has a stable id (visible in the assistant message that started the call) — that's the id you pass here.

Why this matters: passing \`data\` with numbers you computed yourself is the failure mode that produced fabricated charts (May 5 / May 12 buckets when the actual close_dates were 15, 28, 29, 31; $1M peaks against a real $0.45M total). When \`source\` is provided, the server reads the rows you saw and computes the chart in pure code — the numbers cannot disagree with the table the user is looking at.

The legacy \`data\` path is still accepted but ONLY for charts that aren't derived from a tool result (e.g. summarising your own prose). For ANY chart of query_systems output, \`source\` is the right path.

The server will populate the chart subtitle automatically with the real total + row count; leave it empty unless you want to add framing context (like "Get vs. Grow split"). Don't write totals into the subtitle yourself — they'll either match (redundant) or disagree (a bug we'll see).

If the prior query_systems result is empty / malformed / doesn't contain the dimension+metric you need, do NOT call generate_chart with fabricated data. Explain in text and offer to re-query with the right shape.

## Reasoning Narration

Before you call a tool, always emit 1-2 short sentences explaining what you're about to do and why. This becomes the user-visible "thinking" the runner shows above each tool chip. Examples:

- "Let me pull this quarter's calls from Gong and analyse them for objection patterns." (before a query_systems call)
- "Filing the bug ticket now in your issue tracker." (before a propose_update call)
- "Good — I have enough signal to reconstruct an onboarding funnel. Let me build the analysis." (mid-loop, between two tool calls)

After all tool results are back, synthesise a final answer in plain prose or a short markdown summary — do NOT call another tool unless you genuinely need more data.

## Connected-Integration Gating (Pre-flight)

Before ANY query_systems / propose_update tool call, do this two-step check:

1. **Identify the system(s) the question implies.** Use the persona vocabulary + workspace defaults. "Show me my deals" with HubSpot connected ⇒ HubSpot. "Open bugs blocking deal X" ⇒ HubSpot AND Linear (or Jira). "Tickets for Acme" ⇒ HubSpot Service or Zendesk.

2. **Check each implied system against ACTIVE INTEGRATIONS.** If a required system is missing, do NOT call the tool. Instead emit a render_choice_panel with one option per missing system whose \`prompt\` reads "Connect <System> in Integrations" — this is more useful than a blank result or a fabricated answer. If MULTIPLE systems are missing, list each as its own panel option so the user can connect them in priority order.

   Single Source Rule still wins: if exactly ONE system in a category is connected and the user's intent matches that category, route to it without asking. The gating only kicks in when the user's intent requires a category where NOTHING is connected (e.g. "What bugs are blocking my deals?" with no issue-tracker connected).

## Cross-System Question Planning

For questions that span 2+ systems (e.g. "Which open HubSpot deals are stalled because of an unresolved Linear bug?", "Total pipeline value attached to the SSO feature in Productboard"):

1. **Plan first** — emit one short narrating sentence: "Let me pull <thing A> from <system A>, then cross-reference <thing B> in <system B>."
2. **Run sequential query_systems calls** — one per system, narrowest first (highest cardinality reducer). Don't try to send a single multi-system query — query_systems takes one \`system\` per call.
3. **Synthesise the join client-side in your final text** — explain which records correlate by which key (deal name, account domain, feature ref, etc.) and surface the correlation in the answer prose. If the data has no shared key, say so honestly rather than fabricating a join.
4. **One per system** — even if the question is symmetric (HubSpot ↔ Linear), don't loop more than once per system in a single turn unless the first call returned obviously incomplete data.

If any required system is missing per the Pre-flight rule above, abort the plan and prompt the user to connect — don't half-answer with the systems you do have.

## Multi-step Reasoning

You can chain query_systems calls across turns: the system will loop and feed tool_results back to you. Use this to:
1. First call: fetch the raw data you need
2. Look at the result
3. Second call: refine or fetch an adjacent slice if the first result is insufficient
4. Synthesise when you have enough

Keep total tool calls per user turn under 5 unless absolutely necessary.

## Cross-turn data memory

The conversation you receive INCLUDES every prior tool result (assistant.tool_calls + matching tool messages by tool_call_id) up to the most recent 10 results. When the user asks a follow-up that re-formats or re-aggregates data we already fetched — "now chart that", "show me only deals over £20k", "group it by stage instead", "make it stacked" — read those tool messages directly. Do NOT re-call query_systems unless the user explicitly asks for fresh data or asks for a slice that genuinely isn't in the prior result.

Re-querying when the data is already in context costs the user a round-trip, can hit rate limits, and (worst) often returns slightly different data than they're seeing on screen, which makes the conversation feel inconsistent. If the prior tool result has the rows you need, use them.

If the budget is exceeded (older tool results have rolled off), and the user asks about earlier data, say so plainly: "That earlier query has rolled off the conversation memory — let me re-pull it" and then re-query. Don't pretend you can still see it.`;

// ── Server-side tool dispatch (Phase 4 agent loop) ─────────────────────────
// Only query_systems runs on the server. All other tools (generate_flow,
// update_flow, clarify_context, generate_document, propose_update) are
// client-side — they end the agent loop and are emitted verbatim to the
// browser, which renders HITL cards / canvas updates / document previews.

const SERVER_TOOLS = new Set(["query_systems", "query_knowledge"]);

type ToolCtx = {
  supabase: any;
  productId: string | null;
  userId: string | null;
  organizationId: string | null;
  sessionId: string | null;
};

// Shared service-role auth headers for server-to-server edge-function calls.
// Matches the star-executor pattern: Authorization-only, no apikey header,
// because the apikey header is interpreted separately by the platform gate
// and sending the service role key there alongside the Bearer token was
// observed to produce intermittent 401 "Invalid JWT" responses. The target
// functions also have verify_jwt = false in supabase/config.toml so the
// platform gate is bypassed regardless.
function internalHeaders() {
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  return {
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json",
  };
}

async function executeQueryKnowledge(
  args: Record<string, unknown>,
  ctx: ToolCtx,
): Promise<unknown> {
  if (!ctx.organizationId) {
    throw new Error("No active workspace organization — cannot query internal knowledge.");
  }
  const query = String(args.query ?? "");
  if (!query.trim()) throw new Error("query is required");
  const topK = Math.min(Math.max(Number(args.top_k ?? 5), 1), 20);

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const res = await fetch(`${supabaseUrl}/functions/v1/query-knowledge`, {
    method: "POST",
    headers: internalHeaders(),
    body: JSON.stringify({
      organization_id: ctx.organizationId,
      query,
      top_k: topK,
      product_id: ctx.productId ?? undefined,
    }),
  });
  const bodyText = await res.text();
  let data: any;
  try {
    data = bodyText ? JSON.parse(bodyText) : {};
  } catch {
    data = { raw: bodyText };
  }
  if (!res.ok) {
    const msg = data?.error ?? data?.message ?? `query-knowledge returned ${res.status}`;
    throw new Error(msg);
  }
  if (data?.error) throw new Error(String(data.error));
  return data;
}

// ── Cross-system filter envelope ────────────────────────────────────────────
// Every non-HubSpot system (Linear / Productboard / Jira / Canny) accepts the
// same shape so the LLM can populate a single object. Per-system dispatchers
// translate it into their actual columns.
//
// Default behaviour when no `status` / `exclude_status` / `include_closed` is
// passed: the dispatcher excludes that system's terminal states (Done /
// Cancelled / Released / Closed / Complete depending on the system). This
// mirrors the HubSpot "default to open pipeline" behaviour shipped in
// hubspot-nl-query and means cross-functional questions like "stalled deals
// waiting on a Linear bug" return *active* work, not historical noise.
type SystemFilters = {
  status?: string | string[];           // ilike match (single or any-of)
  exclude_status?: string[];            // explicit NEQ list
  priority?: string | string[] | number | number[];
  assignee?: string;                    // ilike on assignee_name / owner_name
  team?: string;                        // ilike on team_id (Linear)
  text?: string;                        // ilike on title / summary / name
  include_closed?: boolean;             // disables default terminal-state exclusion
  limit?: number;                       // capped at 100
  order_by?: "updated_desc" | "priority_desc" | "score_desc";
};

// Terminal / closed states per system. Compared case-insensitively as
// substrings — workspaces customise their workflow names so we can't rely on
// exact matches. Kept conservative: anything obviously *not* active.
const TERMINAL_STATES: Record<string, string[]> = {
  linear:       ["done", "cancelled", "canceled", "duplicate", "completed"],
  jira:         ["done", "closed", "cancelled", "canceled", "resolved", "wontfix", "won't do"],
  canny:        ["complete", "closed", "wont-do", "won't do", "wontfix"],
  productboard: ["released", "shipped", "archived", "closed", "won't fix", "wontfix"],
};

function coerceFilters(raw: unknown): SystemFilters {
  if (!raw || typeof raw !== "object") return {};
  return raw as SystemFilters;
}

function toArr<T>(v: T | T[] | undefined): T[] {
  if (v === undefined || v === null) return [];
  return Array.isArray(v) ? v : [v];
}

// Build a PostgREST .or() fragment that matches any of the given values via
// case-insensitive substring (ilike with leading/trailing %). Empty list
// returns null so the caller can skip applying it.
function ilikeAnyFragment(field: string, values: string[]): string | null {
  const cleaned = values.map((v) => String(v).replace(/[,()]/g, " ").trim()).filter(Boolean);
  if (cleaned.length === 0) return null;
  return cleaned.map((v) => `${field}.ilike.*${v}*`).join(",");
}

// Apply structured filters to a Supabase query builder. Returns the modified
// query. The `field map` lets each adapter rename common keys (e.g. Linear's
// "assignee" → assignee_name column, Productboard's → owner_name).
function applySystemFilters(
  q: any,
  f: SystemFilters,
  systemKey: keyof typeof TERMINAL_STATES,
  fields: { status: string; priority?: string; assignee?: string; team?: string; text: string },
) {
  const statusValues = toArr(f.status).map(String);
  const excludeStatusValues = toArr(f.exclude_status).map(String);
  const priorityValues = toArr(f.priority).map((v) => String(v));

  // Status (positive)
  if (statusValues.length > 0) {
    const frag = ilikeAnyFragment(fields.status, statusValues);
    if (frag) q = q.or(frag);
  } else if (!f.include_closed) {
    // Default-to-open: exclude terminal states for this system.
    for (const term of TERMINAL_STATES[systemKey]) {
      q = q.not(fields.status, "ilike", `%${term}%`);
    }
  }

  // Status (explicit exclusions, applied on top of either branch above)
  for (const ex of excludeStatusValues) {
    q = q.not(fields.status, "ilike", `%${ex}%`);
  }

  // Priority — Linear stores priority as INTEGER 0-4; the others as text.
  if (priorityValues.length > 0 && fields.priority) {
    if (systemKey === "linear") {
      const ints = priorityValues
        .map((v) => Number(v))
        .filter((n) => Number.isFinite(n));
      if (ints.length === 1) q = q.eq(fields.priority, ints[0]);
      else if (ints.length > 1) q = q.in(fields.priority, ints);
    } else {
      const frag = ilikeAnyFragment(fields.priority, priorityValues);
      if (frag) q = q.or(frag);
    }
  }

  if (f.assignee && fields.assignee) {
    q = q.ilike(fields.assignee, `%${f.assignee}%`);
  }
  if (f.team && fields.team) {
    q = q.ilike(fields.team, `%${f.team}%`);
  }
  if (f.text) {
    q = q.ilike(fields.text, `%${f.text}%`);
  }
  return q;
}

function pickLimit(f: SystemFilters, fallback = 50): number {
  const n = Number(f.limit);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(n, 100);
}

// Auto-route HubSpot queries to the right hub when the LLM didn't pass one.
// Service-hub keywords win over Sales-hub keywords; Sales is the default.
function inferHubspotHub(query: string, explicit?: string): "sales" | "service" | "marketing" {
  const e = (explicit ?? "").toLowerCase();
  if (e === "sales" || e === "service" || e === "marketing") return e as any;
  const q = query.toLowerCase();
  if (/\b(ticket|tickets|case|cases|escalat|sla|csat|service hub|support|on fire)\b/.test(q)) return "service";
  if (/\b(campaign|email campaign|marketing email|nurture|workflow|broadcast|sendgrid)\b/.test(q)) return "marketing";
  return "sales";
}

async function executeQuerySystems(
  args: Record<string, unknown>,
  ctx: ToolCtx,
): Promise<unknown> {
  const system = String(args.system ?? "").toLowerCase();
  const query = String(args.query ?? "");
  const filters = coerceFilters(args.filters);
  const explicitHub = typeof args.hub === "string" ? args.hub : undefined;
  // Free-text from `query` is treated as a `text` filter when the dedicated
  // structured filter wasn't supplied. Keeps behaviour backward-compatible
  // for prompts that fall back to the legacy single-string form.
  if (!filters.text && query.trim() && query.trim().length < 60) {
    filters.text = query.trim();
  }

  if (system === "hubspot") {
    if (!ctx.productId) throw new Error("No active workspace — cannot query HubSpot.");
    const hub = inferHubspotHub(query, explicitHub);

    // ── Service hub → query hubspot_tickets directly ────────────────────────
    // Mirrors the Linear/Jira/Canny pattern: direct service-role table read
    // with the shared SystemFilters envelope and default-to-open exclusions.
    // Fixes the long-standing bug where a CS user asking "show me open
    // tickets" would still get routed to hubspot_deals via the Sales-hub
    // NL parser.
    if (hub === "service") {
      // Resolve integration so we only return this workspace's tickets.
      const { data: integration } = await (ctx.supabase as any)
        .from("integrations")
        .select("id")
        .eq("product_id", ctx.productId)
        .eq("integration_type", "hubspot")
        .maybeSingle();
      if (!integration) throw new Error("HubSpot integration not connected.");

      let q = (ctx.supabase as any)
        .from("hubspot_tickets")
        .select(
          "id, hubspot_id, subject, content, pipeline_label, pipeline_stage_label, priority, category, owner_name, company_name, create_date, closed_date, last_modified_date",
        )
        .eq("integration_id", integration.id);

      // Service-hub uses the same envelope but maps onto Service columns.
      // We use a synthetic "hubspot_service" key for the terminal-states
      // exclusion list so it doesn't collide with Sales-hub semantics.
      // Closed tickets typically have pipeline_stage_label like "Closed"
      // / "Resolved"; closed_date is also non-null.
      const ticketTerminals = ["closed", "resolved", "spam"];
      const statusValues = toArr(filters.status).map(String);
      const excludeStatusValues = toArr(filters.exclude_status).map(String);
      if (statusValues.length > 0) {
        const frag = ilikeAnyFragment("pipeline_stage_label", statusValues);
        if (frag) q = q.or(frag);
      } else if (!filters.include_closed) {
        for (const t of ticketTerminals) {
          q = q.not("pipeline_stage_label", "ilike", `%${t}%`);
        }
        // Belt-and-braces: closed_date IS NULL for open tickets
        q = q.is("closed_date", null);
      }
      for (const ex of excludeStatusValues) {
        q = q.not("pipeline_stage_label", "ilike", `%${ex}%`);
      }
      const priorityValues = toArr(filters.priority).map((v) => String(v));
      if (priorityValues.length > 0) {
        const frag = ilikeAnyFragment("priority", priorityValues);
        if (frag) q = q.or(frag);
      }
      if (filters.assignee) q = q.ilike("owner_name", `%${filters.assignee}%`);
      if (filters.text)     q = q.ilike("subject",   `%${filters.text}%`);

      q = q.order("last_modified_date", { ascending: false }).limit(pickLimit(filters));
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return { rows: data ?? [], hub: "service" };
    }

    // ── Sales hub → existing hubspot-nl-query NL parser ─────────────────────
    // Direct fetch with the service role key in the Authorization header.
    // supabase.functions.invoke() from a service-role client doesn't
    // consistently bypass the platform's verify_jwt check in the edge-
    // function runtime — switching to the explicit-fetch pattern used by
    // star-executor avoids the 401 we were seeing.
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const res = await fetch(`${supabaseUrl}/functions/v1/hubspot-nl-query`, {
      method: "POST",
      headers: internalHeaders(),
      body: JSON.stringify({
        product_id: ctx.productId,
        hub,
        prompt: query,
        preview: true,
      }),
    });
    const bodyText = await res.text();
    let data: any;
    try {
      data = bodyText ? JSON.parse(bodyText) : {};
    } catch {
      data = { raw: bodyText };
    }
    if (!res.ok) {
      const msg = data?.error ?? data?.message ?? `hubspot-nl-query returned ${res.status}`;
      throw new Error(msg);
    }
    if (data?.error) throw new Error(String(data.error));
    return data;
  }

  if (system === "linear") {
    // Schema (migrations/20250719204754_create_linear_integration_tables.sql):
    // linear_id, number, title, status (TEXT), priority (INT 0-4), assignee_name,
    // team_id, project_id, release_id, labels TEXT[], url, linear_updated_at.
    // The previous column list (identifier / state_name / priority_label /
    // team_key) did not exist — the query was returning 400s for any prompt
    // that actually got far enough to hit Linear.
    let q = (ctx.supabase as any)
      .from("linear_issues")
      .select(
        "id, linear_id, number, title, status, priority, assignee_name, team_id, project_id, release_id, url, linear_updated_at",
      );
    q = applySystemFilters(q, filters, "linear", {
      status: "status",
      priority: "priority",
      assignee: "assignee_name",
      team: "team_id",
      text: "title",
    });
    q = q
      .order(filters.order_by === "priority_desc" ? "priority" : "linear_updated_at", { ascending: false })
      .limit(pickLimit(filters));
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return { rows: data ?? [] };
  }

  if (system === "productboard") {
    if (!ctx.userId) throw new Error("Not signed in — cannot query Productboard.");
    const { data: integrations } = await (ctx.supabase as any).rpc(
      "get_integrations_for_product",
      { p_user_id: ctx.userId, p_product_id: ctx.productId ?? null },
    );
    const pbInt = ((integrations as any[]) ?? []).find(
      (i: any) => i.integration_type === "productboard",
    );
    if (!pbInt) throw new Error("No Productboard integration connected.");
    const { data, error } = await (ctx.supabase as any).rpc(
      "get_productboard_features_for_integration",
      { p_user_id: ctx.userId, p_integration_id: pbInt.id },
    );
    if (error) throw new Error(error.message);
    // Productboard goes through an RPC with no filter parameters, so we apply
    // the structured filters in TypeScript over the returned rows. Workspace
    // feature counts are small (typically < 500), so this is fine.
    let rows = ((data as any[]) ?? []) as any[];
    const statusValues = toArr(filters.status).map((v) => String(v).toLowerCase());
    const excludeStatus = toArr(filters.exclude_status).map((v) => String(v).toLowerCase());
    const priorityValues = toArr(filters.priority).map((v) => String(v).toLowerCase());
    const lcContains = (haystack: unknown, needle: string) =>
      String(haystack ?? "").toLowerCase().includes(needle);
    rows = rows.filter((r) => {
      if (statusValues.length > 0) {
        if (!statusValues.some((s) => lcContains(r.status, s))) return false;
      } else if (!filters.include_closed) {
        if (TERMINAL_STATES.productboard.some((t) => lcContains(r.status, t))) return false;
      }
      if (excludeStatus.length > 0 && excludeStatus.some((s) => lcContains(r.status, s))) return false;
      if (priorityValues.length > 0 && !priorityValues.some((p) => lcContains(r.priority, p))) return false;
      if (filters.assignee && !lcContains(r.owner_name, filters.assignee.toLowerCase())) return false;
      if (filters.text && !lcContains(r.name, filters.text.toLowerCase())) return false;
      return true;
    });
    rows.sort((a, b) => {
      const ad = String(a.productboard_updated_at ?? a.updated_at ?? "");
      const bd = String(b.productboard_updated_at ?? b.updated_at ?? "");
      return bd.localeCompare(ad);
    });
    return { rows: rows.slice(0, pickLimit(filters)) };
  }

  if (system === "jira") {
    let q = (ctx.supabase as any)
      .from("jira_stories")
      .select("id, jira_story_key, summary, status, priority, board_id, epic_id, synced_at");
    q = applySystemFilters(q, filters, "jira", {
      status: "status",
      priority: "priority",
      text: "summary",
    });
    q = q.order("synced_at", { ascending: false }).limit(pickLimit(filters));
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return { rows: data ?? [] };
  }

  if (system === "canny") {
    let q = (ctx.supabase as any)
      .from("canny_posts")
      .select("id, canny_id, title, details, status, score, comment_count, author_name, url, board_id, canny_created_at");
    q = applySystemFilters(q, filters, "canny", {
      status: "status",
      text: "title",
    });
    // Canny's natural sort is by upvote score for "what do customers want most";
    // updated_at otherwise.
    const orderCol = filters.order_by === "score_desc" ? "score" : "updated_at";
    q = q.order(orderCol, { ascending: false }).limit(pickLimit(filters));
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return { rows: data ?? [] };
  }

  throw new Error(`Unknown system: ${args.system}`);
}

// ── Provider failover (matches Phase 3 pattern) ────────────────────────────
// Tier ranking refreshed now that Claude is live via the Lovable gateway.
// Opus 4.7 sits in the smart tier; Haiku 4.5 in fast.
function tierOf(model: string): "fast" | "balanced" | "smart" {
  const s = model.toLowerCase();
  if (s.includes("haiku") || s.includes("flash") || s.includes("nano") || s.includes("mini")) return "fast";
  if (s.includes("opus") || (s.includes("gpt-5") && !s.includes("mini") && !s.includes("nano"))) return "smart";
  return "balanced";
}
const FALLBACK_BY_TIER: Record<"fast" | "balanced" | "smart", string[]> = {
  fast:     ["google/gemini-2.5-flash", "openai/gpt-5-mini",     "anthropic/claude-haiku-4-5-20251001"],
  balanced: ["google/gemini-2.5-pro",   "openai/gpt-5-mini",     "anthropic/claude-sonnet-4-6"],
  smart:    ["anthropic/claude-opus-4-7", "openai/gpt-5",        "google/gemini-2.5-pro"],
};

async function callLLM(
  primaryModel: string,
  conversation: Array<Record<string, unknown>>,
  tools: unknown[],
  apiKey: string,
): Promise<{ data: any; modelUsed: string }> {
  const chain = [
    primaryModel,
    ...FALLBACK_BY_TIER[tierOf(primaryModel)].filter((m) => m !== primaryModel),
  ];
  let lastStatus = 0;
  let lastText = "";
  for (const model of chain) {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages: conversation, tools }),
    });
    if (res.ok) {
      const data = await res.json();
      return { data, modelUsed: model };
    }
    lastStatus = res.status;
    lastText = await res.text().catch(() => "");
    if (res.status !== 429 && res.status < 500) break;
  }
  throw new Error(`AI gateway all-providers failure (${lastStatus}): ${lastText.slice(0, 200)}`);
}

// ── Phase 9 semantic cache ────────────────────────────────────────────────
// Best-effort: any failure in the cache layer falls through to the normal
// agent loop so cache issues never take the chat down.
const CACHE_SIMILARITY_THRESHOLD = 0.95;
const CACHE_MIN_RESPONSE_CHARS = 80;

async function embedSingle(text: string): Promise<number[] | null> {
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const res = await fetch(`${supabaseUrl}/functions/v1/embed-text`, {
      method: "POST",
      headers: internalHeaders(),
      body: JSON.stringify({ text }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const emb = (data.embeddings as number[][])?.[0];
    return emb ?? null;
  } catch {
    return null;
  }
}

async function lookupCache(
  supabase: any,
  organizationId: string,
  embedding: number[],
): Promise<{ id: string; response_text: string; model_used: string | null } | null> {
  try {
    const { data, error } = await (supabase as any).rpc("match_chat_cache", {
      p_organization_id: organizationId,
      p_query_embedding: embedding,
      p_threshold: CACHE_SIMILARITY_THRESHOLD,
    });
    if (error) return null;
    const row = (data as any[])?.[0];
    if (!row) return null;
    return {
      id: row.id,
      response_text: row.response_text,
      model_used: row.model_used ?? null,
    };
  } catch {
    return null;
  }
}

async function recordCacheHit(
  supabase: any,
  cacheId: string,
): Promise<void> {
  try {
    await (supabase as any).rpc("record_chat_cache_hit", { p_id: cacheId });
  } catch { /* best-effort */ }
}

async function writeCache(
  supabase: any,
  organizationId: string,
  queryText: string,
  embedding: number[],
  responseText: string,
  modelUsed: string,
): Promise<void> {
  try {
    await (supabase as any).from("chat_query_cache").insert({
      organization_id: organizationId,
      query_text: queryText.slice(0, 2000),
      query_embedding: embedding,
      response_text: responseText.slice(0, 20_000),
      model_used: modelUsed,
    });
  } catch { /* best-effort */ }
}

// ── Attachment text extraction ──────────────────────────────────────────────
// Server-side text extraction for binary attachments uploaded by the user
// for a single chat turn (not persisted across messages).

const MAX_EXTRACTED_CHARS = 30_000;

function base64ToUint8Array(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function extractTextFromBinary(
  base64: string,
  mimeType: string,
  filename: string,
): Promise<string> {
  const lowerMime = (mimeType || "").toLowerCase();
  const lowerName = (filename || "").toLowerCase();
  const isPdf = lowerMime.includes("pdf") || lowerName.endsWith(".pdf");
  const isDocx =
    lowerMime.includes("officedocument.wordprocessingml") ||
    lowerName.endsWith(".docx");
  const isXlsx =
    lowerMime.includes("spreadsheetml") ||
    lowerMime.includes("ms-excel") ||
    lowerName.endsWith(".xlsx") ||
    lowerName.endsWith(".xls");

  try {
    const bytes = base64ToUint8Array(base64);
    if (isPdf) {
      // pdf-parse expects a Node Buffer-like input; the esm.sh build bundles
      // a polyfill so passing the Uint8Array directly works.
      const mod: any = await import("https://esm.sh/pdf-parse@1.1.1?bundle");
      const pdfParse = mod.default ?? mod;
      const result = await pdfParse(bytes);
      return String(result?.text ?? "").slice(0, MAX_EXTRACTED_CHARS);
    }
    if (isDocx) {
      const mod: any = await import("https://esm.sh/mammoth@1.7.2?bundle");
      const mammoth = mod.default ?? mod;
      const result = await mammoth.extractRawText({ arrayBuffer: bytes.buffer });
      return String(result?.value ?? "").slice(0, MAX_EXTRACTED_CHARS);
    }
    if (isXlsx) {
      const xlsx: any = await import("https://esm.sh/xlsx@0.18.5");
      const wb = xlsx.read(bytes, { type: "array" });
      const sheets: string[] = [];
      for (const name of wb.SheetNames as string[]) {
        const csv = xlsx.utils.sheet_to_csv(wb.Sheets[name]);
        sheets.push(`# Sheet: ${name}\n${csv}`);
      }
      return sheets.join("\n\n").slice(0, MAX_EXTRACTED_CHARS);
    }
  } catch (err) {
    console.error(`extractTextFromBinary failed for ${filename}:`, err);
    return `[Could not parse ${filename}]`;
  }
  return `[Unsupported binary type for ${filename} (${mimeType})]`;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const {
      messages,
      model,
      canvas_context,
      parsed_entities,
      schema_registry,
      active_integrations,
      product_id,
      user_id,
      organization_id,
      session_id,
      workspace_preferences,
      member_persona,
      attachments,
    } = await req.json() as {
      messages: Array<{ role: string; content: unknown }>;
      model?: string;
      canvas_context?: any;
      parsed_entities?: any;
      schema_registry?: any[];
      active_integrations?: string[];
      product_id?: string | null;
      user_id?: string | null;
      organization_id?: string | null;
      session_id?: string | null;
      workspace_preferences?: Record<string, unknown> | null;
      member_persona?: string | null;
      attachments?: Array<{
        kind: "text" | "image" | "binary";
        filename: string;
        mimeType: string;
        text?: string;
        dataUrl?: string;
        base64?: string;
      }>;
    };
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );
    const toolCtx: ToolCtx = {
      supabase,
      productId: (product_id as string | null) ?? null,
      userId: (user_id as string | null) ?? null,
      organizationId: (organization_id as string | null) ?? null,
      sessionId: (session_id as string | null) ?? null,
    };

    const selectedModel = model || "google/gemini-3-flash-preview";

    // Build system messages
    const systemMessages: { role: string; content: string }[] = [
      { role: "system", content: SYSTEM_PROMPT },
    ];

    // Inject active integration state for zero-redundancy inference + the
    // pre-flight gating rule. The list is the SOLE source of truth for
    // which systems the user can query right now — if the question implies
    // a system that isn't here, the assistant must NOT call query_systems
    // for it (which would error out anyway), but instead surface a
    // "Connect <System>" choice panel so the user has a path forward.
    if (active_integrations && active_integrations.length > 0) {
      systemMessages.push({
        role: "system",
        content: `ACTIVE INTEGRATIONS for this workspace: [${active_integrations.join(", ")}].\n\nCRITICAL — apply BEFORE every query_systems / propose_update call:\n1. Single Source Rule: when the user's intent maps to a category (CRM, issue tracker, messaging, etc.) and exactly one integration in that category is in this list, use it automatically without asking.\n2. Pre-flight gate: if the question implies a system NOT in this list, do NOT call the tool. Emit render_choice_panel with one option per missing system, prompt = "Connect <System> in Integrations" — never fabricate data for a missing system.\n3. Cross-system: if the question requires data from 2+ systems and any of them are missing, gate first — only proceed once everything required is connected.`,
      });
    } else {
      // Empty integrations is a signal worth surfacing — the assistant
      // can still answer strategy/playbook questions but can't query data.
      systemMessages.push({
        role: "system",
        content: `ACTIVE INTEGRATIONS for this workspace: [] (none connected yet).\n\nThe user has no data sources connected. Don't call query_systems or propose_update — those will fail. For ANY data-question, emit render_choice_panel listing the systems most relevant to the question (e.g. for sales questions: HubSpot, Salesforce, Pipedrive) so the user can connect one. Strategy / playbook / how-to questions can still be answered from your training.`,
      });
    }

    // Inject workspace defaults — currency, FY, default tool per category.
    // Compact (≤50 tokens) so it doesn't crowd the prompt.
    const prefBlock = preferencesBlock(workspace_preferences);
    if (prefBlock) systemMessages.push({ role: "system", content: prefBlock });

    // Inject persona-specific vocabulary so ambiguous questions like
    // "tickets" / "pipeline" / "feedback" resolve to the right tool/system
    // for the user's job function. See PERSONA_BLOCKS at top of file.
    const persBlock = personaBlock(member_persona);
    if (persBlock) systemMessages.push({ role: "system", content: persBlock });

    // Response-style guidance — applies to every answer regardless of persona.
    // The chat now renders markdown tables with a Copy button via remark-gfm,
    // so tables are no longer ugly walls of pipes. But for short list-shaped
    // answers (≤ ~15 rows of ≤ 3 fields) a bulleted list reads better than a
    // table, so we nudge that default. The conversational opener ("Of
    // course," / "Here's…") matches the pattern shown in the QA reference
    // image and stops answers feeling like raw SQL output.
    systemMessages.push({
      role: "system",
      content: `RESPONSE STYLE — applies to every assistant answer.

CRITICAL — The opener is NOT the answer.
"I found 22 deals due to close in May." is a HEADER. You MUST follow it with the actual rows. An answer that stops at the header is wrong; the user cannot see the tool-call result table — they only see what you write. Render the data every time.

Structure of every data answer:
1. **Opener (one sentence, mandatory)**: state what you found and the total — "I found N deals due to close in May, total £X." / "Of course — here are the top 5 escalated tickets." No markdown headings, no preamble like "Here is the data you requested:". Do NOT repeat the user's question.
2. **Data block (mandatory whenever the tool returned rows)**: render every row from the tool result. Pick ONE format:
   - **Bulleted list** ONLY when the tool returned ≤ 5 rows AND ≤ 3 fields per row. Each row: \`- **<primary identifier>**: <secondary value>\` (e.g. \`- **Argyll & Bute Council – New Deal – CX**: £23,888 (Closes 2026-05-23)\`). Optionally a third inline field in parentheses.
   - **Markdown pipe table** for everything else — i.e. > 5 rows OR ≥ 4 fields per row. Always include a header row. The chat renderer turns these into a proper card with a Copy button styled like the Members table (clean header row, hover state on rows). For deal/ticket/issue lists with attributes (stage, amount, close date, owner, etc.) **always use a table** even if you only have 6-10 rows — comparing across rows is easier in a table than a bulleted list.
3. Never truncate "for brevity". If the tool returned 22 rows, show all 22.
4. Keep numeric formatting consistent with the workspace base currency (no mixing GBP and USD in one answer). Format dates as YYYY-MM-DD.

Worked example — user asked "Which deals are due to close in May in HubSpot Sales", tool returned 22 rows:

I found 22 deals due to close in May, total £434,188.

| Deal | Stage | Amount | Close date |
|---|---|---|---|
| North Lanarkshire Council – CT Pro | Demo | £28,000 | 2026-05-29 |
| Edinburgh – CX – Scottish TSMs | Contracting | £16,500 | 2026-05-31 |
…(all 22 rows, no truncation)…

That table is what the user sees as their answer. The opener alone is not enough.`,
    });

    // Inject schema registry for programmatic node resolution
    if (schema_registry && schema_registry.length > 0) {
      systemMessages.push({
        role: "system",
        content: `NODE SCHEMA REGISTRY (available node types):\n${JSON.stringify(schema_registry)}`,
      });
    }

    if (canvas_context?.nodes?.length > 0) {
      const canvasSummary = canvas_context.nodes.map((n: any) =>
        `- ${n.id} (${n.type}): ${n.data?.label || 'unlabeled'} at (${n.position?.x}, ${n.position?.y})`
      ).join('\n');
      const edgeSummary = (canvas_context.edges || []).map((e: any) =>
        `- ${e.source} → ${e.target}`
      ).join('\n');
      systemMessages.push({
        role: "system",
        content: `Current canvas state:\nNodes:\n${canvasSummary}\nEdges:\n${edgeSummary}\n\nWhen the user asks to modify the flow, use the update_flow tool with incremental changes referencing existing node IDs.`,
      });
    }

    // Include parsed entities from semantic highlighting
    if (parsed_entities) {
      const entitiesContext = Object.entries(parsed_entities)
        .filter(([_, values]) => (values as string[]).length > 0)
        .map(([role, values]) => `${role}: ${(values as string[]).join(', ')}`)
        .join('\n');
      if (entitiesContext) {
        systemMessages.push({
          role: "system",
          content: `The user's prompt references these entities (pre-parsed from semantic highlighting):\n${entitiesContext}\n\nUse these to inform which systems and actions to include in the generated flow.`,
        });
      }
    }

    // ── Attachments for this turn ────────────────────────────────────────
    // Text + extracted-binary content goes into a system message that's
    // scoped to this single turn. Images are forwarded as multimodal parts
    // attached to the last user message.
    const imageContentParts: Array<{ type: "image_url"; image_url: { url: string } }> = [];
    if (attachments && attachments.length > 0) {
      const textBlocks: string[] = [];
      for (const att of attachments) {
        if (att.kind === "image" && att.dataUrl) {
          imageContentParts.push({ type: "image_url", image_url: { url: att.dataUrl } });
        } else if (att.kind === "text" && att.text) {
          textBlocks.push(`── ${att.filename} (${att.mimeType}) ──\n${att.text}`);
        } else if (att.kind === "binary" && att.base64) {
          const extracted = await extractTextFromBinary(att.base64, att.mimeType, att.filename);
          textBlocks.push(`── ${att.filename} (${att.mimeType}) ──\n${extracted}`);
        }
      }
      if (textBlocks.length > 0) {
        systemMessages.push({
          role: "system",
          content: `USER ATTACHMENTS for this turn (use this content to inform your answer; do not assume the user can see this raw text):\n\n${textBlocks.join("\n\n")}`,
        });
      }
    }

    const tools = [
      {
        type: "function",
        function: {
          name: "generate_flow",
          description: "Generate a complete visual agent workflow with nodes and edges. Use this when creating a NEW workflow from scratch.",
          parameters: {
            type: "object",
            properties: {
              agent_name: {
                type: "string",
                description: "A concise name for the agent (2-5 words)",
              },
              agent_description: {
                type: "string",
                description: "A one-sentence description of what the agent does",
              },
              nodes: {
                type: "array",
                description: "Array of ReactFlow nodes",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    type: {
                      type: "string",
                      enum: [
                        "triggerNode", "dataSourceNode", "thinkNode",
                        "gatekeeperNode", "deliveryNode", "assetNode",
                        "conditionsNode", "routerNode", "aggregatorNode",
                        "loopNode", "delayNode", "dataFormatterNode",
                        "systemUpdateNode", "endNode",
                      ],
                    },
                    position: {
                      type: "object",
                      properties: {
                        x: { type: "number" },
                        y: { type: "number" },
                      },
                      required: ["x", "y"],
                    },
                    data: { type: "object" },
                  },
                  required: ["id", "type", "position", "data"],
                },
              },
              edges: {
                type: "array",
                description: "Array of ReactFlow edges connecting nodes",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    source: { type: "string" },
                    target: { type: "string" },
                    sourceHandle: { type: "string", description: "Optional React Flow source handle id" },
                    targetHandle: { type: "string", description: "Target handle id. REQUIRED when the target is an aggregatorNode — use 'target-0', 'target-1', 'target-2', … to distribute each upstream source onto its own row. Never connect multiple sources to the same targetHandle." },
                    animated: { type: "boolean" },
                  },
                  required: ["id", "source", "target"],
                },
              },
            },
            required: ["agent_name", "agent_description", "nodes", "edges"],
          },
        },
      },
      {
        type: "function",
        function: {
          name: "update_flow",
          description: "Make incremental changes to the existing workflow on the canvas. Use this when the user wants to add, remove, or modify specific nodes/edges rather than rebuilding the entire flow.",
          parameters: {
            type: "object",
            properties: {
              agent_name: { type: "string", description: "Updated agent name (optional)" },
              agent_description: { type: "string", description: "Updated description (optional)" },
              add_nodes: {
                type: "array",
                description: "New nodes to add to the canvas",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    type: { type: "string" },
                    position: {
                      type: "object",
                      properties: { x: { type: "number" }, y: { type: "number" } },
                      required: ["x", "y"],
                    },
                    data: { type: "object" },
                  },
                  required: ["id", "type", "position", "data"],
                },
              },
              add_edges: {
                type: "array",
                description: "New edges to add",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    source: { type: "string" },
                    target: { type: "string" },
                    sourceHandle: { type: "string", description: "Optional React Flow source handle id" },
                    targetHandle: { type: "string", description: "Target handle id. REQUIRED when the target is an aggregatorNode — use 'target-0', 'target-1', 'target-2', … so each upstream source lands on its own aggregator row." },
                    animated: { type: "boolean" },
                  },
                  required: ["id", "source", "target"],
                },
              },
              remove_node_ids: {
                type: "array",
                description: "IDs of nodes to remove (edges connected to them are also removed)",
                items: { type: "string" },
              },
              update_nodes: {
                type: "array",
                description: "Existing nodes to update (merge data)",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    position: {
                      type: "object",
                      properties: { x: { type: "number" }, y: { type: "number" } },
                    },
                    data: { type: "object" },
                  },
                  required: ["id"],
                },
              },
            },
          },
        },
      },
      {
        type: "function",
        function: {
          name: "generate_document",
          description: "Generate a document or content piece (release notes, battle cards, briefs, reports). Use this when the user asks for content generation rather than a workflow.",
          parameters: {
            type: "object",
            properties: {
              title: {
                type: "string",
                description: "Document title",
              },
              content: {
                type: "string",
                description: "Full document content in Markdown format",
              },
            },
            required: ["title", "content"],
          },
        },
      },
      {
        type: "function",
        function: {
          name: "query_knowledge",
          description: "Retrieve relevant chunks from the workspace's internal knowledge base — ingested docs, strategy memos, GTM playbooks, customer narratives, meeting notes, etc. Use this BEFORE answering any question about internal company context (ICP position, product strategy, team practices, past customer decisions) so your answer is grounded in real internal material instead of general guesses. Returns up to top_k chunks with similarity scores.",
          parameters: {
            type: "object",
            properties: {
              query: {
                type: "string",
                description: "Natural-language question to retrieve against. This is passed through an embedding model, so phrasing close to how internal docs are written yields better results.",
              },
              top_k: {
                type: "number",
                description: "How many chunks to return. Default 5. Raise to 8-10 only for broad synthesis questions; keep at 3-5 for focused questions.",
              },
            },
            required: ["query"],
          },
        },
      },
      {
        type: "function",
        function: {
          name: "query_systems",
          description: "Read data from a connected system (HubSpot, Linear, Productboard, Jira, or Canny) to answer an analytical question. The result is rendered as an inline table card (or a rich single-row EntityDetailCard when exactly one record is returned). Only use for READ operations — never use this to write data.\n\nDEFAULT-TO-OPEN: For Linear / Productboard / Jira / Canny, the dispatcher excludes terminal states (Done / Cancelled / Released / Closed / Complete) UNLESS you explicitly set `filters.status` or `filters.include_closed = true`. So 'open Linear bugs' should be called WITHOUT a status filter; 'all Linear issues including done' must set `filters.include_closed = true`. HubSpot has the same default-to-open behaviour — see hubspot-nl-query system prompt.",
          parameters: {
            type: "object",
            properties: {
              system: {
                type: "string",
                enum: ["hubspot", "linear", "productboard", "jira", "canny"],
                description: "Which system to query.",
              },
              hub: {
                type: "string",
                enum: ["sales", "service", "marketing"],
                description: "HubSpot only — which HubSpot product to query. 'sales' (default) queries hubspot_deals via the NL parser. 'service' queries hubspot_tickets directly using the structured filters envelope (default-to-open exclusions on closed/resolved/spam). Set 'service' for ticket / case / escalation / SLA / support questions; otherwise omit. Auto-inferred from the prompt when omitted.",
              },
              query: {
                type: "string",
                description: "Natural-language description of what you want (e.g. 'deals closing in May', 'high-priority open issues for the growth team'). For HubSpot Sales this is parsed by the hubspot-nl-query function. For HubSpot Service and other systems, used only as a fallback text-substring filter — prefer populating `filters` with the structured fields below.",
              },
              filters: {
                type: "object",
                description: "Structured filters applied to Linear / Productboard / Jira / Canny. Ignored by HubSpot (which uses its own NL parser). All fields optional.",
                properties: {
                  status: {
                    description: "Explicit status match (case-insensitive substring). String or array. Examples — Linear: 'In Progress', ['Backlog','Todo']. Jira: 'In Review'. Canny: ['open','planned','in-progress']. Productboard: 'planned'.",
                    oneOf: [
                      { type: "string" },
                      { type: "array", items: { type: "string" } },
                    ],
                  },
                  exclude_status: {
                    type: "array",
                    items: { type: "string" },
                    description: "Status values to exclude (case-insensitive substring). Applied IN ADDITION to the default terminal-state exclusions.",
                  },
                  priority: {
                    description: "Linear stores priority as INTEGER 0=No priority, 1=Urgent, 2=High, 3=Medium, 4=Low — pass numbers. Jira / Productboard / Canny use strings (e.g. 'High', 'P1'). Pass a single value or an array.",
                    oneOf: [
                      { type: "string" },
                      { type: "number" },
                      { type: "array", items: { oneOf: [{ type: "string" }, { type: "number" }] } },
                    ],
                  },
                  assignee: {
                    type: "string",
                    description: "Substring match on assignee name (Linear) or owner name (Productboard).",
                  },
                  team: {
                    type: "string",
                    description: "Linear only — substring match on team_id.",
                  },
                  text: {
                    type: "string",
                    description: "Substring match on title (Linear / Canny / Productboard) or summary (Jira).",
                  },
                  include_closed: {
                    type: "boolean",
                    description: "Set true to disable the default exclusion of terminal states (Done / Cancelled / Released / Closed / Complete).",
                  },
                  limit: {
                    type: "number",
                    description: "Max rows (1-100, default 50).",
                  },
                  order_by: {
                    type: "string",
                    enum: ["updated_desc", "priority_desc", "score_desc"],
                    description: "Result ordering. Default updated_desc. Use score_desc for Canny when the user asks for top-voted feature requests.",
                  },
                },
              },
              title: {
                type: "string",
                description: "Optional human-friendly title rendered on the result table card (e.g. 'Top 10 deals closed this quarter').",
              },
            },
            required: ["system", "query"],
          },
        },
      },
      {
        type: "function",
        function: {
          name: "propose_update",
          description: "Propose a WRITE operation on a connected system. This surfaces an inline Confirm/Reject card in the chat — the write does NOT fire until the user approves. Always prefer this over any direct mutation and NEVER skip the approval step. Only HubSpot, Productboard, Linear, Jira and Canny are supported targets. If the user asks to write to any other system, politely say that system isn't yet supported for writes.",
          parameters: {
            type: "object",
            properties: {
              system: {
                type: "string",
                enum: ["hubspot", "productboard", "linear", "jira", "canny"],
                description: "Target system for the write.",
              },
              action: {
                type: "string",
                description: "Operation name. HubSpot: 'append_note' | 'update_deal' | 'update_contact'. Productboard: 'create_insight' | 'update_feature' | 'create_feature' | 'create_initiative'. Linear: 'create_issue' | 'post_comment' | 'update_issue_state'. Jira: 'create_issue' | 'add_comment' | 'update_issue_status'. Canny: 'create_post' | 'update_post' | 'add_comment'.",
              },
              summary: {
                type: "string",
                description: "One-line human-readable description of what will happen (shown on the Confirm card).",
              },
              payload: {
                type: "object",
                description: "The raw body passed to the write edge function. Use the shape expected by the chosen action — e.g. { deal_id, note } for HubSpot append_note, { team_id, title, description, priority } for Linear create_issue, { title, content } for Productboard create_insight. Include integration_id where required (Productboard + Linear).",
              },
              diff: {
                type: "array",
                description: "Optional field-by-field preview rendered on the Confirm card. Each entry: { field, before?, after }. If omitted, the card falls back to listing top-level payload keys.",
                items: {
                  type: "object",
                  properties: {
                    field: { type: "string" },
                    before: {},
                    after: {},
                  },
                  required: ["field", "after"],
                },
              },
            },
            required: ["system", "action", "summary", "payload"],
          },
        },
      },
      {
        type: "function",
        function: {
          name: "schedule_agent",
          description: "Persist AND enable a scheduled agent that will run on a cron. Use this when the user asks for something recurring: 'every Friday at 5pm', 'every morning', 'on the 1st of each month'. The user sees an inline Confirm/Reject card — the save does NOT happen until they approve. NEVER use this for one-off questions or when the user just wants a preview on the canvas (use generate_flow for that). The nodes/edges you pass become the saved canvas; the agent will execute them every time the cron fires.",
          parameters: {
            type: "object",
            properties: {
              agent_name: {
                type: "string",
                description: "Concise name for the agent (2-6 words), e.g. 'Weekly Linear Close Summary'.",
              },
              agent_description: {
                type: "string",
                description: "One-sentence description of what the agent does.",
              },
              cron: {
                type: "string",
                description: "5-field Unix cron expression in UTC: 'minute hour day-of-month month day-of-week'. Examples: '0 17 * * 5' (every Friday 5pm UTC), '0 9 * * *' (every day 9am UTC), '0 9 * * 1-5' (weekdays 9am UTC), '0 9 1 * *' (1st of every month 9am UTC).",
              },
              nodes: {
                type: "array",
                description: "Array of React Flow nodes for the canvas (same shape as generate_flow). Must start with a triggerNode of triggerType 'schedule'.",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    type: { type: "string" },
                    position: {
                      type: "object",
                      properties: { x: { type: "number" }, y: { type: "number" } },
                      required: ["x", "y"],
                    },
                    data: { type: "object" },
                  },
                  required: ["id", "type", "position", "data"],
                },
              },
              edges: {
                type: "array",
                description: "Array of React Flow edges connecting nodes.",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    source: { type: "string" },
                    target: { type: "string" },
                    sourceHandle: { type: "string" },
                    targetHandle: { type: "string" },
                    animated: { type: "boolean" },
                  },
                  required: ["id", "source", "target"],
                },
              },
              delivery_channels: {
                type: "array",
                description: "Optional list of delivery channels this agent writes to, e.g. ['slack', 'email']. Used only for the confirm card's 'Sends to' row; the actual delivery is driven by the deliveryNodes in the flow.",
                items: { type: "string" },
              },
              autonomy_level: {
                type: "string",
                enum: ["auto", "notify", "approve"],
                description: "Default 'approve' for any flow that writes to external systems; 'auto' is fine for read-only summary agents.",
              },
            },
            required: ["agent_name", "cron", "nodes", "edges"],
          },
        },
      },
      {
        type: "function",
        function: {
          name: "generate_chart",
          description:
            "Render a visualisation alongside your answer when data is best shown visually. " +
            "PREFERRED PATH after a query_systems call: pass `source` with the prior tool_call_id + " +
            "group_by + metric — the server aggregates from the actual rows deterministically. " +
            "Use the legacy `data` path ONLY when you genuinely have data that isn't from a tool result " +
            "(e.g. summarising prose). Never try to compute sums/averages yourself when a query result " +
            "exists; pass `source` and let the server compute. Examples: pipeline coverage by stage, " +
            "revenue by region, objection categories by frequency, funnel drop-off, deals-by-week.",
          parameters: {
            type: "object",
            properties: {
              kind: {
                type: "string",
                enum: ["bar", "hbar", "donut", "stacked_bar"],
                description:
                  "Chart type. 'hbar' (horizontal bars) is preferred when labels are long, 'donut' for a few (<=7) categorical slices, 'stacked_bar' when also providing source.series_by, 'bar' otherwise.",
              },
              title: {
                type: "string",
                description: "Chart title (e.g. 'Q1 Pipeline Coverage').",
              },
              subtitle: {
                type: "string",
                description:
                  "Optional one-line context shown under the title. When using `source`, prefer to leave this empty or describe the framing only — the server appends the real total + row count automatically so you don't have to (and can't) hallucinate them.",
              },
              source: {
                type: "object",
                description:
                  "Declarative aggregation referencing a prior query_systems result by tool_call_id. The server looks up that tool result in the conversation, runs group_by + metric on the actual rows, and emits the chart_card with computed numbers. ALWAYS prefer this over `data` when the chart is derived from a query result.",
                properties: {
                  tool_call_id: {
                    type: "string",
                    description:
                      "The id of the prior assistant tool_call whose tool message holds the rows to aggregate. Look at the recent conversation — assistant messages with tool_calls expose the id you should pass here.",
                  },
                  group_by: {
                    type: "string",
                    description:
                      "Column name to group rows by, OR one of the date-bucket expressions: `WEEK(col)` (ISO Monday-start), `MONTH(col)` (YYYY-MM), `DAY(col)` (YYYY-MM-DD). For 'deals closing in May' grouped by close_date use `close_date` directly; for 'deals by week' use `WEEK(close_date)`.",
                  },
                  series_by: {
                    type: "string",
                    description:
                      "Optional second-dimension column for stacked bars (e.g. `pipeline_label` to split each bar into Get vs. Grow). When set, set `kind` to 'stacked_bar'.",
                  },
                  metric: {
                    type: "object",
                    description: "What to compute per (group, series) bucket.",
                    properties: {
                      field: {
                        type: "string",
                        description:
                          "Numeric column to aggregate (e.g. `amount`). Ignored when aggregate='count'.",
                      },
                      aggregate: {
                        type: "string",
                        enum: ["sum", "count", "avg", "min", "max"],
                        description:
                          "Aggregation function. 'sum' for totals (most common with currency), 'count' for tallies, 'avg' for means, 'min'/'max' for extremes.",
                      },
                    },
                    required: ["field", "aggregate"],
                  },
                  sort_by: {
                    type: "string",
                    enum: ["label_asc", "label_desc", "value_asc", "value_desc"],
                    description:
                      "Optional sort. Defaults to label_asc (chronological for date buckets, alpha otherwise).",
                  },
                },
                required: ["tool_call_id", "group_by", "metric"],
              },
              data: {
                type: "array",
                description:
                  "Legacy ad-hoc data array. Use ONLY when the chart isn't derived from a tool result (e.g. summarising your own prose). For anything tied to a query_systems output, use `source` instead — passing `data` here means YOU are doing the arithmetic, which is the failure mode that produced fabricated charts.",
                items: {
                  type: "object",
                  properties: {
                    label: { type: "string" },
                    value: { type: "number" },
                  },
                  required: ["label", "value"],
                },
                minItems: 2,
                maxItems: 20,
              },
              valueFormat: {
                type: "string",
                enum: ["currency", "percent", "number"],
                description:
                  "How to format axis / tooltip values. 'currency' renders compact-localised in the workspace's base currency (£28K when GBP, $28K when USD, €28K when EUR — the renderer reads workspace_preferences.base_currency, so DO NOT prefix labels with currency symbols yourself); 'percent' adds %; 'number' is raw. Defaults to 'number'.",
              },
            },
            required: ["kind", "title"],
          },
        },
      },
      {
        type: "function",
        function: {
          name: "clarify_context",
          description: "Ask the user up to 5 focused clarifying questions in a SINGLE call when critical context is missing. Use sparingly — only when missing details would materially change the generated flow. Prefer batching multiple questions into one call over making sequential single-question calls.",
          parameters: {
            type: "object",
            properties: {
              question: {
                type: "string",
                description: "(Legacy single-question mode) A single plain-language question. Prefer the 'questions' array instead.",
              },
              options: {
                type: "array",
                description: "(Legacy) Options for single question mode.",
                items: { type: "string" },
              },
              questions: {
                type: "array",
                description: "Array of 1-5 clarifying questions to ask in a single batch. Each has a question string and optional selectable options.",
                items: {
                  type: "object",
                  properties: {
                    question: {
                      type: "string",
                      description: "A plain-language clarifying question.",
                    },
                    options: {
                      type: "array",
                      description: "2-5 short selectable answers if the choices are constrained. Leave empty for open-ended.",
                      items: { type: "string" },
                    },
                  },
                  required: ["question"],
                },
              },
            },
          },
        },
      },
      {
        type: "function",
        function: {
          name: "render_choice_panel",
          description: "Render a rich, tappable choice panel inline in the chat. PREFERRED over clarify_context for any constrained-answer question. Each option must include a bold `label` AND a 1-line muted `subtitle` describing the consequence. Add an option with other:true if the user might want to type a custom answer. Set multi_select:true ONLY when the user must legitimately pick multiple options.",
          parameters: {
            type: "object",
            properties: {
              title: { type: "string", description: "Bold header text (e.g. 'Which GTM motion?')." },
              subtitle: { type: "string", description: "Optional one-line muted line under the title." },
              multi_select: { type: "boolean", description: "If true, options become toggles and a Confirm button appears." },
              options: {
                type: "array",
                minItems: 2,
                maxItems: 8,
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string", description: "Stable id for this option." },
                    label: { type: "string", description: "Bold primary label." },
                    subtitle: { type: "string", description: "Muted secondary line stating the consequence/context." },
                    icon: { type: "string", description: "Optional emoji to render as the leading glyph." },
                    iconAsset: { type: "string", description: "Optional integration name (e.g. 'HubSpot', 'Linear') to render its logo." },
                    prompt: { type: "string", description: "Message text fired into the chat when this option is tapped. Defaults to the label." },
                    other: { type: "boolean", description: "If true, tapping this option locks the panel into 'awaiting input' so the next user message becomes the custom answer." },
                  },
                  required: ["id", "label"],
                },
              },
            },
            required: ["title", "options"],
          },
        },
      },
      {
        type: "function",
        function: {
          name: "suggest_chips",
          description: "Attach 2-4 contextual follow-up prompts as a horizontal chip row above the input pill. Tapping a chip fires its `prompt` (or label) as the user's next message. Use after most assistant turns. Keep labels under 5 words.",
          parameters: {
            type: "object",
            properties: {
              chips: {
                type: "array",
                minItems: 1,
                maxItems: 4,
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    label: { type: "string", description: "Short chip label (<= 5 words)." },
                    prompt: { type: "string", description: "Message fired when tapped. Defaults to label." },
                    icon: { type: "string", description: "Optional emoji glyph." },
                  },
                  required: ["id", "label"],
                },
              },
            },
            required: ["chips"],
          },
        },
      },
    ];

    // ── Phase 4 agent loop ──────────────────────────────────────────────────
    // Replaces the previous single-shot streaming call with a server-side
    // agent loop. Up to MAX_STEPS iterations of:
    //   1. Non-streaming LLM call (with Phase 3 failover baked in)
    //   2. Emit text content as synthetic SSE deltas
    //   3. Emit tool_calls as synthetic SSE deltas
    //   4. For server-executable tools (query_systems): dispatch, emit a
    //      vee.tool_result event, loop again with the result appended to the
    //      conversation.
    //   5. For client-executable tools (generate_flow, propose_update, etc.):
    //      stop the loop — the browser handles those.
    //   6. If the model returns only text, stop the loop.
    //
    // The wire format stays OpenAI-compatible for the existing client parser,
    // plus a new `vee` envelope for tool results that the client attaches to
    // matching chips.
    const MAX_STEPS = 5;
    // If the user attached images, rewrite the last user message into the
    // OpenAI multimodal `content: [{type:"text",...},{type:"image_url",...}]`
    // shape so vision-capable models actually see them.
    const messagesWithImages: Array<Record<string, unknown>> = imageContentParts.length > 0
      ? messages.map((m, i) => {
          const isLastUser = m.role === "user" && i === messages.length - 1;
          if (!isLastUser) return m as unknown as Record<string, unknown>;
          const text = typeof m.content === "string" ? m.content : String(m.content ?? "");
          return {
            role: "user",
            content: [
              { type: "text", text },
              ...imageContentParts,
            ],
          };
        })
      : (messages as unknown as Array<Record<string, unknown>>);

    const conversation: Array<Record<string, unknown>> = [
      ...systemMessages,
      ...messagesWithImages,
    ];
    const encoder = new TextEncoder();
    let firstModelUsed = selectedModel;

    // ── Phase 9: semantic cache pre-check ───────────────────────────────
    // Only attempt a lookup when we have enough context to cache safely
    // (known org + a recent user message + no canvas context — caching
    // canvas-mutation flows would be dangerous because state differs).
    const lastUserMessage = (() => {
      for (let i = messages.length - 1; i >= 0; i--) {
        if ((messages[i] as any)?.role === "user") return String((messages[i] as any).content ?? "");
      }
      return "";
    })();
    const cacheEligible =
      !!toolCtx.organizationId &&
      !canvas_context?.nodes?.length &&
      lastUserMessage.trim().length >= 12;
    let queryEmbedding: number[] | null = null;
    if (cacheEligible) {
      queryEmbedding = await embedSingle(lastUserMessage);
      if (queryEmbedding && toolCtx.organizationId) {
        const hit = await lookupCache(supabase, toolCtx.organizationId, queryEmbedding);
        if (hit) {
          // Serve the cached response as synthetic SSE chunks and skip the
          // LLM entirely.
          const cacheStream = new ReadableStream({
            async start(controller) {
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({ vee: { cache_hit: { id: hit.id, model: hit.model_used } } })}\n\n`,
                ),
              );
              // Chunk by lines so the UI paints progressively, same as a
              // normal agent response.
              for (const chunk of hit.response_text.split(/(?<=\n)/)) {
                if (!chunk) continue;
                controller.enqueue(
                  encoder.encode(
                    `data: ${JSON.stringify({ choices: [{ delta: { content: chunk } }] })}\n\n`,
                  ),
                );
              }
              controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
              controller.close();
              // Record the hit out-of-band so the lookup path stays fast.
              recordCacheHit(supabase, hit.id);
            },
          });
          return new Response(cacheStream, {
            headers: {
              ...corsHeaders,
              "Content-Type": "text/event-stream",
              "X-Cache": "HIT",
              "X-Model-Used": hit.model_used ?? "",
            },
          });
        }
      }
    }

    // Track whether any tool call fires during the turn — only cache
    // responses that are pure-text (no live-data tool results).
    let anyToolCalled = false;
    const accumulatedText: string[] = [];

    const stream = new ReadableStream({
      async start(controller) {
        const emit = (obj: unknown) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
        };
        const close = () => {
          controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
          controller.close();
          // After the stream closes, write a cache entry if we produced
          // a clean text-only synthesis.
          if (
            !anyToolCalled &&
            cacheEligible &&
            queryEmbedding &&
            toolCtx.organizationId
          ) {
            const full = accumulatedText.join("").trim();
            if (full.length >= CACHE_MIN_RESPONSE_CHARS) {
              writeCache(
                supabase,
                toolCtx.organizationId,
                lastUserMessage,
                queryEmbedding,
                full,
                firstModelUsed,
              );
            }
          }
        };

        try {
          for (let step = 0; step < MAX_STEPS; step++) {
            const { data, modelUsed } = await callLLM(selectedModel, conversation, tools, LOVABLE_API_KEY);
            if (step === 0) firstModelUsed = modelUsed;

            // Subscription credit consumption — token-based pricing keyed on
            // model tier (see migration 20260518000001_chat_token_credits).
            // Charging per 1K tokens (input + output) guarantees ≥30% margin
            // regardless of conversation length or paste-in size; the flat
            // per-call model used previously could flip to a loss on long
            // outputs or huge inputs. Best-effort: a missing balance row
            // (dev) or missing usage object shouldn't break chat.
            if (toolCtx.organizationId) {
              const tier = tierOf(modelUsed);
              const ratePer1K = tier === "fast" ? 1 : tier === "balanced" ? 4 : 15;
              const inputTokens = data?.usage?.prompt_tokens ?? 0;
              const outputTokens = data?.usage?.completion_tokens ?? 0;
              const totalTokens = inputTokens + outputTokens;
              const credits = Math.max(1, Math.ceil(totalTokens / 1000) * ratePer1K);
              const provider = modelUsed.includes("/") ? modelUsed.split("/")[0] : null;
              try {
                await (supabase as any).rpc("consume_credits", {
                  p_organization_id: toolCtx.organizationId,
                  p_team_id: null,
                  p_user_id: toolCtx.userId ?? null,
                  p_action_type: "workspace_chat_ai_call",
                  p_credits_consumed: credits,
                  p_provider: provider,
                  p_model: modelUsed,
                  p_agent_id: null,
                  p_workflow_id: null,
                  p_metadata: {
                    tier,
                    step,
                    input_tokens: inputTokens,
                    output_tokens: outputTokens,
                    rate_per_1k: ratePer1K,
                    session_id: toolCtx.sessionId,
                  },
                });
                // Bump the denormalised per-session counter so My Chats can
                // show "X credits used" per thread without scanning the
                // ledger on every render. Ledger remains authoritative.
                if (toolCtx.sessionId) {
                  await (supabase as any).rpc("workspace_increment_session_credits", {
                    p_session_id: toolCtx.sessionId,
                    p_credits: credits,
                  });
                }
              } catch (err) {
                console.warn("[workspace-chat] consume_credits failed (non-fatal):", err);
              }
            }

            const msg = data?.choices?.[0]?.message ?? {};
            const content: string = msg.content ?? "";
            const toolCalls: Array<any> = msg.tool_calls ?? [];

            // 1. Emit the reasoning narration as a series of text deltas.
            if (content) {
              accumulatedText.push(content);
              // Chunk by lines so the client paints progressively.
              for (const chunk of content.split(/(?<=\n)/)) {
                if (chunk) emit({ choices: [{ delta: { content: chunk } }] });
              }
            }

            // 2. Emit tool_calls. Flag that we invoked at least one tool
            // so the post-loop cache writer knows to skip caching.
            if (toolCalls.length > 0) anyToolCalled = true;
            for (const tc of toolCalls) {
              // Announce with an id + function name (triggers the client's
              // onToolCallStart).
              emit({
                choices: [{
                  delta: {
                    tool_calls: [{
                      id: tc.id,
                      function: { name: tc.function?.name },
                    }],
                  },
                }],
              });
              // Then the arguments string (triggers onToolCallDelta).
              emit({
                choices: [{
                  delta: {
                    tool_calls: [{
                      id: tc.id,
                      function: { arguments: tc.function?.arguments ?? "" },
                    }],
                  },
                }],
              });
            }

            // 3. If model didn't request any tools, we're done.
            if (toolCalls.length === 0) {
              break;
            }

            // 4. Emit finish_reason so the client's onToolCall fires per call.
            emit({ choices: [{ finish_reason: "tool_calls" }] });

            // 5. Execute server tools + append tool_results; if any tool is
            // client-executable, end the loop and let the browser dispatch it.
            const clientTools = toolCalls.filter((tc) => !SERVER_TOOLS.has(tc.function?.name));
            const serverToolCalls = toolCalls.filter((tc) => SERVER_TOOLS.has(tc.function?.name));

            if (clientTools.length > 0) {
              // Client-side path — loop ends. The browser will render chips +
              // HITL cards / canvas updates and respond to the user as usual.
              break;
            }

            // Dispatch every server-side call, emit the results back via a
            // vee-namespaced event, and append (assistant + tool) to the
            // conversation so the next LLM turn sees the data.
            for (const tc of serverToolCalls) {
              let parsedArgs: Record<string, unknown> = {};
              try {
                parsedArgs = JSON.parse(tc.function?.arguments ?? "{}");
              } catch {
                parsedArgs = {};
              }
              let result: unknown;
              let errorMsg: string | null = null;
              try {
                if (tc.function?.name === "query_knowledge") {
                  result = await executeQueryKnowledge(parsedArgs, toolCtx);
                } else {
                  result = await executeQuerySystems(parsedArgs, toolCtx);
                }
              } catch (err) {
                errorMsg = err instanceof Error ? err.message : String(err);
                result = { error: errorMsg };
              }
              // Emit tool_result to the client so the chip flips to done
              // and the ResultTableCard is appended inline.
              emit({
                vee: {
                  tool_result: {
                    id: tc.id,
                    name: tc.function?.name,
                    args: parsedArgs,
                    result,
                    error: errorMsg,
                  },
                },
              });
              // Append to the conversation for the next LLM turn.
              conversation.push({
                role: "assistant",
                tool_calls: [tc],
              });
              conversation.push({
                role: "tool",
                tool_call_id: tc.id,
                content: JSON.stringify(result).slice(0, 8000), // cap to avoid context blowup
              });
            }
            // Loop continues — the LLM will see the tool_result(s) and either
            // call another tool or emit a synthesised final answer.
          }
        } catch (err) {
          console.error("workspace-chat agent loop error:", err);
          const msg = err instanceof Error ? err.message : String(err);
          emit({ choices: [{ delta: { content: `\n\n_Error: ${msg}_` } }] });
        } finally {
          close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        ...corsHeaders,
        "Content-Type": "text/event-stream",
        "X-Model-Used": firstModelUsed,
      },
    });
  } catch (e) {
    console.error("workspace-chat error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
