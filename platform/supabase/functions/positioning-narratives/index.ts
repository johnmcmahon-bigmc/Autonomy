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
    // Verify JWT authentication
    const _authHeader = req.headers.get('Authorization');
    if (!_authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const _authClient = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', { global: { headers: { Authorization: _authHeader! } } });
    const { data: { user: _user }, error: _authErr } = await _authClient.auth.getUser();
    if (_authErr || !_user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { product_id, canvas } = await req.json()

    if (!product_id || !canvas) {
      return new Response(JSON.stringify({ error: 'Product ID and canvas data are required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    console.log('Generating positioning narratives for product:', product_id)

    const openaiApiKey = Deno.env.get('OPENAI_API_KEY')
    if (!openaiApiKey) {
      throw new Error('OpenAI API key not configured')
    }

    // Generate narratives using OpenAI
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
            content: `You are a expert copywriter and positioning strategist. Your job is to convert a positioning canvas into compelling narratives.

Given a positioning canvas, generate:
1. A concise one-liner that captures the essence of the positioning
2. A compelling 3-5 sentence elevator pitch that flows naturally

Requirements:
- One-liner should be a single, powerful sentence
- Elevator pitch should tell a story: problem → solution → differentiation → benefit
- Use active voice and compelling language
- Avoid jargon and buzzwords
- Make it human and relatable

Return as JSON:
{
  "one_liner": "single sentence positioning statement",
  "elevator_pitch": "3-5 sentence elevator pitch"
}`
          },
          {
            role: 'user',
            content: `Please generate compelling narratives from this positioning canvas:

${JSON.stringify(canvas, null, 2)}

Focus on making the narratives:
- Clear and compelling
- Jargon-free
- Story-driven (especially the elevator pitch)
- Focused on customer value
- Differentiated from alternatives`
          }
        ],
        temperature: 0.8,
        max_tokens: 1000
      }),
    })

    if (!openaiResponse.ok) {
      const error = await openaiResponse.text()
      console.error('OpenAI API error:', error)
      throw new Error('Failed to generate narratives from OpenAI')
    }

    const aiResult = await openaiResponse.json()
    let narratives = { one_liner: '', elevator_pitch: '' }

    try {
      const content = aiResult.choices[0]?.message?.content
      if (content) {
        // Try to parse JSON from the response
        const jsonMatch = content.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
          narratives = JSON.parse(jsonMatch[0])
        }
      }
    } catch (parseError) {
      console.error('Error parsing AI narratives:', parseError)
      // Fallback to basic template-based generation
      if (canvas.anchors?.primary && canvas.anchors?.secondary && canvas.problem?.summary) {
        narratives.one_liner = `${canvas.anchors.primary.category} that helps ${canvas.anchors.secondary.persona} at ${canvas.anchors.secondary.company} ${canvas.anchors.primary.use_case}.`
        
        if (canvas.differentiation_summary) {
          narratives.elevator_pitch = `${canvas.problem.summary} Our solution addresses this challenge by ${canvas.differentiation_summary}. Unlike ${canvas.anchors.primary.alternative}, we provide a comprehensive approach that delivers measurable results.`
        }
      }
    }

    console.log('Generated narratives')

    return new Response(JSON.stringify({ 
      success: true, 
      narratives 
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (error) {
    console.error('Error generating positioning narratives:', error)
    return new Response(JSON.stringify({ 
      error: (error as Error).message || 'Internal server error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})