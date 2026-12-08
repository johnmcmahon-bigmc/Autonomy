/**
 * lightfield-nl-query — LLM-backed natural-language query against the
 * synced lightfield_* tables.
 *
 * POST { integration_id, object_type, brief, max_results?, lookback? }
 *   -> Parses the brief into a structured filter spec using gpt-5-mini via
 *      the Lovable gateway (same convention as vee-brief-translator).
 *   -> Executes the filter against Supabase using PostgREST operators.
 *   -> Returns rows, columns, and a human-readable summary of the applied
 *      filters so the UI can show the user what got translated.
 *
 * Per-object filterable schemas live in OBJECT_SCHEMAS below. To handle
 * enum-y fields where the user's actual values are workspace-specific
 * (opportunity stages, lifecycle stages), we pre-query distinct values
 * and feed them to the LLM so it can map "demo stage or later" to the
 * real stage names.
 *
 * Fails open: if the gateway is unavailable or returns garbage, we fall
 * back to "show 20 most recent rows" so the user still sees data and
 * can hand-filter from there.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// ── Field schema ───────────────────────────────────────────────────────────
//
// Each entry tells the LLM what it can filter on. The DB column is the
// actual lightfield_* column name; the type controls which operators the
// LLM is allowed to emit. `enumQueryColumn` (optional) means we should
// pre-query distinct values from this column and include them in the
// prompt — used for opportunity.stage, account.lifecycle_stage etc.
// `dateColumnForLookback` on the object root tells us which timestamp
// column to use when the user passes `lookback: "30d"`.

type FieldType = 'text' | 'numeric' | 'date' | 'timestamp' | 'array_text' | 'enum_text';

interface FieldSpec {
  field:         string;
  type:          FieldType;
  description:   string;
  examples?:     string[];
  enumQuery?:    boolean;
}

interface ObjectSpec {
  table:           string;
  dateColumnForLookback: string;
  /** Columns rendered as the preview table headers in the canvas modal.
   *  Kept narrow because table width is constrained — extra columns just
   *  get cut off visually. */
  displayColumns:  string[];
  /** Columns SELECTed from the table and returned to the caller. This is
   *  the full payload downstream agents see when they reference the Data
   *  Source node's output variable. Falls back to displayColumns if not
   *  provided (legacy behaviour). */
  outputColumns?:  string[];
  filterableFields: FieldSpec[];
}

const OBJECT_SCHEMAS: Record<string, ObjectSpec> = {
  accounts: {
    table:                 'lightfield_accounts',
    dateColumnForLookback: 'updated_at',
    displayColumns:        ['name', 'industry', 'arr', 'health', 'lifecycle_stage', 'owner_email'],
    outputColumns:         [
      'lightfield_id', 'name', 'domain', 'industry', 'employees', 'arr',
      'lifecycle_stage', 'health', 'risk_score',
      'owner_email', 'owner_name', 'owner_member_id',
      'tags', 'ai_summary', 'external_url', 'external_id',
      'contact_lightfield_ids', 'opportunity_lightfield_ids', 'meeting_lightfield_ids',
      'created_at', 'updated_at',
    ],
    filterableFields: [
      { field: 'name',            type: 'text',       description: 'Account name' },
      { field: 'industry',        type: 'text',       description: 'Industry vertical', examples: ['SaaS', 'Fintech', 'Cybersecurity'] },
      { field: 'employees',       type: 'numeric',    description: 'Employee count' },
      { field: 'arr',             type: 'numeric',    description: 'Annual recurring revenue, in account currency' },
      { field: 'health',          type: 'enum_text',  description: 'Account health', enumQuery: true },
      { field: 'risk_score',      type: 'numeric',    description: 'Numeric risk score (higher = more risk)' },
      { field: 'lifecycle_stage', type: 'enum_text',  description: 'Lifecycle stage', enumQuery: true },
      { field: 'owner_email',     type: 'text',       description: 'CSM / AE owner email' },
      { field: 'tags',            type: 'array_text', description: 'User-defined tags' },
    ],
  },
  contacts: {
    table:                 'lightfield_contacts',
    dateColumnForLookback: 'updated_at',
    displayColumns:        ['first_name', 'last_name', 'email', 'role', 'seniority', 'last_meeting_at'],
    outputColumns:         [
      'lightfield_id', 'email', 'first_name', 'last_name',
      'role', 'seniority', 'buying_committee_role',
      'account_lightfield_id',
      'last_meeting_at', 'last_transcript_mention_at',
      'engagement_score', 'persona_classification',
      'phone', 'linkedin_url', 'external_url', 'external_id',
      'opportunity_lightfield_ids', 'meeting_lightfield_ids',
      'created_at', 'updated_at',
    ],
    filterableFields: [
      { field: 'email',                 type: 'text',      description: 'Contact email' },
      { field: 'first_name',            type: 'text',      description: 'First name' },
      { field: 'last_name',             type: 'text',      description: 'Last name' },
      { field: 'role',                  type: 'text',      description: 'Job title / role', examples: ['VP Engineering', 'CISO'] },
      { field: 'seniority',             type: 'enum_text', description: 'Seniority level',  enumQuery: true },
      { field: 'buying_committee_role', type: 'enum_text', description: 'Role in the buying committee', enumQuery: true },
      { field: 'engagement_score',      type: 'numeric',   description: 'Engagement score (0-100)' },
      { field: 'persona_classification', type: 'text',     description: 'Persona label' },
      { field: 'last_meeting_at',       type: 'timestamp', description: 'When the contact was last in a meeting' },
      { field: 'phone',                 type: 'text',      description: 'Phone number' },
      { field: 'linkedin_url',          type: 'text',      description: 'LinkedIn profile URL' },
    ],
  },
  opportunities: {
    table:                 'lightfield_opportunities',
    dateColumnForLookback: 'updated_at',
    displayColumns:        ['name', 'stage', 'value', 'close_date', 'owner_email', 'next_step'],
    outputColumns:         [
      'lightfield_id', 'name', 'stage', 'forecast_category',
      'value', 'win_probability', 'risk_flags',
      'account_lightfield_id', 'owner_email', 'owner_name', 'owner_member_id',
      'created_by_member_id', 'close_date', 'competitors_mentioned',
      'last_meeting_at', 'sentiment_trajectory', 'days_in_stage',
      'next_step', 'close_reason', 'ai_summary',
      'external_url', 'external_id',
      'contact_lightfield_ids', 'meeting_lightfield_ids',
      'note_lightfield_ids', 'task_lightfield_ids',
      'buying_committee',
      'created_at', 'updated_at',
    ],
    filterableFields: [
      { field: 'name',                  type: 'text',       description: 'Opportunity name' },
      { field: 'stage',                 type: 'enum_text',  description: 'Pipeline stage (workspace-defined order)', enumQuery: true },
      { field: 'forecast_category',     type: 'enum_text',  description: 'Forecast category', enumQuery: true, examples: ['Commit', 'Best Case', 'Pipeline', 'Omitted'] },
      { field: 'value',                 type: 'numeric',    description: 'Deal value in account currency' },
      { field: 'win_probability',       type: 'numeric',    description: 'Win probability percentage (0-100)' },
      { field: 'risk_flags',            type: 'array_text', description: 'Risk flags', examples: ['Legal Hold', 'Competitor', 'Procurement Delay'] },
      { field: 'close_date',            type: 'date',       description: 'Expected close date' },
      { field: 'competitors_mentioned', type: 'array_text', description: 'Competitors named in meetings' },
      { field: 'days_in_stage',         type: 'numeric',    description: 'Days the opp has been in its current stage' },
      { field: 'owner_email',           type: 'text',       description: 'Deal owner email' },
      { field: 'next_step',             type: 'text',       description: 'Next step / action on the deal' },
      { field: 'close_reason',          type: 'text',       description: 'Reason recorded for close (Won/Lost)' },
      { field: 'ai_summary',            type: 'text',       description: 'AI-generated deal status summary' },
    ],
  },
  meetings: {
    table:                 'lightfield_meetings',
    dateColumnForLookback: 'start_time',
    displayColumns:        ['title', 'start_time', 'sentiment_score', 'topics'],
    outputColumns:         [
      'lightfield_id', 'title', 'participants',
      'start_time', 'end_time', 'recording_url',
      'summary', 'topics', 'sentiment_score',
      'account_lightfield_id', 'opportunity_lightfield_id',
      'external_url', 'external_id', 'owner_member_id',
      'created_at', 'updated_at',
    ],
    filterableFields: [
      { field: 'title',           type: 'text',       description: 'Meeting title' },
      { field: 'start_time',      type: 'timestamp',  description: 'When the meeting started' },
      { field: 'sentiment_score', type: 'numeric',    description: 'Overall sentiment score (0-1, higher = more positive)' },
      { field: 'topics',          type: 'array_text', description: 'Topics extracted from the meeting' },
    ],
  },
  transcripts: {
    table:                 'lightfield_transcripts',
    dateColumnForLookback: 'updated_at',
    displayColumns:        ['summary', 'topics', 'competitors_mentioned', 'sentiment_score'],
    filterableFields: [
      { field: 'summary',               type: 'text',       description: 'AI summary text (use ilike for keyword search)' },
      { field: 'topics',                type: 'array_text', description: 'Topics extracted from the transcript' },
      { field: 'objections',            type: 'array_text', description: 'Buyer objections detected' },
      { field: 'competitors_mentioned', type: 'array_text', description: 'Competitors named in the conversation' },
      { field: 'next_actions',          type: 'array_text', description: 'Next-action items' },
      { field: 'feature_requests',      type: 'array_text', description: 'Feature requests heard' },
      { field: 'churn_signals',         type: 'array_text', description: 'Churn/risk language detected' },
      { field: 'expansion_signals',     type: 'array_text', description: 'Expansion/upsell intent' },
      { field: 'sentiment_score',       type: 'numeric',    description: 'Sentiment score 0-1' },
    ],
  },
  notes: {
    table:                 'lightfield_notes',
    dateColumnForLookback: 'timestamp',
    displayColumns:        ['body', 'note_type', 'author_name', 'timestamp'],
    outputColumns:         [
      'lightfield_id', 'body', 'note_type', 'timestamp',
      'author_email', 'author_name', 'author_member_id',
      'record_lightfield_id', 'record_type',
      'external_url', 'external_id',
      'created_at', 'updated_at',
    ],
    filterableFields: [
      { field: 'body',         type: 'text',       description: 'Note body (use ilike for keyword search)' },
      { field: 'note_type',    type: 'enum_text',  description: 'Note type', enumQuery: true },
      { field: 'timestamp',    type: 'timestamp',  description: 'When the note was created' },
      { field: 'author_email', type: 'text',       description: 'Author email' },
      { field: 'record_type',  type: 'enum_text',  description: 'Parent record type (account/contact/opportunity/meeting)', enumQuery: true },
    ],
  },
  tasks: {
    table:                 'lightfield_tasks',
    dateColumnForLookback: 'due_date',
    displayColumns:        ['title', 'status', 'task_type', 'due_date', 'owner_name'],
    outputColumns:         [
      'lightfield_id', 'title', 'description', 'task_type',
      'status', 'due_date',
      'owner_email', 'owner_name', 'owner_member_id',
      'record_lightfield_id', 'record_type',
      'external_url', 'external_id',
      'created_at', 'updated_at',
    ],
    filterableFields: [
      { field: 'title',       type: 'text',      description: 'Task title' },
      { field: 'description', type: 'text',      description: 'Task description (use ilike for keyword search)' },
      { field: 'task_type',   type: 'enum_text', description: 'Task type', enumQuery: true },
      { field: 'status',      type: 'enum_text', description: 'Task status', enumQuery: true, examples: ['open', 'in_progress', 'done'] },
      { field: 'due_date',    type: 'date',      description: 'Due date' },
      { field: 'owner_email', type: 'text',      description: 'Owner email' },
      { field: 'record_type', type: 'enum_text', description: 'Parent record type', enumQuery: true },
    ],
  },
};

// ── Filter spec → PostgREST query ──────────────────────────────────────────
// The LLM emits filters in this shape. We then translate to .eq / .ilike /
// .gte / .in / .contains calls on the Supabase query builder.

type Op =
  | 'eq' | 'neq'
  | 'gt' | 'gte' | 'lt' | 'lte'
  | 'ilike'                // text contains (case-insensitive)
  | 'in'                   // value matches any in list
  | 'contains'             // array contains all of these
  | 'between'              // numeric/date range
  | 'is_null' | 'is_not_null';

interface FilterSpec {
  field: string;
  op:    Op;
  value?:  string | number | boolean | null;
  values?: Array<string | number>;
  /** For "between": [low, high] */
  range?: [string | number, string | number];
}

interface LLMResponse {
  filters?:         FilterSpec[];
  applied_human?:   string[];
  warnings?:        string[];
  sort_field?:      string;
  sort_descending?: boolean;
}

function applyFilter(
  query: any,           // eslint-disable-line @typescript-eslint/no-explicit-any
  filter: FilterSpec,
  schema: ObjectSpec,
): any {                 // eslint-disable-line @typescript-eslint/no-explicit-any
  const spec = schema.filterableFields.find(f => f.field === filter.field);
  if (!spec) {
    console.warn(`[lightfield-nl-query] ignoring filter on unknown field ${filter.field}`);
    return query;
  }

  // For date/timestamp comparisons, include rows where the column is NULL.
  // Opportunity.close_date is null for any deal where the rep hasn't
  // committed a close date — those are still pipeline rows the user
  // probably wants to see when they ask for "all opps in pipeline".
  // Without this, gte / lte / between silently filter every null row out.
  const isDateField = spec.type === 'date' || spec.type === 'timestamp';
  const isRangeOp = filter.op === 'gt' || filter.op === 'gte' || filter.op === 'lt' || filter.op === 'lte' || filter.op === 'between';
  if (isDateField && isRangeOp) {
    const field = filter.field;
    let dateClause: string;
    switch (filter.op) {
      case 'gt':      dateClause = `${field}.gt.${filter.value}`;  break;
      case 'gte':     dateClause = `${field}.gte.${filter.value}`; break;
      case 'lt':      dateClause = `${field}.lt.${filter.value}`;  break;
      case 'lte':     dateClause = `${field}.lte.${filter.value}`; break;
      case 'between':
        if (!filter.range) return query;
        // PostgREST .or() doesn't support nested AND. Approximate with
        // gte+lte combined into a separate query; we apply both gte and
        // lte each OR'd with is.null and let Postgres intersect them.
        return query
          .or(`${field}.gte.${filter.range[0]},${field}.is.null`)
          .or(`${field}.lte.${filter.range[1]},${field}.is.null`);
    }
    return query.or(`${dateClause},${field}.is.null`);
  }

  switch (filter.op) {
    case 'eq':           return query.eq(filter.field,  filter.value);
    case 'neq':          return query.neq(filter.field, filter.value);
    case 'gt':           return query.gt(filter.field,  filter.value);
    case 'gte':          return query.gte(filter.field, filter.value);
    case 'lt':           return query.lt(filter.field,  filter.value);
    case 'lte':          return query.lte(filter.field, filter.value);
    case 'ilike':        return query.ilike(filter.field, `%${String(filter.value ?? '').replace(/%/g, '')}%`);
    case 'in':           return query.in(filter.field, filter.values ?? []);
    case 'contains':     return query.contains(filter.field, filter.values ?? []);
    case 'between':      return filter.range
                          ? query.gte(filter.field, filter.range[0]).lte(filter.field, filter.range[1])
                          : query;
    case 'is_null':      return query.is(filter.field, null);
    case 'is_not_null':  return query.not(filter.field, 'is', null);
    default:
      console.warn(`[lightfield-nl-query] unknown op ${filter.op}`);
      return query;
  }
}

// ── Pre-query distinct enum values so the LLM can map workspace-specific
//    stage / lifecycle names ────────────────────────────────────────────────
async function loadEnumValues(
  supabase: any,           // eslint-disable-line @typescript-eslint/no-explicit-any
  integrationId: string,
  schema: ObjectSpec,
): Promise<Record<string, string[]>> {
  const enumFields = schema.filterableFields.filter(f => f.enumQuery).map(f => f.field);
  if (enumFields.length === 0) return {};

  const out: Record<string, string[]> = {};
  // Single SELECT pulling all needed columns; we de-dupe in JS.
  const { data, error } = await supabase
    .from(schema.table)
    .select(enumFields.join(','))
    .eq('integration_id', integrationId)
    .limit(2000);

  if (error) {
    console.warn(`[lightfield-nl-query] enum-value pre-query failed`, error);
    return {};
  }

  for (const field of enumFields) {
    const set = new Set<string>();
    for (const row of (data ?? []) as Array<Record<string, unknown>>) {
      const v = row[field];
      if (typeof v === 'string' && v.length > 0) set.add(v);
    }
    out[field] = Array.from(set).slice(0, 50);
  }
  return out;
}

// ── Prompt builder ─────────────────────────────────────────────────────────
function buildPrompt(
  objectType: string,
  schema: ObjectSpec,
  brief: string,
  enums: Record<string, string[]>,
  _lookback: string,   // applied server-side; do not surface to the model
  maxResults: number,
  today: string,
): string {
  const fieldList = schema.filterableFields.map(f => {
    const parts = [`- ${f.field} (${f.type}): ${f.description}`];
    if (f.examples?.length) parts.push(`    examples: ${f.examples.join(', ')}`);
    if (enums[f.field]?.length) parts.push(`    actual workspace values: ${enums[f.field].join(', ')}`);
    return parts.join('\n');
  }).join('\n');

  return [
    `You are a conservative query parser. Translate a natural-language brief`,
    `into the MINIMAL filter spec that matches the user's intent for Lightfield`,
    `${objectType}. Today's date is ${today}.`,
    ``,
    `Filterable fields:`,
    fieldList,
    ``,
    `Operators you can use:`,
    `- eq, neq          (exact match)`,
    `- gt, gte, lt, lte (numeric/date comparisons)`,
    `- ilike            (case-insensitive text contains — value is wrapped in % automatically)`,
    `- in               (matches any value in a list — use this for "stage X or later" by enumerating the actual workspace values listed above)`,
    `- contains         (array contains ALL of these — for array_text fields)`,
    `- between          (range — provide range: [low, high])`,
    `- is_null, is_not_null`,
    ``,
    `User brief: "${brief}"`,
    `Max results: ${maxResults}`,
    ``,
    `Return JSON of shape:`,
    `{`,
    `  "filters": [ { "field": "...", "op": "...", "value": ..., "values": [...], "range": [...] } ],`,
    `  "applied_human": ["Stage is one of Demo, Procurement, Negotiation"],     // short human-readable summary, one entry per filter`,
    `  "sort_field": "close_date",                                              // optional, default = the object's date column`,
    `  "sort_descending": true,                                                 // optional, default true`,
    `  "warnings": ["Could not interpret 'X' — ignored"]                        // optional`,
    `}`,
    ``,
    `Rules:`,
    `- BE CONSERVATIVE. Only emit a filter if the brief explicitly asks for it.`,
    `  When in doubt, leave the filter out. Spurious filters silently exclude`,
    `  rows the user expected to see.`,
    `- ONLY filter on fields listed above. Never invent fields.`,
    `- For enum_text fields with "actual workspace values" listed, MUST use exact`,
    `  values from that list (matching case).`,
    `- IMPORTANT: do NOT emit any filter on date/timestamp fields (close_date,`,
    `  due_date, start_time, last_meeting_at, timestamp, updated_at) unless the`,
    `  brief explicitly mentions a date, month, quarter, year, or relative time`,
    `  phrase like "last week" / "this quarter" / "overdue" / "closing soon".`,
    `  Server applies the rolling lookback window automatically — you do not`,
    `  need to add a date filter to enforce it.`,
    `- IMPORTANT: words like "pipeline" / "deals" / "opps" are generic CRM terms,`,
    `  NOT specific values to filter on. Only filter forecast_category if the`,
    `  brief uses the literal phrase "forecast category" or names a specific`,
    `  category value like "commit" / "best case".`,
    `- "X or later" / "after X" / "from X onwards" on an enum → enumerate the`,
    `  matching values and use op: in.`,
    `- "mentions X", "talks about X" on a text field → op: ilike.`,
    `- "contains X" on an array_text field → op: contains, values: ["X"].`,
    `- "any of A, B, C" → op: in, values: ["A","B","C"].`,
    `- If the brief doesn't constrain anything, return`,
    `  { "filters": [], "applied_human": ["No filters — most recent rows"] }.`,
    `- Respond with raw JSON only.`,
  ].join('\n');
}

async function callGateway(prompt: string): Promise<LLMResponse> {
  const apiKey = Deno.env.get('LOVABLE_API_KEY') ?? Deno.env.get('OPENAI_API_KEY');
  if (!apiKey) throw new Error('No LOVABLE_API_KEY / OPENAI_API_KEY configured');

  // Provider-prefixed model name. The Lovable gateway started enforcing
  // `<provider>/<model>` instead of bare names — bare `gpt-5-mini` now
  // returns 400. This matches the Workspace Intelligence "balanced" tier
  // for the default OpenAI provider (see src/hooks/useIntelligenceSettings.ts
  // and src/types/thinkNode.ts → PROVIDER_MODELS.openai → tier 'balanced').
  const model = 'openai/gpt-5-mini';

  const res = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
    method:  'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type':  'application/json',
    },
    body: JSON.stringify({
      model,
      messages:        [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' },
    }),
  });
  if (!res.ok) {
    throw new Error(`Gateway returned ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content ?? '{}';
  return JSON.parse(text) as LLMResponse;
}

// ── Entrypoint ─────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  try {
    const body = await req.json();
    const integrationId = body.integration_id as string | undefined;
    const objectType    = body.object_type    as string | undefined;
    const brief         = (body.brief ?? '')  as string;
    const maxResults    = Math.min(Number(body.max_results ?? 20), 100);
    const lookback      = (body.lookback ?? '30d') as string;

    if (!integrationId || !objectType) {
      return json({ error: 'integration_id and object_type are required' }, 400);
    }

    const schema = OBJECT_SCHEMAS[objectType.toLowerCase()];
    if (!schema) {
      return json({ error: `Unsupported object_type: ${objectType}` }, 400);
    }

    // ── Pre-load enum values for this workspace (best-effort) ────────────
    const enums = await loadEnumValues(supabase, integrationId, schema);
    console.log(`[lightfield-nl-query] object=${objectType} brief="${brief}"`);
    console.log(`[lightfield-nl-query] enum_values=`, JSON.stringify(enums));

    // ── Translate brief → filters via LLM (fail-open) ────────────────────
    const today = new Date().toISOString().slice(0, 10);
    let llm: LLMResponse = { filters: [], applied_human: [], warnings: [] };
    let translatorWarning: string | undefined;

    if (brief.trim().length >= 5) {
      try {
        const prompt = buildPrompt(objectType.toLowerCase(), schema, brief, enums, lookback, maxResults, today);
        llm = await callGateway(prompt);
        console.log(`[lightfield-nl-query] llm_filters=`, JSON.stringify(llm.filters));
        console.log(`[lightfield-nl-query] llm_applied_human=`, JSON.stringify(llm.applied_human));
      } catch (e) {
        translatorWarning = `NL translator unavailable: ${(e as Error).message}`;
        console.warn('[lightfield-nl-query]', translatorWarning);
      }
    }

    // ── Build the query ──────────────────────────────────────────────────
    // SELECT the full outputColumns set so downstream agents get every
    // field exposed in the Lightfield schema, not just the narrow preview
    // subset. displayColumns still drives the preview table headers.
    const selectColumns = schema.outputColumns ?? schema.displayColumns;
    let query = supabase
      .from(schema.table)
      .select(selectColumns.join(','))
      .eq('integration_id', integrationId);

    // Apply LLM-derived filters
    for (const f of (llm.filters ?? [])) {
      query = applyFilter(query, f, schema);
    }

    // Apply lookback window unless the LLM already filtered on the date column
    const dateField     = schema.dateColumnForLookback;
    const llmHitDateCol = (llm.filters ?? []).some(f => f.field === dateField);
    if (!llmHitDateCol && lookback !== 'all') {
      const days = parseInt(String(lookback).replace(/[^0-9]/g, ''), 10);
      if (days > 0) {
        const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
        query = query.gte(dateField, cutoff);
      }
    }

    // Sort + limit
    const sortField      = llm.sort_field      || dateField;
    const sortDescending = llm.sort_descending ?? true;
    query = query.order(sortField, { ascending: !sortDescending, nullsFirst: false }).limit(maxResults);

    const { data: rows, error } = await query;
    console.log(`[lightfield-nl-query] rows=${(rows ?? []).length} error=${error?.message ?? 'none'}`);
    if (error) {
      return json({
        error:    `Query failed: ${error.message}`,
        filters:  llm.filters ?? [],
        warnings: [...(llm.warnings ?? []), translatorWarning].filter(Boolean),
      }, 500);
    }

    return json({
      success:         true,
      object_type:     objectType,
      filters:         llm.filters ?? [],
      applied_human:   llm.applied_human ?? (brief.trim().length >= 5 ? ['No filters extracted'] : []),
      warnings:        [...(llm.warnings ?? []), translatorWarning].filter(Boolean),
      // display_columns drives the preview table headers in the canvas modal.
      // output_columns is the full set of columns selected — downstream agents
      // see every one of them as a variable on the Data Source node's output.
      columns:         schema.displayColumns,
      output_columns:  selectColumns,
      rows:            rows ?? [],
      enum_values:     enums,
    });
  } catch (err) {
    console.error('[lightfield-nl-query] unexpected error', err);
    return json({ error: (err as Error).message ?? 'Unexpected error' }, 500);
  }
});
