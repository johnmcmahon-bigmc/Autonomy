import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const _authHeader = req.headers.get('Authorization');
    if (!_authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const _authClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: _authHeader! } } }
    );
    const { data: { user: _user }, error: _authErr } = await _authClient.auth.getUser();
    if (_authErr || !_user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const { product_id, canvas } = await req.json()

    if (!product_id || !canvas) {
      return new Response(JSON.stringify({ error: 'Product ID and canvas data are required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    console.log('Generating messaging narratives for product:', product_id)

    const openaiApiKey = Deno.env.get('OPENAI_API_KEY')
    if (!openaiApiKey) {
      throw new Error('OpenAI API key not configured')
    }

    const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: `You are an expert B2B copywriter. Convert a Messaging House into three sharp, escalating-depth propositions.

Given a Messaging House with value pillars and competitive positioning, regenerate the propositions.

Requirements:
- short: a single sentence (≤30 words) — punchy, customer-benefit-led
- medium: 2–3 sentences (≤90 words) — adds the problem and the differentiated approach
- long: 4–6 sentences (≤180 words) — full elevator pitch with proof points

Use active voice. No jargon. Lead with customer value.

Return JSON:
{
  "propositions": {
    "short": "...",
    "medium": "...",
    "long": "..."
  }
}`,
          },
          {
            role: 'user',
            content: `Generate refined propositions from this messaging house:

${JSON.stringify(canvas, null, 2)}`,
          },
        ],
        temperature: 0.8,
        max_tokens: 1000,
      }),
    })

    if (!openaiResponse.ok) {
      const errorText = await openaiResponse.text()
      console.error('OpenAI API error:', errorText)
      throw new Error('Failed to generate narratives from OpenAI')
    }

    const aiResult = await openaiResponse.json()
    let propositions = { short: '', medium: '', long: '' }

    try {
      const content = aiResult.choices[0]?.message?.content
      if (content) {
        const jsonMatch = content.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0])
          if (parsed.propositions) {
            propositions = parsed.propositions
          }
        }
      }
    } catch (parseError) {
      console.error('Error parsing AI narratives:', parseError)
    }

    return new Response(JSON.stringify({
      success: true,
      propositions,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('Error generating messaging narratives:', error)
    return new Response(JSON.stringify({
      error: (error as Error).message || 'Internal server error',
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
