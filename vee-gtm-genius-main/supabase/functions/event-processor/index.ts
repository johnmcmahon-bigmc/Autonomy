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

const openaiApiKey = Deno.env.get('OPENAI_API_KEY')

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    console.log('Starting event processing...')

    // Get pending events
    const { data: events, error: eventsError } = await supabase
      .from('knowledge_events')
      .select('*')
      .eq('processing_status', 'pending')
      .order('created_at', { ascending: true })
      .limit(10)

    if (eventsError) throw eventsError

    const processedEvents = []

    for (const event of events || []) {
      console.log(`Processing event: ${event.event_type} for product ${event.product_id}`)

      try {
        // Mark as processing
        await supabase
          .from('knowledge_events')
          .update({ processing_status: 'processing' })
          .eq('id', event.id)

        if (event.event_type === 'RELEASE_SHIPPED') {
          await processReleaseShipped(event)
        } else if (event.event_type === 'RELEASE_SCHEDULED') {
          await processReleaseScheduled(event)
        }

        // Mark as completed
        await supabase
          .from('knowledge_events')
          .update({ 
            processing_status: 'completed',
            processed_at: new Date().toISOString()
          })
          .eq('id', event.id)

        processedEvents.push(event.id)

      } catch (error) {
        console.error(`Error processing event ${event.id}:`, error)
        
        // Mark as failed
        await supabase
          .from('knowledge_events')
          .update({ 
            processing_status: 'failed',
            metadata: { error: (error as Error).message }
          })
          .eq('id', event.id)
      }
    }

    return new Response(JSON.stringify({ 
      success: true,
      processed_events: processedEvents.length
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (error) {
    console.error('Event processor error:', error)
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})

async function processReleaseShipped(event: any) {
  console.log('Processing RELEASE_SHIPPED event:', event.event_data.release_name)
  
  // Get product context
  const context = await getProductContext(event.product_id)
  
  // 1. Create Notion sales discovery article
  await createNotionSalesArticle(event, context)
  
  // 2. Update competitor battlecards
  await updateCompetitorBattlecards(event, context)
  
  // 3. Update HubSpot with sales and CS notes
  await updateHubSpotNotes(event, context)
}

async function processReleaseScheduled(event: any) {
  console.log('Processing RELEASE_SCHEDULED event:', event.event_data.release_name)
  
  const context = await getProductContext(event.product_id)
  
  // For upcoming releases, create preparation content
  // 1. Create Notion preparation article
  await createNotionPrepArticle(event, context)
  
  // 2. Prepare HubSpot talking points
  await prepareHubSpotTalkingPoints(event, context)
}

async function getProductContext(productId: string) {
  // Get comprehensive product context from knowledge graph
  const { data: productContext, error } = await supabase
    .from('product_context_view')
    .select('*')
    .eq('product_id', productId)

  if (error) {
    console.error('Error fetching product context:', error)
    return { entities: [], relationships: [] }
  }

  return {
    product: productContext?.find(e => e.entity_type === 'Product'),
    personas: productContext?.filter(e => e.entity_type === 'Persona') || [],
    competitors: productContext?.filter(e => e.entity_type === 'Competitor') || [],
    features: productContext?.filter(e => e.entity_type === 'Feature') || [],
    releases: productContext?.filter(e => e.entity_type === 'Release') || []
  }
}

async function createNotionSalesArticle(event: any, context: any) {
  if (!openaiApiKey) {
    console.warn('OpenAI API key not found, skipping content generation')
    return
  }

  const releaseData = event.event_data
  
  // Generate sales discovery questions using AI
  const prompt = `Based on this new product release, generate 10 strategic sales discovery questions that sales reps should ask prospects:

Release: ${releaseData.release_name}
Description: ${releaseData.description}
Product: ${context.product?.name}
Target Personas: ${context.personas.map((p: any) => p.name).join(', ')}
Competitors: ${context.competitors.map((c: any) => c.name).join(', ')}

Focus on:
- How this release addresses specific pain points
- Competitive differentiation opportunities
- Value discovery questions
- Technical requirements and fit

Format as a structured list with context for each question.`

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-5-2025-08-07',
        messages: [
          { role: 'system', content: 'You are an expert sales enablement specialist creating practical discovery questions for B2B sales teams.' },
          { role: 'user', content: prompt }
        ],
        max_completion_tokens: 1500
      }),
    })

    const data = await response.json()
    const generatedContent = data.choices[0].message.content

    // Find Notion integration for this product
    const { data: notionIntegration } = await supabase
      .from('integrations')
      .select('*')
      .eq('product_id', event.product_id)
      .eq('integration_type', 'notion')
      .single()

    if (notionIntegration) {
      // Create Notion page via notion-sync function
      await supabase.functions.invoke('notion-sync', {
        body: {
          operation: 'push',
          integration_id: notionIntegration.id,
          product_id: event.product_id,
          object_type: 'sales_discovery',
          content: {
            title: `Sales Discovery Questions - ${releaseData.release_name}`,
            content: generatedContent,
            release_name: releaseData.release_name,
            created_for: 'RELEASE_SHIPPED'
          }
        }
      })
    }

  } catch (error) {
    console.error('Error creating Notion sales article:', error)
  }
}

async function updateCompetitorBattlecards(event: any, context: any) {
  // For each competitor, update battlecards with new capabilities
  for (const competitor of context.competitors) {
    if (!openaiApiKey) continue

    const prompt = `Update the competitive battlecard against ${competitor.name} based on this new release:

Release: ${event.event_data.release_name}
Description: ${event.event_data.description}
Our Product: ${context.product?.name}

Current competitor info:
- Threat Score: ${competitor.properties.threat_score}
- Market Position: ${competitor.properties.category}
- Known strengths: ${competitor.properties.tags?.join(', ')}

Generate:
1. New competitive advantages we now have
2. Updated positioning against this competitor
3. Key differentiators to highlight
4. Potential competitor responses to anticipate

Keep it concise and actionable for sales teams.`

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${openaiApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gpt-5-2025-08-07',
          messages: [
            { role: 'system', content: 'You are a competitive intelligence expert creating actionable battlecard updates.' },
            { role: 'user', content: prompt }
          ],
          max_completion_tokens: 1000
        }),
      })

      const data = await response.json()
      const battlecardUpdate = data.choices[0].message.content

      // Update competitor entity with new battlecard info
      const existingBattlecard = competitor.properties.battlecard || ''
      const updatedBattlecard = `${existingBattlecard}\n\n--- UPDATE: ${event.event_data.release_name} (${new Date().toDateString()}) ---\n${battlecardUpdate}`

      await supabase
        .from('knowledge_entities')
        .update({
          properties: {
            ...competitor.properties,
            battlecard: updatedBattlecard,
            last_battlecard_update: new Date().toISOString(),
            updated_for_release: event.event_data.release_name
          }
        })
        .eq('id', competitor.id)

    } catch (error) {
      console.error(`Error updating battlecard for ${competitor.name}:`, error)
    }
  }
}

async function updateHubSpotNotes(event: any, context: any) {
  if (!openaiApiKey) return

  // Generate sales and CS talking points
  const salesPrompt = `Create HubSpot-ready talking points for SALES teams about this new release:

Release: ${event.event_data.release_name}
Description: ${event.event_data.description}
Target Personas: ${context.personas.map((p: any) => `${p.name} (${p.properties.role_title})`).join(', ')}

Focus on:
- Value proposition for each persona
- ROI/business impact messaging
- Competitive advantages
- When to bring up this capability in sales conversations

Format as concise bullet points ready to paste into HubSpot contact records.`

  const csPrompt = `Create HubSpot-ready talking points for CUSTOMER SUCCESS teams about this new release:

Release: ${event.event_data.release_name}
Description: ${event.event_data.description}
Existing Features: ${context.features.map((f: any) => f.name).join(', ')}

Focus on:
- How to introduce this to existing customers
- Adoption strategies and best practices
- Upsell/expansion opportunities
- Implementation guidance

Format as concise bullet points ready to paste into HubSpot contact records.`

  try {
    const [salesResponse, csResponse] = await Promise.all([
      fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${openaiApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gpt-5-2025-08-07',
          messages: [
            { role: 'system', content: 'You are a sales enablement expert creating practical talking points.' },
            { role: 'user', content: salesPrompt }
          ],
          max_completion_tokens: 800
        }),
      }),
      fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${openaiApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gpt-5-2025-08-07',
          messages: [
            { role: 'system', content: 'You are a customer success expert creating practical guidance.' },
            { role: 'user', content: csPrompt }
          ],
          max_completion_tokens: 800
        }),
      })
    ])

    const [salesData, csData] = await Promise.all([
      salesResponse.json(),
      csResponse.json()
    ])

    const salesContent = salesData.choices[0].message.content
    const csContent = csData.choices[0].message.content

    // Find HubSpot integration
    const { data: hubspotIntegration } = await supabase
      .from('integrations')
      .select('*')
      .eq('product_id', event.product_id)
      .eq('integration_type', 'hubspot')
      .single()

    if (hubspotIntegration) {
      // Store the talking points in the database for HubSpot sync
      await supabase.from('documents').insert([
        {
          name: `Sales Talking Points - ${event.event_data.release_name}`,
          file_type: 'text/plain',
          file_path: `sales-talking-points-${event.event_data.release_id}`,
          product_id: event.product_id,
          category: 'sales_enablement',
          source_type: 'ai_generated',
          source_id: event.id,
          extracted_text: salesContent,
          metadata: {
            release_id: event.event_data.release_id,
            release_name: event.event_data.release_name,
            target_team: 'sales',
            event_type: 'RELEASE_SHIPPED'
          }
        },
        {
          name: `CS Talking Points - ${event.event_data.release_name}`,
          file_type: 'text/plain',
          file_path: `cs-talking-points-${event.event_data.release_id}`,
          product_id: event.product_id,
          category: 'customer_success',
          source_type: 'ai_generated',
          source_id: event.id,
          extracted_text: csContent,
          metadata: {
            release_id: event.event_data.release_id,
            release_name: event.event_data.release_name,
            target_team: 'customer_success',
            event_type: 'RELEASE_SHIPPED'
          }
        }
      ])
    }

  } catch (error) {
    console.error('Error generating HubSpot talking points:', error)
  }
}

async function createNotionPrepArticle(event: any, context: any) {
  // Similar to sales article but focused on preparation for upcoming release
  console.log('Creating Notion prep article for upcoming release')
}

async function prepareHubSpotTalkingPoints(event: any, context: any) {
  // Prepare talking points for upcoming release
  console.log('Preparing HubSpot talking points for upcoming release')
}