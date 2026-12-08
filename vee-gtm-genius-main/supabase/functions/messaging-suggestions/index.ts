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

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { product_id } = await req.json()

    if (!product_id) {
      return new Response(JSON.stringify({ error: 'Product ID is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    console.log('Generating messaging house suggestions for product:', product_id)

    const { data: productData } = await supabaseClient
      .from('products')
      .select('id, name, description')
      .eq('id', product_id)
      .single()

    if (!productData) {
      return new Response(JSON.stringify({ error: 'Product not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { data: activeCanvas } = await supabaseClient
      .from('messaging_house_versions')
      .select('*')
      .eq('product_id', product_id)
      .eq('status', 'active')
      .single()

    const [
      { data: personas },
      { data: valueProps },
      { data: positioning },
      { data: icpData },
      { data: competitors },
    ] = await Promise.all([
      supabaseClient.from('personas').select('*').eq('product_id', product_id),
      supabaseClient.from('value_propositions').select('*').eq('product_id', product_id),
      supabaseClient
        .from('positioning_canvas_versions')
        .select('*')
        .eq('product_id', product_id)
        .eq('status', 'active')
        .single(),
      supabaseClient
        .from('icp_data')
        .select('*')
        .eq('product_id', product_id)
        .order('created_at', { ascending: false })
        .limit(1),
      supabaseClient
        .from('competitors')
        .select('*')
        .eq('product_id', product_id)
        .limit(5),
    ])

    const context = {
      product: { name: productData.name, description: productData.description },
      current_messaging: activeCanvas?.data ?? null,
      personas: personas ?? [],
      value_propositions: valueProps ?? [],
      positioning: positioning ?? null,
      icp_data: icpData?.[0] ?? null,
      competitors: competitors ?? [],
    }

    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY')
    if (!lovableApiKey) {
      throw new Error('Lovable AI key not configured')
    }

    const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-pro',
        messages: [
          {
            role: 'system',
            content: `You are a B2B messaging strategist. Improve a Messaging House for a product.

A Messaging House has:
- propositions: { short, medium, long } (escalating depth pitches)
- value_pillars: array of { name, summary, tags } describing core value themes
- competitive_positioning: array of { vs_segment, lead, bullets }
- channel_adaptations: array of { channel, copy }

Suggest specific, evidence-backed improvements grounded in the personas, value propositions, positioning canvas, ICP, and competitors provided.

Return a JSON array (no prose) where each item is:
{
  "target_path": "<dotted path into the canvas, e.g. propositions.short or value_pillars.0.summary>",
  "proposed_value": <the new value at that path — string, object, or array>,
  "rationale": "<one or two sentences referencing which input data motivated this>",
  "sources": ["personas" | "value_propositions" | "positioning" | "icp_data" | "competitors", ...]
}

Only suggest improvements where there is clear supporting evidence. Cap at 6 suggestions.`,
          },
          {
            role: 'user',
            content: `Product: ${context.product.name}
Description: ${context.product.description}

Current messaging house: ${JSON.stringify(context.current_messaging, null, 2)}

Personas: ${JSON.stringify(context.personas, null, 2)}
Value propositions: ${JSON.stringify(context.value_propositions, null, 2)}
Positioning canvas: ${JSON.stringify(context.positioning?.data ?? null, null, 2)}
ICP: ${JSON.stringify(context.icp_data, null, 2)}
Competitors: ${JSON.stringify(context.competitors, null, 2)}

Suggest concrete, well-evidenced improvements to the messaging house.`,
          },
        ],
      }),
    })

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        throw new Error('Rate limit exceeded. Please try again in a moment.')
      }
      if (aiResponse.status === 402) {
        throw new Error('AI credits exhausted. Please add more credits.')
      }
      const errorText = await aiResponse.text()
      console.error('Lovable AI error:', errorText)
      throw new Error('Failed to generate suggestions from AI')
    }

    const aiResult = await aiResponse.json()
    let suggestions: any[] = []

    try {
      const content = aiResult.choices[0]?.message?.content
      if (content) {
        const jsonMatch = content.match(/\[[\s\S]*\]/)
        if (jsonMatch) {
          suggestions = JSON.parse(jsonMatch[0])
        }
      }
    } catch (parseError) {
      console.error('Error parsing AI suggestions:', parseError)
      suggestions = []
    }

    console.log('Generated messaging suggestions:', suggestions.length)

    const savedSuggestions = []
    for (const suggestion of suggestions) {
      const { data: saved, error } = await supabaseClient
        .from('messaging_house_suggestions')
        .insert({
          product_id,
          canvas_id: activeCanvas?.id ?? null,
          target_path: suggestion.target_path,
          proposed_value: suggestion.proposed_value,
          rationale: suggestion.rationale,
          sources: suggestion.sources ?? [],
          status: 'pending',
          created_by: 'ai-system',
        })
        .select()
        .single()

      if (error) {
        console.error('Error saving suggestion:', error)
      } else {
        savedSuggestions.push(saved)
      }
    }

    return new Response(JSON.stringify({
      success: true,
      suggestions: savedSuggestions,
      count: savedSuggestions.length,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('Error generating messaging suggestions:', error)
    return new Response(JSON.stringify({
      error: (error as Error).message || 'Internal server error',
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
