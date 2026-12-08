
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface CompetitorData {
  name: string
  summary: string
  tags: string[]
  metrics: {
    market_penetration: number
    functional_breadth: number
    csat: number
    ability_to_execute: number
    innovation_pace: number
    brand: number
  }
  threat_score: number
  swot: {
    strengths: string[]
    weaknesses: string[]
    opportunities: string[]
    threats: string[]
  }
  differentiators: string[]
  recent_developments: Array<{
    title: string
    date: string
    impact: string
  }>
  pricing: {
    model: string
    tiers: any[]
    notes: string
  }
  quadrant_scores: {
    execution: number
    vision: number
    placement: string
  }
  battlecard: {
    weaknesses: string[]
    differentiators: string[]
    win_strategy: string[]
  }
  functionality_matrix: Array<{
    feature: string
    vee_score: number
    competitor_score: number
    notes: string
  }>
  relevance_rationale: string
  website?: string
  logo_url?: string
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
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

    const openaiKey = Deno.env.get('OPENAI_API_KEY')
    if (!openaiKey) {
      throw new Error('OPENAI_API_KEY not found')
    }

    const { productId, forceRescan } = await req.json()
    if (!productId) {
      throw new Error('Product ID is required')
    }

    console.log(`Starting OpenAI competitor discovery for product: ${productId}`)

    // Get organization from product
    const { data: productData, error: productError } = await supabaseClient
      .from('products')
      .select(`
        id, name, description,
        portfolios!inner(
          team_id,
          teams!inner(organization_id)
        )
      `)
      .eq('id', productId)
      .single()

    if (productError || !productData) {
      throw new Error('Product not found or no access')
    }

    const organizationId = (productData.portfolios as any)?.teams?.organization_id

    // Get existing product context
    const [icpData, personasData, messagingData, valuePropsData] = await Promise.all([
      supabaseClient.from('icp_data').select('*').eq('product_id', productId),
      supabaseClient.from('personas').select('*').eq('product_id', productId),
      supabaseClient.from('messaging_frameworks').select('*').eq('product_id', productId),
      supabaseClient.from('value_propositions').select('*').eq('product_id', productId)
    ])

    console.log('Context data loaded:', { 
      icp: icpData.data?.length || 0, 
      personas: personasData.data?.length || 0, 
      messaging: messagingData.data?.length || 0, 
      valueProps: valuePropsData.data?.length || 0 
    })

    // Build rich context for OpenAI
    const context = {
      product: {
        name: productData.name,
        description: productData.description || ''
      },
      icp: icpData.data || [],
      personas: personasData.data || [],
      messaging: messagingData.data || [],
      valueProps: valuePropsData.data || []
    }

    const discoveryPrompt = `You are an AI research analyst tasked with creating a structured, detailed competitor dataset.
The dataset will feed into dashboards (Competitor Hub, Battlecards, Quadrants, Functionality Matrix) and must be aligned to the schema provided.

🎯 Task: Identify the **top 6 competitors most relevant to the given product context**.
Relevance must be determined by ICP, personas, positioning, value propositions, and industry.

---

🗒 Context
Product: ${context.product.name} - ${context.product.description}
ICP: ${JSON.stringify(context.icp.slice(0, 2))}
Personas: ${JSON.stringify(context.personas.slice(0, 3))}
Messaging: ${JSON.stringify(context.messaging.slice(0, 2))}
Value Propositions: ${JSON.stringify(context.valueProps.slice(0, 3))}

---

📦 Required JSON Output Structure:

{
  "competitors": [
    {
      "name": "Company Name",
      "summary": "Brief description focusing on their market position and offerings",
      "tags": ["enterprise", "saas", "automation"],
      "metrics": {
        "market_penetration": 8,
        "functional_breadth": 7,
        "csat": 6,
        "ability_to_execute": 9,
        "innovation_pace": 7,
        "brand": 8
      },
      "threat_score": 8,
      "swot": {
        "strengths": ["Market leader", "Strong brand"],
        "weaknesses": ["High price", "Complex setup"],
        "opportunities": ["SMB expansion", "New integrations"],
        "threats": ["New entrants", "Price pressure"]
      },
      "differentiators": ["AI-powered insights", "Enterprise scalability"],
      "recent_developments": [
        {
          "title": "Series B funding round",
          "date": "2024-01",
          "impact": "Expansion into European markets"
        }
      ],
      "pricing": {
        "model": "subscription",
        "tiers": [{"name": "Professional", "price": "$99/month", "features": ["Advanced analytics", "API access"]}],
        "notes": "Enterprise pricing available on request"
      },
      "quadrant_scores": {
        "execution": 8,
        "vision": 7,
        "placement": "Leader"
      },
      "battlecard": {
        "weaknesses": ["Complex implementation", "Higher cost"],
        "differentiators": ["Superior AI capabilities", "Better user experience"],
        "win_strategy": ["Highlight ease of use", "Demonstrate ROI quickly", "Leverage integration ecosystem"]
      },
      "functionality_matrix": [
        {
          "feature": "Analytics Dashboard",
          "vee_score": 9,
          "competitor_score": 8,
          "notes": "Our dashboard is more intuitive"
        }
      ],
      "relevance_rationale": "Direct competitor serving same ICP with similar value proposition but different approach to market education",
      "website": "https://example.com",
      "logo_url": "https://example.com/logo.png"
    }
  ]
}

---

⚖️ Rules:
– Output exactly 6 competitors ranked by relevance (1-6).
– All scores should be 0-10 scale.
– Provide realistic, research-based insights.
– State "Not Available" if data is missing.
– Mark assumptions as [Inference].
– Ensure valid JSON output only.
– Focus on companies that truly compete for the same customers and use cases.`

    console.log('Calling OpenAI API for competitor research...')
    console.log('Prompt length:', discoveryPrompt.length)

    const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4-turbo-preview',
        messages: [
          { role: 'system', content: 'You are a competitive intelligence expert. Return only valid JSON that matches the exact schema provided.' },
          { role: 'user', content: discoveryPrompt }
        ],
        temperature: 0.2,
        max_tokens: 4000,
        response_format: { type: 'json_object' }
      })
    })

    if (!openaiResponse.ok) {
      const errorBody = await openaiResponse.text()
      console.error('OpenAI API error:', {
        status: openaiResponse.status,
        statusText: openaiResponse.statusText,
        body: errorBody
      })
      throw new Error(`OpenAI API error: ${openaiResponse.status} - ${errorBody}`)
    }

    const openaiData = await openaiResponse.json()
    const aiResponse = openaiData.choices[0].message.content

    console.log('Raw OpenAI response length:', aiResponse.length)

    // Parse JSON response
    let parsedResponse
    try {
      parsedResponse = JSON.parse(aiResponse)
    } catch (e) {
      console.error('Failed to parse OpenAI response as JSON:', e)
      throw new Error('Invalid JSON response from OpenAI')
    }

    const competitors = parsedResponse.competitors || []
    const insertedCompetitors = []

    // Insert competitors into database
    for (let i = 0; i < competitors.length; i++) {
      const competitor = competitors[i]
      try {
        // Check if competitor already exists
        const { data: existing } = await supabaseClient
          .from('comp_competitors')
          .select('id')
          .eq('organization_id', organizationId)
          .eq('name', competitor.name)
          .single()

        let competitorId = existing?.id

        if (!existing || forceRescan) {
          // Insert or update competitor with new schema
          const { data: competitorData, error: competitorError } = await supabaseClient
            .from('comp_competitors')
            .upsert({
              id: existing?.id,
              organization_id: organizationId,
              name: competitor.name,
              blurb: competitor.summary,
              website: competitor.website,
              logo_url: competitor.logo_url,
              tags: competitor.tags || [],
              threat_score: competitor.threat_score,
              relevance_rank: i + 1,
              relevance_rationale: competitor.relevance_rationale,
              quadrant_execution: competitor.quadrant_scores?.execution,
              quadrant_vision: competitor.quadrant_scores?.vision,
              quadrant_placement: competitor.quadrant_scores?.placement,
              swot: competitor.swot || {},
              differentiators: competitor.differentiators || [],
              recent_developments: competitor.recent_developments || [],
              pricing: competitor.pricing || {},
              functionality_matrix: competitor.functionality_matrix || [],
              source: 'AI',
              created_by: 'ai-discovery',
              updated_at: new Date().toISOString()
            })
            .select('id')
            .single()

          if (competitorError) {
            console.error('Error inserting competitor:', competitorError)
            continue
          }

          competitorId = competitorData.id

          // Insert metrics
          if (competitor.metrics) {
            await supabaseClient
              .from('comp_competitor_metrics')
              .upsert({
                organization_id: organizationId,
                competitor_id: competitorId,
                date: new Date().toISOString().split('T')[0],
                ...competitor.metrics
              })
          }

          // Insert battlecard
          if (competitor.battlecard) {
            await supabaseClient
              .from('comp_battlecards')
              .upsert({
                organization_id: organizationId,
                competitor_id: competitorId,
                summary: competitor.summary,
                win_strategy: competitor.battlecard.win_strategy?.join('\n'),
                lose_traps: competitor.battlecard.weaknesses?.join('\n')
              })
          }

          // Log competitor change
          await supabaseClient
            .from('comp_competitor_changes')
            .insert({
              organization_id: organizationId,
              competitor_id: competitorId,
              change_type: existing ? 'product' : 'other',
              summary: existing ? `Updated competitor: ${competitor.name}` : `Discovered new competitor: ${competitor.name}`,
              confidence: 0.9,
              source: 'OpenAI Discovery'
            })
        }

        insertedCompetitors.push({ id: competitorId, name: competitor.name, rank: i + 1 })
      } catch (error) {
        console.error(`Error processing competitor ${competitor.name}:`, error)
      }
    }

    // Log agent activity
    await supabaseClient
      .from('comp_agent_logs')
      .insert({
        organization_id: organizationId,
        worker: 'competitor-discovery-openai',
        routine: 'discovery',
        payload: { 
          product_id: productId, 
          competitors_found: competitors.length,
          competitors_inserted: insertedCompetitors.length,
          force_rescan: forceRescan,
          model: 'gpt-4-turbo-preview'
        },
        status: 'ok'
      })

    console.log(`OpenAI Discovery completed. Found ${competitors.length} competitors, inserted ${insertedCompetitors.length}`)

    return new Response(JSON.stringify({
      success: true,
      competitors_found: competitors.length,
      competitors_inserted: insertedCompetitors.length,
      inserted_competitors: insertedCompetitors,
      model_used: 'gpt-4-turbo-preview'
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('Error in competitor-discovery:', error)
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : String(error),
      success: false 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
