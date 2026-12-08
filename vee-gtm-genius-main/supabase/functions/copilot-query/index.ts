import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0'
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import "https://deno.land/x/xhr@0.1.0/mod.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Initialize Supabase client
const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const supabase = createClient(supabaseUrl, supabaseServiceRoleKey)

const lovableApiKey = Deno.env.get('LOVABLE_API_KEY')

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    // Derive user identity from JWT instead of request body
    const token = req.headers.get('Authorization')?.replace('Bearer ', '')
    if (!token) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const supabaseAuth = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY') ?? '')
    const { data: claimsData, error: claimsError } = await supabaseAuth.auth.getUser(token)
    if (claimsError || !claimsData?.user) {
      return new Response(JSON.stringify({ error: 'Invalid or expired token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }
    const user_id = claimsData.user.id

    const { query, product_id } = await req.json()

    if (!query || !product_id) {
      return new Response(JSON.stringify({ error: 'Missing required parameters' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    console.log(`Copilot query: "${query}" for product ${product_id}`)

    // Set RLS context with verified user identity
    await supabase.rpc('set_current_clerk_user_id', { user_id })

    // Robust semantic search with fallback to LIKE search
    let searchResults: any[] = []
    let searchError: any = null
    
    try {
      // Try FTS first, but sanitize the query
      const sanitizedQuery = query.replace(/[&|!:*'"()]/g, ' ').trim()
      if (sanitizedQuery) {
        const { data, error } = await supabase
          .from('product_context_view')
          .select('*')
          .eq('product_id', product_id)
          .textSearch('search_vector', sanitizedQuery, { config: 'english' })
          .limit(10)
        
        searchResults = data || []
        searchError = error
      }
    } catch (ftsError) {
      console.log('FTS failed, falling back to LIKE search:', ftsError)
      searchError = ftsError
    }

    // Fallback to LIKE search if FTS fails or returns no results
    if (searchError || !searchResults?.length) {
      console.log('Using LIKE search fallback')
      const { data, error } = await supabase
        .from('product_context_view')
        .select('*')
        .eq('product_id', product_id)
        .or(`name.ilike.%${query.replace(/[(),.*%]/g, '')}%,description.ilike.%${query.replace(/[(),.*%]/g, '')}%`)
        .limit(10)
      
      searchResults = data || []
      searchError = error
      
      if (searchError) {
        console.error('Fallback search error:', searchError)
      }
    }

    // Get organization_id from product_id to access org-scoped data
    const { data: productData } = await supabase
      .from('products')
      .select(`
        id,
        portfolios!inner(
          team_id,
          teams!inner(
            organization_id
          )
        )
      `)
      .eq('id', product_id)
      .single()

    const organization_id = (productData?.portfolios as any)?.teams?.organization_id

    // Get recent releases and events
    const { data: recentEvents } = await supabase
      .from('knowledge_events')
      .select('*')
      .eq('product_id', product_id)
      .order('created_at', { ascending: false })
      .limit(5)

    // Get competitor information from new comp_competitors table
    const { data: competitors } = organization_id ? await supabase
      .from('comp_competitors')
      .select('*')
      .eq('organization_id', organization_id)
      .order('relevance_rank', { ascending: true, nullsFirst: false })
      .limit(10) : { data: [] }
    
    // Get personas from new personas table  
    const { data: personas } = await supabase
      .from('personas')
      .select('*')
      .eq('product_id', product_id)

    // Build context for AI
    const context = {
      product: searchResults?.find(r => r.entity_type === 'Product'),
      relevant_entities: searchResults || [],
      recent_events: recentEvents || [],
      competitors: competitors || [],
      personas: personas || []
    }

    // Enhanced pattern matching for quick responses
    const quickPatterns = [
      { pattern: /what.*competitor/i, type: 'competitors' },
      { pattern: /who.*competitor/i, type: 'competitors' },
      { pattern: /who.*target/i, type: 'personas' },
      { pattern: /what.*persona/i, type: 'personas' },
      { pattern: /what.*feature/i, type: 'features' },
      { pattern: /what.*capability/i, type: 'features' },
      { pattern: /when.*release/i, type: 'releases' },
      { pattern: /latest.*release/i, type: 'releases' },
      { pattern: /recent.*launch/i, type: 'releases' }
    ]

    const matchedPattern = quickPatterns.find(p => p.pattern.test(query))
    const hasBasicData = context.competitors.length > 0 || context.personas.length > 0 || context.recent_events.length > 0

    // Use quick response if pattern matches and we have data, OR if no Lovable AI key
    let response: string | undefined
    let queryType = 'complex'
    if ((matchedPattern && hasBasicData) || !lovableApiKey) {
      response = generateQuickResponse(query, context, matchedPattern?.type)
      queryType = 'quick'
    } else if (lovableApiKey) {
      // AI-powered response for complex queries
      response = await generateAIResponse(query, context)
      queryType = 'ai'
    }

    // Log for debugging
    console.log(`Query processed: type=${queryType}, pattern=${matchedPattern?.type || 'none'}, response_length=${response?.length || 0}`)

    return new Response(JSON.stringify({ 
      answer: response || "I couldn't generate a response. Please try rephrasing your question.",
      sources: searchResults?.slice(0, 3) || [],
      query_type: queryType,
      debug_info: {
        search_results_count: searchResults?.length || 0,
        competitors_count: context.competitors.length,
        personas_count: context.personas.length,
        events_count: context.recent_events.length
      }
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (error) {
    console.error('Copilot query error:', error)
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})

function generateQuickResponse(query: string, context: any, focusType?: string): string {
  const lowerQuery = query.toLowerCase()
  
  // Focus on specific type if provided
  if (focusType === 'competitors' || lowerQuery.includes('competitor')) {
    const competitors = context.competitors
    if (competitors.length === 0) {
      return "No competitors are currently tracked for this product. You can add competitors in the Competitors section."
    }
    const topCompetitor = competitors[0]
    const threatScore = topCompetitor?.threat_score
    return `Key competitors include: ${competitors.map((c: any) => c.name).slice(0, 3).join(', ')}${competitors.length > 3 ? ' and others' : ''}. ${topCompetitor?.name} ${threatScore ? `has a threat score of ${threatScore}` : 'is a primary competitor'}.`
  }

  if (focusType === 'personas' || lowerQuery.includes('target') || lowerQuery.includes('persona')) {
    const personas = context.personas
    if (personas.length === 0) {
      return "No target personas are currently defined for this product. You can create personas in the Personas section."
    }
    return `Target personas include: ${personas.map((p: any) => `${p.name} (${p.role_title || 'Unknown role'})`).slice(0, 3).join(', ')}${personas.length > 3 ? ' and others' : ''}.`
  }

  if (focusType === 'features' || lowerQuery.includes('feature') || lowerQuery.includes('capability')) {
    const features = context.relevant_entities.filter((e: any) => e.entity_type === 'Feature')
    if (features.length === 0) {
      const productInfo = context.product
      if (productInfo?.description) {
        return `Based on the product information: ${productInfo.description}. For detailed feature information, try asking about specific capabilities.`
      }
      return "No specific features found. You may want to ask about recent releases or product capabilities, or add more product information."
    }
    return `Key features include: ${features.map((f: any) => f.name).slice(0, 5).join(', ')}.`
  }

  if (focusType === 'releases' || lowerQuery.includes('release') || lowerQuery.includes('launch')) {
    const releases = context.recent_events.filter((e: any) => e.event_type?.includes('RELEASE'))
    if (releases.length === 0) {
      return "No recent releases found. You can track releases through integrations like Linear or ProdPad."
    }
    const latest = releases[0]
    const releaseName = latest.event_data?.release_name || latest.name || 'Unknown'
    const isShipped = latest.event_type === 'RELEASE_SHIPPED'
    return `Latest release: ${releaseName}. ${isShipped ? 'Recently shipped' : 'Scheduled for release'}. ${releases.length > 1 ? `Plus ${releases.length - 1} other recent releases.` : ''}`
  }

  // Generic fallback with helpful suggestions
  const dataTypes = []
  if (context.competitors.length > 0) dataTypes.push(`${context.competitors.length} competitor${context.competitors.length === 1 ? '' : 's'}`)
  if (context.personas.length > 0) dataTypes.push(`${context.personas.length} persona${context.personas.length === 1 ? '' : 's'}`)
  if (context.recent_events.length > 0) dataTypes.push(`${context.recent_events.length} recent event${context.recent_events.length === 1 ? '' : 's'}`)
  
  if (dataTypes.length === 0) {
    return "I don't have much product information yet. Try adding competitors, personas, or connecting integrations like Linear or ProdPad to get better answers."
  }
  
  return `I found ${dataTypes.join(', ')} in your product data. Try asking specific questions like "Who are our competitors?" or "What are our target personas?"`
}

async function generateAIResponse(query: string, context: any): Promise<string> {
  const systemPrompt = `You are a sales copilot for a SaaS product. Answer questions quickly and accurately based on the provided context. 

Product Context:
- Product: ${context.product?.name || 'Unknown'}
- Description: ${context.product?.description || 'No description available'}

Recent Activity:
${context.recent_events.map((e: any) => `- ${e.event_type}: ${e.event_data?.release_name || 'Unknown'}`).join('\n')}

Competitors:
${context.competitors.map((c: any) => `- ${c.name}: Threat score ${c.threat_score || 'N/A'}`).join('\n')}

Target Personas:
${context.personas.map((p: any) => `- ${p.name} (${p.role_title || 'Unknown role'})`).join('\n')}

Relevant Information:
${context.relevant_entities.map((e: any) => `- ${e.entity_type}: ${e.name} - ${e.description || 'No description'}`).join('\n')}

Guidelines:
- Keep responses concise and actionable
- Include specific details when available
- If information is missing, suggest where to find it
- Focus on sales-relevant insights`

  try {
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: query }
        ],
      }),
    })

    if (!response.ok) {
      if (response.status === 429) {
        throw new Error('Rate limit exceeded. Please try again in a moment.')
      }
      if (response.status === 402) {
        throw new Error('AI credits exhausted. Please add more credits.')
      }
      const error = await response.text()
      console.error('Lovable AI error:', error)
      throw new Error(`AI service error: ${response.status}`)
    }

    const data = await response.json()
    return data.choices[0].message.content

  } catch (error) {
    console.error('Error generating AI response:', error)
    return generateQuickResponse(query, context)
  }
}