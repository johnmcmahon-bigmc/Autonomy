import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface ProdPadSyncRequest {
  integrationId?: string
  integration_id?: string
  sync_source?: string
}

interface ProdPadIdea {
  id: string
  title: string
  description: string
  status: string
  priority: string
  initiative_id?: string
  created_at: string
  updated_at: string
  [key: string]: any
}

interface ProdPadInitiative {
  id: string
  name: string
  description: string
  status: string
  start_date?: string
  end_date?: string
  created_at: string
  updated_at: string
  [key: string]: any
}

interface ProdPadRoadmap {
  id: string
  name: string
  description: string
  created_at: string
  updated_at: string
  [key: string]: any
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

    const body: ProdPadSyncRequest = await req.json()
    const integrationId = body.integrationId ?? body.integration_id
    const sync_source = body.sync_source ?? 'manual'

    if (!integrationId) {
      return new Response(
        JSON.stringify({ error: 'Missing integrationId' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Get integration details
    const { data: integration, error: integrationError } = await supabaseClient
      .from('integrations')
      .select('access_token')
      .eq('id', integrationId)
      .single()

    if (integrationError || !integration) {
      console.error('Integration not found:', integrationError)
      return new Response(
        JSON.stringify({ error: 'Integration not found' }),
        { 
          status: 404, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    const apiKey = integration.access_token
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: 'No API key configured for integration' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Create sync log entry
    const { data: syncLog, error: logError } = await supabaseClient
      .from('prodpad_sync_logs')
      .insert({
        integration_id: integrationId,
        sync_type: 'full',
        status: 'running',
        sync_source,
      })
      .select('id')
      .single()

    if (logError) {
      console.error('Error creating sync log:', logError)
      throw logError
    }

    console.log('Starting ProdPad sync for integration:', integrationId)
    
    let recordsProcessed = 0
    let recordsCreated = 0
    let recordsUpdated = 0

    try {
      // Sync initiatives
      console.log('Syncing initiatives...')
      const initiativesResponse = await fetch('https://api.prodpad.com/v1/initiatives', {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        }
      })

      if (!initiativesResponse.ok) {
        throw new Error(`Failed to fetch initiatives: ${initiativesResponse.statusText}`)
      }

      const initiativesData = await initiativesResponse.json()
      console.log('ProdPad initiatives API response:', JSON.stringify(initiativesData, null, 2))
      
      // Handle both array and object responses
      const initiatives: ProdPadInitiative[] = Array.isArray(initiativesData) 
        ? initiativesData 
        : (initiativesData.initiatives || [])

      console.log(`Processing ${initiatives.length} initiatives`)

      for (const initiative of initiatives) {
        recordsProcessed++

        const { data: existing } = await supabaseClient
          .from('prodpad_initiatives')
          .select('id')
          .eq('integration_id', integrationId)
          .eq('prodpad_id', initiative.id)
          .single()

        const initiativeData = {
          integration_id: integrationId,
          prodpad_id: String(initiative.id),
          name: initiative.title || initiative.name, // API uses 'title' field
          description: initiative.description,
          status: initiative.state || initiative.status, // API uses 'state' field  
          start_date: initiative.created_at ? new Date(initiative.created_at).toISOString().split('T')[0] : null,
          end_date: initiative.target_date ? new Date(initiative.target_date).toISOString().split('T')[0] : null,
          properties: initiative
        }

        if (existing) {
          await supabaseClient
            .from('prodpad_initiatives')
            .update(initiativeData)
            .eq('id', existing.id)
          recordsUpdated++
        } else {
          await supabaseClient
            .from('prodpad_initiatives')
            .insert(initiativeData)
          recordsCreated++
        }

        // Fetch ideas for this specific initiative
        console.log(`Fetching ideas for initiative ${initiative.id}...`)
        try {
          const ideasResponse = await fetch(`https://api.prodpad.com/v1/initiatives/${initiative.id}/ideas`, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            }
          })

          if (ideasResponse.ok) {
            const ideasData = await ideasResponse.json()
            const ideas: ProdPadIdea[] = ideasData.ideas || []
            
            console.log(`Processing ${ideas.length} ideas for initiative ${initiative.id}`)

            for (const idea of ideas) {
              recordsProcessed++

              const { data: existingIdea } = await supabaseClient
                .from('prodpad_ideas')
                .select('id')
                .eq('integration_id', integrationId)
                .eq('prodpad_id', idea.id)
                .single()

              const ideaData = {
                integration_id: integrationId,
                prodpad_id: String(idea.id),
                title: idea.title,
                description: idea.description,
                status: idea.state || idea.status,
                priority: idea.priority,
                initiative_id: String(initiative.id), // Properly link to initiative
                created_date: idea.created_at ? new Date(idea.created_at).toISOString() : null,
                last_modified_date: idea.updated_at ? new Date(idea.updated_at).toISOString() : null,
                properties: idea
              }

              if (existingIdea) {
                await supabaseClient
                  .from('prodpad_ideas')
                  .update(ideaData)
                  .eq('id', existingIdea.id)
                recordsUpdated++
              } else {
                await supabaseClient
                  .from('prodpad_ideas')
                  .insert(ideaData)
                recordsCreated++
              }
            }
          } else {
            console.log(`No ideas found for initiative ${initiative.id} or API error: ${ideasResponse.statusText}`)
          }
        } catch (ideaError) {
          console.error(`Error fetching ideas for initiative ${initiative.id}:`, ideaError)
          // Continue with other initiatives
        }
      }

      // Sync roadmaps
      console.log('Syncing roadmaps...')
      const roadmapsResponse = await fetch('https://api.prodpad.com/v1/roadmaps', {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        }
      })

      if (!roadmapsResponse.ok) {
        throw new Error(`Failed to fetch roadmaps: ${roadmapsResponse.statusText}`)
      }

      const roadmapsData = await roadmapsResponse.json()
      console.log('ProdPad roadmaps API response structure:', Object.keys(roadmapsData))
      
      // Handle both array and object responses  
      const roadmaps: ProdPadRoadmap[] = Array.isArray(roadmapsData)
        ? roadmapsData
        : (roadmapsData.roadmaps || [])

      console.log(`Processing ${roadmaps.length} roadmaps`)

      for (const roadmap of roadmaps) {
        recordsProcessed++

        const { data: existing } = await supabaseClient
          .from('prodpad_roadmaps')
          .select('id')
          .eq('integration_id', integrationId)
          .eq('prodpad_id', roadmap.id)
          .single()

        const roadmapData = {
          integration_id: integrationId,
          prodpad_id: String(roadmap.id),
          name: roadmap.name || roadmap.title,
          description: roadmap.description,
          properties: roadmap
        }

        if (existing) {
          await supabaseClient
            .from('prodpad_roadmaps')
            .update(roadmapData)
            .eq('id', existing.id)
          recordsUpdated++
        } else {
          await supabaseClient
            .from('prodpad_roadmaps')
            .insert(roadmapData)
          recordsCreated++
        }
      }

      // Update sync log with success
      await supabaseClient
        .from('prodpad_sync_logs')
        .update({
          status: 'completed',
          completed_at: new Date().toISOString(),
          records_processed: recordsProcessed,
          records_created: recordsCreated,
          records_updated: recordsUpdated
        })
        .eq('id', syncLog.id)

      // Update integration last sync timestamp
      await supabaseClient
        .from('integrations')
        .update({ last_synced_at: new Date().toISOString() })
        .eq('id', integrationId)

      console.log(`ProdPad sync completed successfully. Processed: ${recordsProcessed}, Created: ${recordsCreated}, Updated: ${recordsUpdated}`)

      return new Response(
        JSON.stringify({ 
          success: true,
          recordsProcessed,
          recordsCreated,
          recordsUpdated,
          message: 'ProdPad sync completed successfully'
        }),
        { 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )

    } catch (syncError) {
      console.error('Error during ProdPad sync:', syncError)
      
      // Update sync log with error
      await supabaseClient
        .from('prodpad_sync_logs')
        .update({
          status: 'failed',
          completed_at: new Date().toISOString(),
          error_message: (syncError as Error).message,
          records_processed: recordsProcessed,
          records_created: recordsCreated,
          records_updated: recordsUpdated
        })
        .eq('id', syncLog.id)

      throw syncError
    }

  } catch (error) {
    console.error('ProdPad sync error:', error)
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  }
})