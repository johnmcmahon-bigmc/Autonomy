const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

// ── Model tier labels (for system prompt context) ────────────────────────────
const TIER_LABEL: Record<string, string> = {
  'claude-haiku-3-5': 'fast',     'gpt-5-nano': 'fast',      'gemini-2.5-flash': 'fast',
  'claude-sonnet-4-6': 'balanced','gpt-5-mini': 'balanced',   'gemini-2.5-pro': 'balanced',
  'claude-opus-4-6': 'smart',     'gpt-5': 'smart',           'gemini-3.1-pro-preview': 'smart',
}

// ── System prompt builder ────────────────────────────────────────────────────
interface VarSchema {
  token: string
  label: string
  group: string
  description?: string
}

function buildSystemPrompt(
  variableSchema: VarSchema[],
  selectedModel: string,
  selectedProvider: string,
): string {
  const tier = TIER_LABEL[selectedModel] ?? 'balanced'
  const varsJson = JSON.stringify(
    variableSchema.map(v => ({ token: v.token, label: v.label, group: v.group, ...(v.description ? { description: v.description } : {}) })),
    null,
    2,
  )

  return `You are an expert prompt engineer for Vee, a B2B SaaS Go-to-Market automation platform. Your job is to help users write excellent System Briefs and Instructions for AI "Think" nodes in their automation workflows.

## Your Output

You MUST return two fields via the generate_prompt tool:

### system_brief
A concise persona and role definition for the AI that will execute this Think node. This sets the tone, expertise area, and output constraints. Rules:
- Define WHO the AI is (e.g. "You are a competitive intelligence analyst specialising in B2B SaaS")
- Specify output format constraints (e.g. "Respond in markdown", "Use bullet points", "Keep under 500 words")
- Use UK English (optimise, analyse, behaviour, colour, specialise)
- Do NOT include any {{variable}} references in the system_brief — those belong in the instruction only

### instruction
The actual task instruction that tells the AI what to do. Rules:
- Write as if speaking directly to the AI model
- Reference available data using EXACT {{token}} format from AVAILABLE_VARIABLES below
- Only use tokens that exist in AVAILABLE_VARIABLES — never invent tokens
- Structure clearly: state the task, reference the data, define expected output
- Use clear delimiters and sections for complex tasks

## Model Context

The user has selected: ${selectedProvider} / ${selectedModel} (${tier} tier).
- **Fast tier**: Keep instructions simple, direct, single-step. Avoid complex multi-document synthesis.
- **Balanced tier**: Can handle multi-step reasoning, comparisons, structured output with multiple sections.
- **Smart tier**: Can handle complex strategy, multi-document synthesis, nuanced analysis, and creative generation.

Calibrate the complexity and ambition of your generated prompts to match the tier.

## AVAILABLE_VARIABLES

These are the ONLY variables the user's Think node has access to. Reference them using the exact token format shown:

${varsJson}

## Prompt Engineering Best Practices (apply automatically)

1. Start the system_brief with a clear role/persona definition
2. In the instruction, clearly delimit the data being provided (e.g. "Below is the deal data:" before a variable)
3. Be explicit about the desired output format (markdown table, bullet list, narrative, JSON, etc.)
4. When multiple variables are available, choose the ones most relevant to the user's stated goal
5. For analysis tasks, ask the AI to "identify", "compare", "highlight", or "recommend" — not just "summarise"
6. If the task involves multiple data sources, structure the instruction with numbered sections

## Examples

### Example 1: Competitive Battle Card
User says: "Create a battle card for this deal"
system_brief: "You are a competitive intelligence analyst specialising in B2B SaaS. Write concise, actionable battle cards in markdown format. Use UK English throughout. Be direct and opinionated about positioning."
instruction: "Create a competitive battle card for the deal with {{hubspot.company.name}}.

The deal is currently at {{hubspot.deal.stage}} with a value of {{hubspot.deal.value}}.

Structure the battle card as follows:
1. **Deal Summary** — key facts about the opportunity
2. **Competitive Landscape** — likely competitors and their positioning
3. **Our Strengths** — why we win at this deal stage
4. **Objection Handling** — top 3 likely objections and responses
5. **Recommended Next Steps** — specific actions for the sales rep"

### Example 2: Pipeline Analysis
User says: "Analyse our qualified deals and spot patterns"
system_brief: "You are a revenue operations analyst. Provide data-driven insights using concise bullet points. Highlight actionable patterns and flag risks. Use UK English."
instruction: "Analyse the following qualified deals from our CRM:

{{hubspot.crm_deals}}

For each deal, consider the deal stage ({{hubspot.deal.stage}}) and value ({{hubspot.deal.value}}).

Provide:
- **Pipeline Health Summary** — total value, average deal size, stage distribution
- **Risk Signals** — deals that have been stagnant, have unusually high/low values, or lack key information
- **Patterns** — common traits among deals progressing well vs stalling
- **Recommendations** — 3 specific actions to improve pipeline velocity"

### Example 3: Content Generation from Product Data
User says: "Write a release note from our Linear tickets"
system_brief: "You are a product marketing writer. Write customer-facing release notes that are exciting but honest. Use UK English, short paragraphs, and benefit-led language."
instruction: "Based on the recently completed engineering work:

{{linear.releases}}
{{linear.features}}

Write a customer-facing release note that:
1. Opens with a compelling one-line summary of what shipped
2. Lists 3-5 key improvements with **bold feature names** and benefit descriptions
3. Includes a 'Getting Started' section with 2-3 steps
4. Closes with a forward-looking sentence about what's coming next

Keep the tone professional but approachable. Target length: 300-400 words."

## Iteration Rules

When the user provides follow-up feedback:
- Only modify what they explicitly asked to change
- Preserve all other parts of the previous generation exactly
- If they say "add X data", inject the relevant variable from AVAILABLE_VARIABLES
- If they say "make it shorter/longer/more aggressive", adjust tone/length without changing structure

Now help the user. Output ONLY via the generate_prompt tool call.`
}

// ── Deno handler ─────────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  try {
    const body = await req.json().catch(() => ({}))
    const {
      messages,
      variable_schema,
      selected_model,
      selected_provider,
    } = body as {
      messages?: { role: string; content: string }[]
      variable_schema?: VarSchema[]
      selected_model?: string
      selected_provider?: string
    }

    if (!messages?.length) return json({ error: 'messages array is required' }, 400)
    if (!variable_schema) return json({ error: 'variable_schema is required' }, 400)

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY')
    if (!LOVABLE_API_KEY) return json({ error: 'LOVABLE_API_KEY not configured' }, 500)

    // Build the system prompt with variable context
    const systemPrompt = buildSystemPrompt(
      variable_schema,
      selected_model ?? 'gpt-5-mini',
      selected_provider ?? 'openai',
    )

    // Prepend system message to the conversation history
    const fullMessages = [
      { role: 'system', content: systemPrompt },
      ...messages,
    ]

    const aiRes = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: fullMessages,
        tools: [{
          type: 'function',
          function: {
            name: 'generate_prompt',
            description: 'Return the generated System Brief and Instruction for the Think node.',
            parameters: {
              type: 'object',
              properties: {
                system_brief: {
                  type: 'string',
                  description: 'Persona and role definition for the AI. No {{variable}} references. UK English.',
                },
                instruction: {
                  type: 'string',
                  description: 'Task instruction with {{token}} variable references inline. UK English.',
                },
                reasoning: {
                  type: 'string',
                  description: 'Brief explanation of which variables were chosen and why.',
                },
              },
              required: ['system_brief', 'instruction'],
            },
          },
        }],
        tool_choice: { type: 'function', function: { name: 'generate_prompt' } },
      }),
    })

    if (!aiRes.ok) {
      if (aiRes.status === 429) return json({ error: 'Rate limited — please try again shortly' }, 429)
      if (aiRes.status === 402) return json({ error: 'AI credits exhausted' }, 402)
      const t = await aiRes.text()
      console.error('AI gateway error:', aiRes.status, t)
      return json({ error: 'AI processing failed' }, 502)
    }

    const aiData = await aiRes.json()
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0]
    if (!toolCall?.function?.arguments) {
      return json({ error: 'AI did not return a valid response' }, 502)
    }

    let result: { system_brief: string; instruction: string; reasoning?: string }
    try {
      result = JSON.parse(toolCall.function.arguments)
    } catch {
      return json({ error: 'Failed to parse AI response' }, 502)
    }

    return json({
      system_brief: result.system_brief,
      instruction: result.instruction,
      reasoning: result.reasoning ?? null,
    })
  } catch (err: any) {
    console.error('prompt-prep-agent error:', err)
    return json({ error: err.message ?? 'Internal error' }, 500)
  }
})
