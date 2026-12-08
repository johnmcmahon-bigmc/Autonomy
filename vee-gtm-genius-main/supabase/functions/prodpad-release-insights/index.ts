
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface ReleaseInsightsRequest {
  launchId: string
  initiativeId: string
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { launchId, initiativeId }: ReleaseInsightsRequest = await req.json()
    console.log(`🚀 Starting prodpad-release-insights for launch: ${launchId}, initiative: ${initiativeId}`)

    if (!launchId || !initiativeId) {
      return new Response(
        JSON.stringify({ error: 'Missing launchId or initiativeId' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Get launch details to find product and integration
    const { data: launch, error: launchError } = await supabaseClient
      .from('launches')
      .select('product_id')
      .eq('id', launchId)
      .single()

    if (launchError) {
      console.error('❌ Error fetching launch:', launchError)
      throw launchError
    }
    console.log(`✅ Found launch with product_id: ${launch.product_id}`)

    // Get ProdPad integration for this product
    const { data: integration, error: integrationError } = await supabaseClient
      .from('integrations')
      .select('id, access_token')
      .eq('product_id', launch.product_id)
      .eq('integration_type', 'prodpad')
      .single()

    if (integrationError) {
      console.error('❌ Error fetching ProdPad integration:', integrationError)
      throw integrationError
    }
    console.log(`✅ Found ProdPad integration: ${integration.id}`)

    // Get initiative details - first try by prodpad_id, then fallback to local id
    let initiative = null;
    let initiativeError = null;
    
    // Try by prodpad_id first
    const { data: initiativeByProdPadId } = await supabaseClient
      .from('prodpad_initiatives')
      .select('*')
      .eq('integration_id', integration.id)
      .eq('prodpad_id', initiativeId)
      .single()

    if (initiativeByProdPadId) {
      console.log(`✅ Found initiative by ProdPad ID: ${initiativeByProdPadId.name}`)
      initiative = initiativeByProdPadId;
    } else {
      // Fallback to local id (for existing data)
      const { data: initiativeByLocalId, error: localError } = await supabaseClient
        .from('prodpad_initiatives')
        .select('*')
        .eq('integration_id', integration.id)
        .eq('id', initiativeId)
        .single()
      
      if (initiativeByLocalId) {
        console.log(`✅ Found initiative by local ID: ${initiativeByLocalId.name}`)
        initiative = initiativeByLocalId;
      } else {
        console.log(`⚠️ Initiative not found by either prodpad_id (${initiativeId}) or local id`)
        initiativeError = localError;
      }
    }

    if (!initiative) {
      console.error('❌ Error fetching initiative:', initiativeError)
      throw new Error(`Initiative ${initiativeId} not found`)
    }

    // Get ideas linked to this initiative from database
    console.log(`🔍 Looking for ideas with initiative_id: ${initiative.prodpad_id || initiativeId}`)
    const { data: ideas, error: ideasError } = await supabaseClient
      .from('prodpad_ideas')
      .select('*')
      .eq('integration_id', integration.id)
      .eq('initiative_id', initiative.prodpad_id || initiativeId)

    if (ideasError) {
      console.error('❌ Error fetching ideas from database:', ideasError)
      throw ideasError
    }

    console.log(`📊 Database query results: Found ${ideas?.length || 0} ideas`)
    if (ideas && ideas.length > 0) {
      console.log(`💡 Ideas found:`, ideas.map(idea => ({ 
        id: idea.prodpad_id, 
        title: idea.title, 
        status: idea.status,
        initiative_id: idea.initiative_id 
      })))
    }

    // If no ideas found in database, try to fetch directly from ProdPad API as fallback
    let finalIdeas = ideas || []
    if (!finalIdeas || finalIdeas.length === 0) {
      console.log('🔄 No ideas in database, attempting API fallback...')
      try {
        const apiUrl = `https://api.prodpad.com/v1/initiatives/${initiative.prodpad_id || initiativeId}/ideas`
        console.log(`🌐 Calling ProdPad API: ${apiUrl}`)
        
        const response = await fetch(apiUrl, {
          headers: {
            'Authorization': `Bearer ${integration.access_token}`,
            'Content-Type': 'application/json'
          }
        })

        if (response.ok) {
          const apiData = await response.json()
          console.log(`📡 API returned status: ${response.status}`)
          console.log(`📡 API response structure:`, Object.keys(apiData))
          console.log(`📡 API returned ${apiData.ideas?.length || 0} ideas`)
          
          if (apiData.success && apiData.ideas) {
            // Map API ideas to our format
            finalIdeas = apiData.ideas.map((idea: any) => ({
              id: `api-${idea.id}`,
              title: idea.title,
              description: idea.description,
              priority: idea.impact_scaled || 'medium',
              status: idea.state || 'backlog'
            }))
            console.log(`✅ Mapped ${finalIdeas.length} ideas from API`)
          }
        } else {
          console.error(`❌ ProdPad API call failed: ${response.status} ${response.statusText}`)
          const errorText = await response.text()
          console.error(`❌ API error response: ${errorText}`)
        }
      } catch (apiError) {
        console.error('❌ Error calling ProdPad API:', apiError)
        // Continue with empty ideas rather than failing completely
      }
    }

    console.log(`🎯 Final ideas count: ${finalIdeas.length}`)

    // Generate insights from initiative and ideas
    const insights = {
      releaseOverview: {
        title: initiative.name,
        description: initiative.description || 'No description available',
        timeline: {
          startDate: initiative.start_date,
          endDate: initiative.end_date
        },
        status: initiative.status || 'active'
      },
      featureBreakdown: finalIdeas.map(idea => ({
        title: idea.title,
        description: idea.description,
        priority: idea.priority || 'medium',
        status: idea.status || 'backlog',
        estimatedEffort: 'TBD' // Could be enhanced with actual data
      })),
      keyMetrics: {
        totalFeatures: finalIdeas.length,
        completedFeatures: finalIdeas.filter(idea => 
          ['shipped', 'completed', 'done'].includes(idea.status?.toLowerCase() || '')
        ).length,
        inProgressFeatures: finalIdeas.filter(idea => 
          ['in progress', 'development', 'building'].includes(idea.status?.toLowerCase() || '')
        ).length,
        plannedFeatures: finalIdeas.filter(idea => 
          ['planned', 'backlog', 'todo'].includes(idea.status?.toLowerCase() || '')
        ).length
      },
      riskAssessment: {
        technicalComplexity: 'Medium', // Default assessment
        marketReadiness: 'High',
        competitiveWindow: 'Optimal',
        resourceAvailability: 'Adequate'
      }
    }

    console.log(`✅ Generated insights with ${insights.featureBreakdown.length} features`)

    return new Response(
      JSON.stringify({ 
        success: true, 
        insights,
        message: 'Release insights generated successfully' 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )

  } catch (error) {
    console.error('💥 Release insights error:', error)
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  }
})
