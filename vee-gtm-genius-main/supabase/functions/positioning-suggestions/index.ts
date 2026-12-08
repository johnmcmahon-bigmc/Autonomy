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

    const { product_id } = await req.json()

    if (!product_id) {
      return new Response(JSON.stringify({ error: 'Product ID is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    console.log('Generating positioning suggestions for product:', product_id)

    // Get organization_id from product_id to access org-scoped data
    const { data: productData } = await supabaseClient
      .from('products')
      .select(`
        id,
        name,
        description,
        portfolios!inner(
          team_id,
          teams!inner(
            organization_id
          )
        )
      `)
      .eq('id', product_id)
      .single()

    if (!productData) {
      return new Response(JSON.stringify({ error: 'Product not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const organization_id = productData.portfolios[0]?.teams[0]?.organization_id

    // Get current active positioning canvas
    const { data: activeCanvas } = await supabaseClient
      .from('positioning_canvas_versions')
      .select('*')
      .eq('product_id', product_id)
      .eq('status', 'active')
      .single()

    // Get relevant data for suggestions
    const [
      { data: personas },
      { data: competitors },
      { data: messagingHouse },
      { data: icpData }
    ] = await Promise.all([
      supabaseClient
        .from('personas')
        .select('*')
        .eq('product_id', product_id),
      supabaseClient
        .from('comp_competitors')
        .select('*')
        .eq('organization_id', organization_id)
        .order('relevance_rank', { ascending: true })
        .limit(5),
      supabaseClient
        .from('messaging_house')
        .select('*')
        .eq('product_id', product_id)
        .order('created_at', { ascending: false })
        .limit(1),
      supabaseClient
        .from('icp_data')
        .select('*')
        .eq('product_id', product_id)
        .order('created_at', { ascending: false })
        .limit(1)
    ])

    // Prepare context for AI
    const context = {
      product: {
        name: productData.name,
        description: productData.description
      },
      current_canvas: activeCanvas?.data || null,
      personas: personas || [],
      competitors: competitors || [],
      messaging_house: messagingHouse?.[0] || null,
      icp_data: icpData?.[0] || null
    }

    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY')
    if (!lovableApiKey) {
      throw new Error('Lovable AI key not configured')
    }

    // Generate suggestions using Lovable AI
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
            content: `You are a positioning strategy expert helping improve a positioning canvas. 
            
Based on the provided context, generate specific suggestions to improve the positioning canvas. Focus on:
1. Anchors (category, use case, alternative, company, persona) - based on ICP and personas data
2. Problem definition - based on personas pain points and competitor analysis
3. Differentiation summary - based on competitor weaknesses and product strengths

Return suggestions as a JSON array with this format:
[
  {
    "target_path": "anchors.primary.category",
    "proposed_value": "suggested value",
    "rationale": "why this suggestion makes sense",
    "sources": ["personas", "competitors", "icp_data"]
  }
]

Only suggest improvements where you have strong evidence from the context data.`
          },
          {
            role: 'user',
            content: `Please analyze this positioning context and suggest improvements:

Product: ${context.product.name}
Description: ${context.product.description}

Current Canvas: ${JSON.stringify(context.current_canvas, null, 2)}

Available Data:
- Personas: ${JSON.stringify(context.personas, null, 2)}
- Top Competitors: ${JSON.stringify(context.competitors, null, 2)}
- Messaging House: ${JSON.stringify(context.messaging_house, null, 2)}
- ICP Data: ${JSON.stringify(context.icp_data, null, 2)}

Generate specific, actionable suggestions to improve the positioning canvas.`
          }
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
      const error = await aiResponse.text()
      console.error('Lovable AI error:', error)
      throw new Error('Failed to generate suggestions from AI')
    }

    const aiResult = await aiResponse.json()
    let suggestions: any[] = []

    try {
      const content = aiResult.choices[0]?.message?.content
      if (content) {
        // Try to parse JSON from the response
        const jsonMatch = content.match(/\[[\s\S]*\]/)
        if (jsonMatch) {
          suggestions = JSON.parse(jsonMatch[0])
        }
      }
    } catch (parseError) {
      console.error('Error parsing AI suggestions:', parseError)
      suggestions = []
    }

    console.log('Generated suggestions:', suggestions.length)

    // Save suggestions to database
    const savedSuggestions = []
    for (const suggestion of suggestions) {
      const { data: savedSuggestion, error } = await supabaseClient
        .from('positioning_suggestions')
        .insert({
          product_id,
          canvas_id: activeCanvas?.id || null,
          target_path: suggestion.target_path,
          proposed_value: suggestion.proposed_value,
          rationale: suggestion.rationale,
          sources: suggestion.sources || [],
          status: 'pending',
          created_by: 'ai-system'
        })
        .select()
        .single()

      if (error) {
        console.error('Error saving suggestion:', error)
      } else {
        savedSuggestions.push(savedSuggestion)
      }
    }

    return new Response(JSON.stringify({ 
      success: true, 
      suggestions: savedSuggestions,
      count: savedSuggestions.length 
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (error) {
    console.error('Error generating positioning suggestions:', error)
    return new Response(JSON.stringify({ 
      error: (error as Error).message || 'Internal server error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})