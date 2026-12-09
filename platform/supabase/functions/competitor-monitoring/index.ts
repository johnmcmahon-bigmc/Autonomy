
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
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

    const { organizationId, productId } = await req.json()
    
    console.log(`Starting competitor monitoring for org: ${organizationId}`)

    // Get existing competitors
    const { data: competitors } = await supabaseClient
      .from('comp_competitors')
      .select('id, name, threat_score, quadrant_placement, relevance_rank')
      .eq('organization_id', organizationId)
      .order('relevance_rank')

    if (!competitors || competitors.length === 0) {
      return new Response(JSON.stringify({
        success: true,
        message: 'No competitors to monitor'
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Get product context for monitoring
    const { data: productData } = await supabaseClient
      .from('products')
      .select('name, description')
      .eq('id', productId)
      .single()

    const competitorList = competitors.map(c => `${c.name} (Rank: ${c.relevance_rank}, Threat: ${c.threat_score})`).join(', ')

    const monitoringPrompt = `You are an AI market intelligence monitor.

🎯 Task: Scan for competitor updates and new entrants in the last 24 hours.

Product Context: ${productData?.name} - ${productData?.description}
Current Top 6 Competitors: ${competitorList}

---

📦 Required JSON Output Structure:

{
  "competitor_updates": [
    {
      "competitor_name": "Exact name from current list",
      "update_type": "funding|launch|pricing_change|gtm_shift|messaging_shift|acquisition|leadership_change",
      "details": "Concise description of what changed",
      "impacts": {
        "threat_score": "increase|decrease|no_change",
        "new_threat_score": 8,
        "quadrant": "Leader|Visionary|Challenger|Niche|no_change",
        "battlecard": "update|no_change",
        "reason": "Why this impacts our competitive position"
      },
      "confidence": 0.8,
      "source_url": "https://...",
      "last_updated": "2024-01-15T10:00:00Z"
    }
  ],
  "new_competitors": [
    {
      "name": "New Company Name",
      "summary": "Brief description",
      "threat_score": 7,
      "relevance_rationale": "Why this is relevant to our context",
      "should_replace_rank": 6,
      "confidence": 0.7
    }
  ]
}

---

⚖️ Rules:
– Only include changes detected in the last 24 hours.
– Focus on: funding, launches, M&A, GTM shifts, pricing changes, product updates, leadership changes.
– If a new competitor is more relevant than current rank 4-6, suggest replacement.
– Return valid JSON only.
– If no changes found, return empty arrays.
– Don't hallucinate - be conservative with updates.`

    console.log('Calling OpenAI for competitor monitoring...')

    const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: 'You are a market intelligence monitor. Return only valid JSON with recent competitor updates.' },
          { role: 'user', content: monitoringPrompt }
        ],
        temperature: 0.2,
        max_tokens: 3000,
        response_format: { type: 'json_object' }
      })
    })

    if (!openaiResponse.ok) {
      const errorBody = await openaiResponse.text()
      throw new Error(`OpenAI API error: ${openaiResponse.status} - ${errorBody}`)
    }

    const openaiData = await openaiResponse.json()
    const aiResponse = openaiData.choices[0].message.content

    console.log('Raw monitoring response length:', aiResponse.length)

    // Parse JSON response
    let parsedResponse
    try {
      parsedResponse = JSON.parse(aiResponse)
    } catch (e) {
      console.error('Failed to parse monitoring response:', e)
      parsedResponse = { competitor_updates: [], new_competitors: [] }
    }

    const updates = parsedResponse.competitor_updates || []
    const newCompetitors = parsedResponse.new_competitors || []
    
    let changesProcessed = 0
    let newCompetitorsAdded = 0

    // Process competitor updates
    for (const update of updates) {
      try {
        const competitor = competitors.find(c => 
          c.name.toLowerCase().includes(update.competitor_name.toLowerCase()) ||
          update.competitor_name.toLowerCase().includes(c.name.toLowerCase())
        )

        if (competitor) {
          // Insert change record with impacts
          await supabaseClient
            .from('comp_competitor_changes')
            .insert({
              organization_id: organizationId,
              competitor_id: competitor.id,
              change_type: update.update_type || 'other',
              summary: update.details,
              confidence: update.confidence || 0.7,
              source: update.source_url,
              impacts: update.impacts || {}
            })

          // Update threat score if specified
          if (update.impacts?.threat_score !== 'no_change' && update.impacts?.new_threat_score) {
            await supabaseClient
              .from('comp_competitors')
              .update({ 
                threat_score: update.impacts.new_threat_score,
                updated_at: new Date().toISOString()
              })
              .eq('id', competitor.id)
          }

          // Update quadrant placement if changed
          if (update.impacts?.quadrant !== 'no_change' && update.impacts?.quadrant) {
            await supabaseClient
              .from('comp_competitors')
              .update({ 
                quadrant_placement: update.impacts.quadrant,
                updated_at: new Date().toISOString()
              })
              .eq('id', competitor.id)
          }

          changesProcessed++
        }
      } catch (error) {
        console.error('Error processing update:', error)
      }
    }

    // Process new competitors (only if they should replace lower-ranked ones)
    for (const newComp of newCompetitors) {
      try {
        if (newComp.should_replace_rank >= 4) {  // Only replace ranks 4-6
          // Check if already exists
          const { data: existing } = await supabaseClient
            .from('comp_competitors')
            .select('id')
            .eq('organization_id', organizationId)
            .eq('name', newComp.name)
            .single()

          if (!existing) {
            // Find competitor at the rank to replace
            const { data: toReplace } = await supabaseClient
              .from('comp_competitors')
              .select('id, name')
              .eq('organization_id', organizationId)
              .eq('relevance_rank', newComp.should_replace_rank)
              .single()

            if (toReplace) {
              // Remove the old competitor
              await supabaseClient
                .from('comp_competitors')
                .delete()
                .eq('id', toReplace.id)

              // Insert new competitor
              const { data: competitorData } = await supabaseClient
                .from('comp_competitors')
                .insert({
                  organization_id: organizationId,
                  name: newComp.name,
                  blurb: newComp.summary,
                  threat_score: newComp.threat_score,
                  relevance_rank: newComp.should_replace_rank,
                  relevance_rationale: newComp.relevance_rationale,
                  source: 'AI',
                  created_by: 'ai-monitoring'
                })
                .select('id')
                .single()

              if (competitorData) {
                // Log the replacement
                await supabaseClient
                  .from('comp_competitor_changes')
                  .insert({
                    organization_id: organizationId,
                    competitor_id: competitorData.id,
                    change_type: 'other',
                    summary: `New competitor ${newComp.name} replaced ${toReplace.name} at rank ${newComp.should_replace_rank}`,
                    confidence: newComp.confidence || 0.7
                  })

                newCompetitorsAdded++
              }
            }
          }
        }
      } catch (error) {
        console.error('Error adding new competitor:', error)
      }
    }

    // Log monitoring activity
    await supabaseClient
      .from('comp_agent_logs')
      .insert({
        organization_id: organizationId,
        worker: 'competitor-monitoring-openai',
        routine: 'monitoring',
        payload: { 
          updates_processed: changesProcessed,
          new_competitors_added: newCompetitorsAdded,
          total_updates: updates.length,
          total_new_competitors: newCompetitors.length,
          model: 'gpt-4o-mini'
        },
        status: 'ok'
      })

    console.log(`Monitoring completed. Processed ${changesProcessed} updates, added ${newCompetitorsAdded} new competitors`)

    return new Response(JSON.stringify({
      success: true,
      changes_processed: changesProcessed,
      new_competitors_added: newCompetitorsAdded,
      model_used: 'gpt-4o-mini'
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('Error in competitor-monitoring:', error)
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : String(error),
      success: false 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
