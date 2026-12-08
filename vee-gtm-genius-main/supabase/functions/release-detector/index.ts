import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0'
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Initialize Supabase client
const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const supabase = createClient(supabaseUrl, supabaseServiceRoleKey)

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  // Security check - only allow requests from allowed origins
  const origin = req.headers.get('origin')
  const allowedOrigins = [
    'https://lovable.dev', 
    'http://localhost:5173', 
    'http://localhost:3000',
    // Allow preview domains
    'https://gpt-pilot-main.lovableproject.com',
    'https://gpt-pilot-main-delta.lovableproject.com'
  ]
  
  // Allow any .lovableproject.com subdomain for previews
  const isLovablePreview = origin && origin.includes('.lovableproject.com')
  
  if (origin && !allowedOrigins.includes(origin) && !isLovablePreview) {
    return new Response(JSON.stringify({ error: 'Unauthorized origin' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  try {
    console.log('Starting release detection...')

    // Get all Linear integrations
    const { data: integrations, error: integrationsError } = await supabase
      .from('integrations')
      .select('*')
      .eq('integration_type', 'linear')

    if (integrationsError) throw integrationsError

    const events = []
    const today = new Date().toISOString().split('T')[0]
    
    for (const integration of integrations || []) {
      console.log(`Checking releases for product ${integration.product_id}`)

      // Check for newly shipped releases (completed in last 24 hours)
      const { data: shippedReleases, error: shippedError } = await supabase
        .from('linear_projects')
        .select('*')
        .eq('integration_id', integration.id)
        .eq('status', 'completed')
        .gte('completed_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())

      if (shippedError) {
        console.error('Error fetching shipped releases:', shippedError)
        continue
      }

      // Check for upcoming releases (target date within next 7 days)
      const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      const { data: upcomingReleases, error: upcomingError } = await supabase
        .from('linear_projects')
        .select('*')
        .eq('integration_id', integration.id)
        .in('status', ['in_progress', 'todo', 'planned', 'backlog'])
        .gte('target_date', today)
        .lte('target_date', nextWeek)

      if (upcomingError) {
        console.error('Error fetching upcoming releases:', upcomingError)
        continue
      }

      // Create events for shipped releases
      for (const release of shippedReleases || []) {
        // Find or create knowledge entity for this release
        const { data: existingEntity } = await supabase
          .from('knowledge_entities')
          .select('id')
          .eq('entity_type', 'Release')
          .eq('source_id', release.linear_id)
          .single()

        let entityId = existingEntity?.id

        if (!entityId) {
          const { data: newEntity, error: entityError } = await supabase
            .from('knowledge_entities')
            .insert({
              entity_type: 'Release',
              entity_id: release.linear_id,
              name: release.name,
              description: release.description,
              properties: {
                status: release.status,
                start_date: release.start_date,
                target_date: release.target_date,
                completed_at: release.completed_at,
                team_id: release.team_id,
                linear_id: release.linear_id
              },
              source_type: 'integration',
              source_id: release.linear_id,
              product_id: integration.product_id,
              created_by: 'system'
            })
            .select('id')
            .single()

          if (entityError) {
            console.error('Error creating entity:', entityError)
            continue
          }
          entityId = newEntity.id
        }

        // Create knowledge event for shipped release
        const { error: eventError } = await supabase
          .from('knowledge_events')
          .upsert({
            event_type: 'RELEASE_SHIPPED',
            entity_id: entityId,
            product_id: integration.product_id,
            event_data: {
              release_name: release.name,
              release_id: release.linear_id,
              completed_at: release.completed_at,
              description: release.description,
              integration_id: integration.id
            },
            processing_status: 'pending'
          })

        if (!eventError) {
          events.push({
            type: 'RELEASE_SHIPPED',
            release: release.name,
            product_id: integration.product_id
          })
        }
      }

      // Create events for upcoming releases
      for (const release of upcomingReleases || []) {
        // Find or create knowledge entity for this release
        const { data: existingEntity } = await supabase
          .from('knowledge_entities')
          .select('id')
          .eq('entity_type', 'Release')
          .eq('source_id', release.linear_id)
          .single()

        let entityId = existingEntity?.id

        if (!entityId) {
          const { data: newEntity, error: entityError } = await supabase
            .from('knowledge_entities')
            .insert({
              entity_type: 'Release',
              entity_id: release.linear_id,
              name: release.name,
              description: release.description,
              properties: {
                status: release.status,
                start_date: release.start_date,
                target_date: release.target_date,
                team_id: release.team_id,
                linear_id: release.linear_id
              },
              source_type: 'integration',
              source_id: release.linear_id,
              product_id: integration.product_id,
              created_by: 'system'
            })
            .select('id')
            .single()

          if (entityError) {
            console.error('Error creating entity:', entityError)
            continue
          }
          entityId = newEntity.id
        }

        // Create knowledge event for upcoming release
        const { error: eventError } = await supabase
          .from('knowledge_events')
          .upsert({
            event_type: 'RELEASE_SCHEDULED',
            entity_id: entityId,
            product_id: integration.product_id,
            event_data: {
              release_name: release.name,
              release_id: release.linear_id,
              target_date: release.target_date,
              description: release.description,
              integration_id: integration.id,
              days_until_release: Math.ceil((new Date(release.target_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
            },
            processing_status: 'pending'
          })

        if (!eventError) {
          events.push({
            type: 'RELEASE_SCHEDULED',
            release: release.name,
            product_id: integration.product_id,
            target_date: release.target_date
          })
        }
      }
    }

    // Trigger event processor for pending events
    if (events.length > 0) {
      const { error: processorError } = await supabase.functions.invoke('event-processor', {
        body: { trigger: 'release_detection' }
      })
      
      if (processorError) {
        console.error('Error triggering event processor:', processorError)
      }
    }

    console.log(`Release detection completed. Found ${events.length} events.`)

    return new Response(JSON.stringify({ 
      success: true,
      events_created: events.length,
      events: events
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (error) {
    console.error('Release detection error:', error)
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})