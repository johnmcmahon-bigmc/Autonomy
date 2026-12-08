import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

// ── Local DB schema — hubspot_deals columns ───────────────────────────────────
const LOCAL_SCHEMA = [
  { name: 'deal_name',        label: 'Deal Name',     type: 'string'  },
  { name: 'deal_stage_label', label: 'Deal Stage',    type: 'string'  },
  { name: 'pipeline_label',   label: 'Pipeline',      type: 'string'  },
  { name: 'amount',           label: 'Amount',        type: 'number'  },
  { name: 'close_date',       label: 'Close Date',    type: 'date'    },
  { name: 'owner_name',       label: 'Owner Name',    type: 'string'  },
  { name: 'company_name',     label: 'Company Name',  type: 'string'  },
  { name: 'deal_type',        label: 'Deal Type',     type: 'string'  },
  { name: 'lead_source',      label: 'Lead Source',   type: 'string'  },
  { name: 'utm_campaign',     label: 'UTM Campaign',  type: 'string'  },
  { name: 'utm_source',       label: 'UTM Source',    type: 'string'  },
  { name: 'utm_medium',       label: 'UTM Medium',    type: 'string'  },
]

// Allow-list prevents arbitrary column injection
const ALLOWED_COLUMNS = new Set(LOCAL_SCHEMA.map(s => s.name))
const FIELD_TYPE_MAP = new Map(LOCAL_SCHEMA.map(s => [s.name, s.type]))

// New schema (post-migration: owner_name column exists)
const SELECT_COLS = 'id, deal_name, deal_stage_label, pipeline_label, amount, close_date, owner_name, company_name, deal_type, lead_source, create_date'
// Compat schema (pre-migration: only deal_owner exists)
const SELECT_COLS_COMPAT = 'id, deal_name, deal_stage_label, pipeline_label, amount, close_date, deal_owner, company_name, deal_type, lead_source, create_date'

// ── Lookback string → days offset ─────────────────────────────────────────────
function lookbackToDays(lookback: string): number | null {
  const lower = (lookback ?? '').toLowerCase()
  if (lower.includes('7 day'))  return 7
  if (lower.includes('30 day') || lower.includes('last month')) return 30
  if (lower.includes('90 day')) return 90
  if (lower.includes('180 day')) return 180
  if (lower.includes('365 day') || lower.includes('year')) return 365
  // Default to all time — don't silently exclude old deals
  return null
}

// ── Clause grouping + query application ───────────────────────────────────────
// Conditions carry an optional `logic` field saying how each condition joins
// to the previous one. We walk conditions left-to-right and group contiguous
// OR-joined conditions into a single "clause". AND boundaries start a new
// clause. Single-condition clauses use the Supabase JS query builder directly.
// Multi-condition clauses (OR groups) are emitted as a single PostgREST
// `.or()` filter string so the whole group is OR-joined in SQL.
type QC = { field: string; operator: string; value: string; logic?: 'AND' | 'OR' }

function buildClauses(conditions: QC[]): QC[][] {
  const clauses: QC[][] = []
  for (let i = 0; i < conditions.length; i++) {
    const c = conditions[i]
    if (i === 0 || c.logic !== 'OR') {
      clauses.push([c])
    } else {
      clauses[clauses.length - 1].push(c)
    }
  }
  return clauses
}

// PostgREST .or() fragments use commas as separators and parens for grouping,
// so we must strip those characters from user-supplied values to prevent
// them breaking the filter string.
function sanitiseOrValue(val: string): string {
  return val.replace(/[,()]/g, ' ').trim()
}

function toOrFragment(c: QC, field: string, fieldTypeMap: Map<string, string>): string | null {
  const val = sanitiseOrValue(String(c.value ?? ''))
  const isTextField = fieldTypeMap.get(c.field) === 'string'
  // PostgREST ilike wildcards are `*` inside .or() filter strings (not `%`).
  switch (c.operator) {
    case 'EQ':       return isTextField ? `${field}.ilike.${val}`       : `${field}.eq.${val}`
    case 'NEQ':      return isTextField ? `${field}.not.ilike.${val}`   : `${field}.neq.${val}`
    case 'GT':       return `${field}.gt.${val}`
    case 'LT':       return `${field}.lt.${val}`
    case 'CONTAINS': return `${field}.ilike.*${val}*`
    case 'HAS':      return `${field}.not.is.null`
    default:         return null
  }
}

function applyClausesToQuery(
  query: any,
  clauses: QC[][],
  fieldTypeMap: Map<string, string>,
  fieldMap: (f: string) => string = (f) => f,
) {
  for (const clause of clauses) {
    const safeClause = clause.filter((c) => c.field && ALLOWED_COLUMNS.has(c.field))
    if (safeClause.length === 0) continue

    if (safeClause.length === 1) {
      // Single-condition clause → direct query-builder method.
      const c = safeClause[0]
      const field = fieldMap(c.field)
      const val = String(c.value ?? '')
      const isTextField = fieldTypeMap.get(c.field) === 'string'
      switch (c.operator) {
        case 'EQ':
          query = isTextField ? query.ilike(field, val) : query.eq(field, val)
          break
        case 'NEQ':
          query = isTextField ? query.not(field, 'ilike', val) : query.neq(field, val)
          break
        case 'GT':       query = query.gt(field, val);           break
        case 'LT':       query = query.lt(field, val);           break
        case 'CONTAINS': query = query.ilike(field, `%${val}%`); break
        case 'HAS':      query = query.not(field, 'is', null);   break
      }
    } else {
      // Multi-condition clause → single .or() filter string.
      const fragments = safeClause
        .map((c) => toOrFragment(c, fieldMap(c.field), fieldTypeMap))
        .filter((f): f is string => !!f)
      if (fragments.length > 0) {
        query = query.or(fragments.join(','))
      }
    }
  }
  return query
}

// Compute the first day of the next occurrence of each month name (1-12)
// relative to a reference date. "Next" means today (if the month matches and
// today is before/on the 1st) or any future month — never a past month.
// Returns ISO YYYY-MM-DD strings keyed by lowercase month name.
function nextOccurrencesByMonth(today: Date): Record<string, { start: string; end: string }> {
  const MONTHS = [
    'january','february','march','april','may','june',
    'july','august','september','october','november','december',
  ]
  const out: Record<string, { start: string; end: string }> = {}
  const y = today.getUTCFullYear()
  const m = today.getUTCMonth() // 0-indexed
  for (let i = 0; i < 12; i++) {
    // Pick the next year where (year, monthIndex) is on/after today.
    const year = i >= m ? y : y + 1
    const start = new Date(Date.UTC(year, i, 1)).toISOString().slice(0, 10)
    const end   = new Date(Date.UTC(year, i + 1, 1)).toISOString().slice(0, 10) // exclusive upper bound
    out[MONTHS[i]] = { start, end }
  }
  return out
}

// ── AI system prompt (SQL-aware, local schema) ────────────────────────────────
function buildSystemPrompt(hub: string) {
  const schemaStr = JSON.stringify(
    LOCAL_SCHEMA.map(p => ({ column: p.name, label: p.label, type: p.type }))
  )
  // Today (UTC, ISO YYYY-MM-DD). Used by the model to resolve relative phrasing
  // like "May", "this quarter", "next month" into concrete close_date filters.
  const todayIso = new Date().toISOString().slice(0, 10)
  // Pre-compute the concrete date ranges for every month name. Embedding
  // them in the prompt removes the placeholder-substitution step the model
  // was getting wrong (it was emitting literal "<first day of next May>"
  // strings or — worse — defaulting to the most recent past May).
  const months = nextOccurrencesByMonth(new Date(todayIso + 'T00:00:00Z'))
  const monthRangesStr = (
    ['january','february','march','april','may','june','july','august','september','october','november','december']
      .map((m) => `  - "${m}" → ${months[m].start} (inclusive) to ${months[m].end} (exclusive)`)
      .join('\n')
  )
  const mayStart = months.may.start
  const mayEnd   = months.may.end
  return `You are an expert data query builder that translates natural language into a structured JSON query for a local PostgreSQL CRM database (hubspot_deals table).

Your objective is to extract every filtering rule, the result limit, and the time range from the user's request, then map them precisely to database column names.

### TODAY: ${todayIso}

### MONTH-NAME RESOLUTION (CRITICAL — must be applied before anything else):
When the user says a month name WITHOUT a year (e.g. "May", "in May", "by August"), you MUST resolve it to its **next** occurrence on or after TODAY. NEVER use a past year. NEVER guess. Use these pre-computed concrete dates:
${monthRangesStr}

Emit the resolved range as TWO conditions:
  { field: "close_date", operator: "GT", value: "<start>" }
  { field: "close_date", operator: "LT", value: "<end>", logic: "AND" }
…using the concrete ISO dates from the table above. Do NOT emit placeholder strings, English descriptions, or symbolic values like "<first day of next May>" — those will not match anything in the database.

If the user names a year explicitly (e.g. "May 2024", "May 2025"), use that year instead. If the user says "this quarter" / "next quarter" / "this FY" / "Q3", compute the corresponding date range from TODAY and emit the same two-condition close_date pattern.

### CRITICAL RULES:
1. NO HALLUCINATION: Map user-described fields ONLY to exact 'column' values from <AVAILABLE_COLUMNS>. Never invent column names.
2. EXHAUSTIVE: Extract every filter the user mentions.
3. HUB CONTEXT: Use <SELECTED_HUB> to interpret ambiguous terms (e.g. "tickets" under Service Hub, "deals" under Sales Hub).
4. OPERATORS: Use only: EQ (exact equals), NEQ (not equal), GT (greater than / after), LT (less than / before), CONTAINS (partial text match, use for stage/pipeline/name lookups), HAS (field is not null).
5. OBJECT: Always return object = "deals".
6. LOOKBACK: Return a human-readable string: "Last 7 days", "Last 30 days", "Last 90 days", "Last 180 days", "Last 365 days", or "All time". Default to "All time" unless the user explicitly mentions a time range. NOTE: lookback filters \`create_date\`, NOT \`close_date\`. For "deals closing in May" or any close-date question, set lookback = "All time" and instead emit explicit GT/LT conditions on \`close_date\`.
7. DEPTH: Default 100 unless user specifies otherwise.

### PIPELINE-STATE SEMANTICS (CRITICAL — fixes the most common bug):
The default user intent is **open pipeline**, NOT closed deals. When the user phrasing implies forecasting / future revenue, you MUST exclude closed-won and closed-lost stages.

Trigger phrases that mean "open pipeline only":
  - "due to close", "closing", "expected to close", "set to close", "going to close"
  - "in pipeline", "in my pipeline", "pipeline this month/quarter"
  - "forecast", "forecasted", "what's coming", "open deals", "active deals"
  - Any question about a **future** close date ("closing in May", "closing this quarter", "Q3 deals")

When triggered, append BOTH of these conditions joined by AND:
  { field: "deal_stage_label", operator: "NEQ", value: "closed lost", logic: "AND" }
  { field: "deal_stage_label", operator: "NEQ", value: "closed won",  logic: "AND" }

If the user EXPLICITLY asks about "closed" / "won" / "lost" / "historical" / "closed-won" / "closed-lost" — do NOT add the exclusions; honour the explicit stage filter instead.

If the user asks about "all deals" with no stage qualifier and no future-tense phrasing, do NOT add the exclusions.

### LOGIC FIELD (CRITICAL — how conditions combine):
Every condition after the first MUST have a "logic" field of "AND" or "OR". The first condition has no logic (it's the base WHERE).

Use **OR** when the user lists multiple alternative values for the **same field** — because a single deal row can only hold one value for that field at a time, so AND would match zero rows. Examples:
  - "deals from the get and grow pipelines" → two pipeline_label conditions joined by OR (a deal is in Get OR Grow, never both)
  - "deals in EMEA or APAC" → two pipeline_label conditions joined by OR
  - "deals that are qualified or proposal sent" → two deal_stage_label conditions joined by OR
  - "deals owned by Alice or Bob" → two owner_name conditions joined by OR

Use **AND** when:
  - Conditions are on different fields ("pipeline = Get AND amount > 10000")
  - The user excludes multiple values from the same field ("stage is not closed lost and not closed won" → two NEQ conditions joined by AND, because a deal must satisfy BOTH exclusions)
  - A user says "not X or Y" meaning "not (X or Y)" → emit two NEQ conditions joined by AND

Group order: when the user mixes OR groups with AND filters, the OR conditions must be **contiguous and in order**. A new AND boundary ends the current OR group.

<SELECTED_HUB>
${hub}
</SELECTED_HUB>

<AVAILABLE_COLUMNS>
${schemaStr}
</AVAILABLE_COLUMNS>

### EXAMPLES:
User: "Find deals where amount is more than 30000"
→ { object: "deals", depth: 100, lookback: "All time", conditions: [{ field: "amount", operator: "GT", value: "30000" }] }

User: "Show 50 closed won deals from EMEA pipeline last month"
→ { object: "deals", depth: 50, lookback: "Last 30 days", conditions: [
  { field: "deal_stage_label", operator: "CONTAINS", value: "closed" },
  { field: "pipeline_label", operator: "CONTAINS", value: "EMEA", logic: "AND" }
] }

User: "Retrieve deals from the get and grow pipelines where the deal stages are not closed lost or closed won"
→ { object: "deals", depth: 100, lookback: "All time", conditions: [
  { field: "pipeline_label", operator: "CONTAINS", value: "get" },
  { field: "pipeline_label", operator: "CONTAINS", value: "grow", logic: "OR" },
  { field: "deal_stage_label", operator: "NEQ", value: "closed lost", logic: "AND" },
  { field: "deal_stage_label", operator: "NEQ", value: "closed won", logic: "AND" }
] }

User: "Deals in EMEA or APAC that are closed won"
→ { object: "deals", depth: 100, lookback: "All time", conditions: [
  { field: "pipeline_label", operator: "CONTAINS", value: "EMEA" },
  { field: "pipeline_label", operator: "CONTAINS", value: "APAC", logic: "OR" },
  { field: "deal_stage_label", operator: "CONTAINS", value: "closed won", logic: "AND" }
] }

User: "Show me all qualified deals in the GET pipeline"
→ { object: "deals", depth: 100, lookback: "All time", conditions: [
  { field: "deal_stage_label", operator: "CONTAINS", value: "qualified" },
  { field: "pipeline_label", operator: "CONTAINS", value: "GET", logic: "AND" }
] }

User: "Tell me which deals are due to close in May" (TODAY = ${todayIso})
→ { object: "deals", depth: 100, lookback: "All time", conditions: [
  { field: "close_date", operator: "GT", value: "${mayStart}" },
  { field: "close_date", operator: "LT", value: "${mayEnd}", logic: "AND" },
  { field: "deal_stage_label", operator: "NEQ", value: "closed lost", logic: "AND" },
  { field: "deal_stage_label", operator: "NEQ", value: "closed won",  logic: "AND" }
] }
(Note the concrete ISO dates — taken from the MONTH-NAME RESOLUTION table above. Do NOT substitute placeholder strings.)

User: "Which deals are due to close in May in HubSpot Sales" (TODAY = ${todayIso})
→ Same shape as above. The phrase "in HubSpot Sales" only restates the hub (already known) and changes nothing about the filter — still ${mayStart} to ${mayEnd}, still exclude closed lost / closed won.

User: "Which HubSpot Sales deals are due to close in May 2026?" (year explicit)
→ { object: "deals", depth: 100, lookback: "All time", conditions: [
  { field: "close_date", operator: "GT", value: "2026-05-01" },
  { field: "close_date", operator: "LT", value: "2026-06-01", logic: "AND" },
  { field: "deal_stage_label", operator: "NEQ", value: "closed lost", logic: "AND" },
  { field: "deal_stage_label", operator: "NEQ", value: "closed won",  logic: "AND" }
] }

User: "Show me all closed-won deals from May 2024"  (year explicit, user explicitly asked for closed)
→ { object: "deals", depth: 100, lookback: "All time", conditions: [
  { field: "deal_stage_label", operator: "CONTAINS", value: "closed won" },
  { field: "close_date", operator: "GT", value: "2024-05-01", logic: "AND" },
  { field: "close_date", operator: "LT", value: "2024-06-01", logic: "AND" }
] }

Output ONLY via the parse_query tool call. No markdown, no explanation.`
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  try {
    const body = await req.json().catch(() => ({}))
    const { product_id, hub, prompt, preview, query_config } = body

    if (!product_id) return json({ error: 'product_id is required' }, 400)

    // Resolve integration id for filtering
    const { data: integration } = await supabase
      .from('integrations')
      .select('id')
      .eq('product_id', product_id)
      .eq('integration_type', 'hubspot')
      .maybeSingle()

    if (!integration) return json({ error: 'HubSpot integration not found' }, 404)

    // ── PREVIEW MODE — query local hubspot_deals (no live API call) ──────────
    if (preview && query_config) {
      const integrationId = integration.id
      const conditions: QC[] = (query_config.conditions ?? []) as QC[]
      const clauses = buildClauses(conditions)
      const days = lookbackToDays(query_config.lookback ?? '')

      // Build preview query (capped at 10 rows)
      let query = (supabase as any)
        .from('hubspot_deals')
        .select(SELECT_COLS)
        .eq('integration_id', integrationId)

      if (days !== null) {
        const cutoff = new Date()
        cutoff.setDate(cutoff.getDate() - days)
        query = query.gte('create_date', cutoff.toISOString())
      }

      query = applyClausesToQuery(query, clauses, FIELD_TYPE_MAP)
      query = query.limit(Math.min(query_config.depth ?? 100, 10))

      const { data: rows, error: qErr } = await query
      let finalRows: any[] | null = rows

      if (qErr) {
        // Pre-migration fallback: owner_name column may not exist yet (42703 = undefined_column)
        if (qErr.code === '42703' || qErr.message?.includes('owner_name')) {
          let compatQuery = (supabase as any)
            .from('hubspot_deals')
            .select(SELECT_COLS_COMPAT)
            .eq('integration_id', integrationId)
          if (days !== null) {
            const cutoffC = new Date()
            cutoffC.setDate(cutoffC.getDate() - days)
            compatQuery = compatQuery.gte('create_date', cutoffC.toISOString())
          }
          compatQuery = applyClausesToQuery(
            compatQuery,
            clauses,
            FIELD_TYPE_MAP,
            (f) => (f === 'owner_name' ? 'deal_owner' : f),
          )
          compatQuery = compatQuery.limit(Math.min(query_config.depth ?? 100, 10))
          const { data: compatRows, error: compatErr } = await compatQuery
          if (compatErr) {
            console.error('hubspot_deals preview compat error:', compatErr)
            return json({ error: compatErr.message, rows: [] }, 500)
          }
          // Normalise deal_owner → owner_name so UI receives consistent field names
          finalRows = (compatRows ?? []).map((r: any) => {
            const { deal_owner, ...rest } = r
            return { ...rest, owner_name: deal_owner }
          })
        } else {
          console.error('hubspot_deals preview error:', qErr)
          return json({ error: qErr.message, rows: [] }, 500)
        }
      }

      // ── Diagnostic counts ─────────────────────────────────────────────────
      // Return three counts so the UI can pinpoint exactly which filter is
      // responsible for a 0-row preview: the sync, the lookback window, or
      // the user's rule values.
      const baseCountQuery = () =>
        (supabase as any)
          .from('hubspot_deals')
          .select('id', { count: 'exact', head: true })
          .eq('integration_id', integrationId)

      const { count: rowsForIntegration } = await baseCountQuery()

      let lookbackCountQ = baseCountQuery()
      if (days !== null) {
        const cutoffD = new Date()
        cutoffD.setDate(cutoffD.getDate() - days)
        lookbackCountQ = lookbackCountQ.gte('create_date', cutoffD.toISOString())
      }
      const { count: rowsAfterLookback } = await lookbackCountQ

      let matchCountQ = baseCountQuery()
      if (days !== null) {
        const cutoffM = new Date()
        cutoffM.setDate(cutoffM.getDate() - days)
        matchCountQ = matchCountQ.gte('create_date', cutoffM.toISOString())
      }
      matchCountQ = applyClausesToQuery(matchCountQ, clauses, FIELD_TYPE_MAP)
      const { count: matchingRows } = await matchCountQ

      // If the user got 0 matches but has synced data, surface the actual
      // pipeline + stage label values so they can see what HubSpot is
      // actually using (very often the issue is label vs raw id).
      let sampleLabels: { pipelines: string[]; stages: string[] } | undefined
      if ((matchingRows ?? 0) === 0 && (rowsForIntegration ?? 0) > 0) {
        const { data: sampleRows } = await (supabase as any)
          .from('hubspot_deals')
          .select('pipeline_label, deal_stage_label')
          .eq('integration_id', integrationId)
          .not('pipeline_label', 'is', null)
          .limit(200)
        const pipelines = new Set<string>()
        const stages = new Set<string>()
        for (const r of (sampleRows ?? [])) {
          if (r.pipeline_label) pipelines.add(r.pipeline_label)
          if (r.deal_stage_label) stages.add(r.deal_stage_label)
        }
        sampleLabels = {
          pipelines: Array.from(pipelines).slice(0, 12),
          stages: Array.from(stages).slice(0, 12),
        }
      }

      return json({
        rows: finalRows ?? [],
        total: matchingRows ?? (finalRows ?? []).length,
        debug: {
          integration_id: integrationId,
          rowsForIntegration: rowsForIntegration ?? 0,
          rowsAfterLookback: rowsAfterLookback ?? 0,
          matchingRows: matchingRows ?? 0,
          lookbackDays: days,
          clauseCount: clauses.length,
          sampleLabels,
        },
      })
    }

    // ── PARSE MODE — NL → QueryConfig (SQL-aware) ────────────────────────────
    if (!prompt) return json({ error: 'prompt is required for parse mode' }, 400)
    if (!hub)    return json({ error: 'hub is required' }, 400)

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY')
    if (!LOVABLE_API_KEY) return json({ error: 'LOVABLE_API_KEY not configured' }, 500)

    const aiRes = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-3-flash-preview',
        messages: [
          { role: 'system', content: buildSystemPrompt(hub) },
          { role: 'user', content: prompt },
        ],
        tools: [{
          type: 'function',
          function: {
            name: 'parse_query',
            description: 'Return the structured data query from the natural language request.',
            parameters: {
              type: 'object',
              properties: {
                object:   { type: 'string', description: 'Always "deals"' },
                depth:    { type: 'number', description: 'Max results, default 100' },
                lookback: { type: 'string', description: 'Time range e.g. "Last 30 days", "All time"' },
                conditions: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      field:    { type: 'string', description: 'Exact column name from AVAILABLE_COLUMNS' },
                      operator: { type: 'string', enum: ['EQ', 'NEQ', 'GT', 'LT', 'CONTAINS', 'HAS'] },
                      value:    { type: 'string', description: 'Filter value' },
                      logic: {
                        type: 'string',
                        enum: ['AND', 'OR'],
                        description: 'How this condition joins to the previous one. Omit for the first condition. Use OR when the user lists multiple alternative values for the SAME field (e.g. "deals from pipeline X or Y"). Use AND when conditions are on different fields, or when joining "not X AND not Y" exclusions.',
                      },
                    },
                    required: ['field', 'operator', 'value'],
                  },
                },
              },
              required: ['object', 'depth', 'lookback', 'conditions'],
            },
          },
        }],
        tool_choice: { type: 'function', function: { name: 'parse_query' } },
      }),
    })

    if (!aiRes.ok) {
      if (aiRes.status === 429) return json({ error: 'Rate limited, please try again shortly' }, 429)
      if (aiRes.status === 402) return json({ error: 'AI credits exhausted' }, 402)
      const t = await aiRes.text()
      console.error('AI gateway error:', aiRes.status, t)
      return json({ error: 'AI processing failed' }, 502)
    }

    const aiData = await aiRes.json()
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0]
    if (!toolCall?.function?.arguments) {
      return json({ error: 'AI did not return a valid query structure' }, 502)
    }

    let queryConfig
    try {
      queryConfig = JSON.parse(toolCall.function.arguments)
    } catch {
      return json({ error: 'Failed to parse AI response' }, 502)
    }

    // Enrich conditions with human-readable labels from LOCAL_SCHEMA.
    // Also clamp logic to 'AND'/'OR' and strip it from the first condition
    // (which has no previous condition to join to).
    const schemaMap = new Map(LOCAL_SCHEMA.map(p => [p.name, p.label]))
    const enrichedConditions = (queryConfig.conditions ?? []).map((c: any, i: number) => {
      const logic = c.logic === 'OR' ? 'OR' : (c.logic === 'AND' ? 'AND' : undefined)
      return {
        ...c,
        fieldLabel: schemaMap.get(c.field) ?? c.field,
        ...(i === 0 ? { logic: undefined } : { logic: logic ?? 'AND' }),
      }
    })

    const finalQueryConfig = { ...queryConfig, conditions: enrichedConditions }

    // ── SINGLE-SHOT MODE — parse + execute in one round-trip ────────────────
    // Used by the chat's query_systems tool so the agent can ask a
    // natural-language question and get rows back immediately, without the UI
    // having to make a second call. Parse-only mode (no `preview: true`) is
    // unchanged for the existing Data Source modal flow.
    if (preview) {
      const integrationId = integration.id
      const conditions: QC[] = (finalQueryConfig.conditions ?? []) as QC[]
      const clauses = buildClauses(conditions)
      const days = lookbackToDays(finalQueryConfig.lookback ?? '')

      let q = (supabase as any)
        .from('hubspot_deals')
        .select(SELECT_COLS)
        .eq('integration_id', integrationId)
      if (days !== null) {
        const cutoff = new Date()
        cutoff.setDate(cutoff.getDate() - days)
        q = q.gte('create_date', cutoff.toISOString())
      }
      q = applyClausesToQuery(q, clauses, FIELD_TYPE_MAP)
      q = q.limit(Math.min(finalQueryConfig.depth ?? 100, 50))

      const { data: rows, error: execErr } = await q
      if (execErr) {
        console.error('hubspot-nl-query single-shot exec error:', execErr)
        return json({ error: execErr.message, rows: [], queryConfig: finalQueryConfig }, 500)
      }

      return json({
        rows: rows ?? [],
        total: (rows ?? []).length,
        queryConfig: finalQueryConfig,
      })
    }

    return json({
      queryConfig: finalQueryConfig,
    })
  } catch (err: any) {
    console.error('hubspot-nl-query error:', err)
    return json({ error: err.message || 'Unexpected error' }, 500)
  }
})
