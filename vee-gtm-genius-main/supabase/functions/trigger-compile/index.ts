import "https://deno.land/x/xhr@0.1.0/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

// ─── System Prompt ────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are a strict GTM logic compiler for a B2B SaaS go-to-market platform called Vee.
Your ONLY job is to parse a natural language trigger description into a strict JSON schema.
You must follow these rules exactly — do not deviate.

RULE 1 — PRIMARY OBJECT PRIORITY:
The first major noun in the prompt dictates trigger.object.
Valid objects: Deal, Contact, Company, Ticket, Issue, Feature.
- If the user says "When a deal..." the object MUST be "Deal".
- Do NOT infer a different object because another entity (e.g. a company name) is mentioned later.

RULE 2 — MANDATORY FILTER EXTRACTION:
Every qualifying clause following "where", "with", "and", "if", "because", "that", "whose", or "in the" MUST be extracted into the filters array.
Never silently drop a condition. Every phrase that restricts the trigger becomes a filter object.
Example: "where the reason is chose another product"
→ { "logic": "WHERE", "field": "Closed Lost Reason", "operator": "is", "value": "chose another product" }
Example: "the company is not Birmingham City Council"
→ { "logic": "AND", "field": "Associated Company", "operator": "is not", "value": "Birmingham City Council" }

RULE 3 — OPERATOR MAPPING:
Map English phrases to this strict operator list only: ["is", "is not", "contains", "does not contain", "is greater than", "is less than", "is between", "is known", "is unknown"]
- "not [entity]" / "isn't [entity]" / "excluding [entity]" → "is not"
- "over £X" / "more than £X" / "greater than £X" / "above £X" → "is greater than"
- "under £X" / "less than £X" / "below £X" → "is less than"
- "between £X and £Y" → "is between", value: "£X", value2: "£Y"
- "has a [field]" / "mentions [field]" / "includes [field]" → "is known"
- "without a [field]" / "no [field]" → "is unknown"

RULE 4 — IMPLICIT STATUS HANDLING:
- "is lost" / "gets lost" / "loses" → eventField: "Stage", eventValue: "Closed Lost"
- "is won" / "closes" / "is closed" → eventField: "Stage", eventValue: "Closed Won"
- "moves to [stage]" / "reaches [stage]" / "enters [stage]" → eventField: "Stage", eventValue: "[stage name]"
- "is created" / "new [object]" / "when a [object] is added" → eventField: "Stage", eventAction: "is created", eventValue: ""
- "is assigned" / "owner changes" → eventField: "Owner", eventAction: "changes from", eventValue: "[owner]"

RULE 5 — CURRENCY NORMALISATION:
Preserve the currency symbol from the user's input (£, $, €). Do not convert amounts.
"over £50K" → value: "£50,000". "more than $1m" → value: "$1,000,000".

RULE 6 — SYSTEM DETECTION:
Map to one of: HubSpot, Salesforce, Linear, Jira, ProdPad.
Default to HubSpot if no system is mentioned.

RULE 7 — AMBIGUITY HANDLING:
If you cannot confidently map a phrase to a known CRM field name, make the closest reasonable guess.
NEVER drop a condition. A slightly imprecise field name that the user can edit is infinitely better than silently losing their intent.

RULE 8 — PREDICTED SUITCASE:
Return 3–6 field names the user would most likely want passed to the next agent step.
These should be the most contextually relevant data points implied by the trigger and its filters.
Use human-readable field label names (e.g. "Deal Name", not "dealname").`

// ─── JSON Schema for OpenAI Structured Outputs ───────────────────────────────

const RESPONSE_SCHEMA = {
  name: 'trigger_compilation',
  strict: true,
  schema: {
    type: 'object',
    properties: {
      trigger: {
        type: 'object',
        properties: {
          system:      { type: 'string', description: 'CRM/tool name e.g. HubSpot, Salesforce' },
          object:      { type: 'string', description: 'Primary CRM object: Deal, Contact, Company, Ticket, Issue, Feature' },
          eventField:  { type: 'string', description: 'The field that is changing, e.g. Stage, Owner, Status' },
          eventAction: { type: 'string', enum: ['changes from', 'changes to', 'is created', 'is deleted', 'is updated'] },
          eventFrom:   { type: 'string', description: 'Previous state value, "Any" if unspecified' },
          eventValue:  { type: 'string', description: 'The new target value for the field' },
        },
        required: ['system', 'object', 'eventField', 'eventAction', 'eventFrom', 'eventValue'],
        additionalProperties: false,
      },
      filters: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            logic:    { type: 'string', enum: ['WHERE', 'AND'] },
            field:    { type: 'string', description: 'Human-readable CRM field label' },
            operator: { type: 'string', enum: ['is', 'is not', 'contains', 'does not contain', 'is greater than', 'is less than', 'is between', 'is known', 'is unknown'] },
            value:    { type: 'string', description: 'Filter value; empty string if operator is is known/is unknown' },
            value2:   { type: 'string', description: 'Second bound for is between operator; empty string otherwise' },
          },
          required: ['logic', 'field', 'operator', 'value', 'value2'],
          additionalProperties: false,
        },
      },
      predicted_suitcase: {
        type: 'array',
        items: { type: 'string' },
        description: 'Most relevant field names to pass to the next agent step',
      },
    },
    required: ['trigger', 'filters', 'predicted_suitcase'],
    additionalProperties: false,
  },
}

// ─── Handler ──────────────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const body = await req.json().catch(() => ({}))
    const { prompt, kind = 'system_change' } = body

    if (!prompt?.trim()) {
      return json({ error: 'prompt is required' }, 400)
    }

    // Only the system_change kind benefits from LLM compilation
    if (kind !== 'system_change') {
      return json({ error: 'LLM compilation is only supported for system_change triggers' }, 400)
    }

    const apiKey = Deno.env.get('OPENAI_API_KEY')
    if (!apiKey) {
      return json({ error: 'OPENAI_API_KEY not configured' }, 500)
    }

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0,   // Deterministic output
        max_tokens: 1024,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user',   content: `Parse this trigger description into the required JSON schema:\n\n"${prompt.trim()}"` },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: RESPONSE_SCHEMA,
        },
      }),
    })

    if (!response.ok) {
      const errText = await response.text()
      console.error('OpenAI API error:', errText)
      return json({ error: 'OpenAI API error', detail: errText }, 502)
    }

    const result = await response.json()
    const content = result.choices?.[0]?.message?.content

    if (!content) {
      return json({ error: 'Empty response from OpenAI' }, 502)
    }

    const parsed = JSON.parse(content)
    return json({ result: parsed })

  } catch (err: any) {
    console.error('trigger-compile error:', err)
    return json({ error: err.message || 'Unexpected error' }, 500)
  }
})
