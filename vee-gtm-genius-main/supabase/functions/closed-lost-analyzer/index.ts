import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY')
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured')
    }

    console.log('[closed-lost-analyzer] Starting daily analysis...')

    // 1. Find all closed-lost deals from the last 24 hours
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

    const { data: closedLostDeals, error: dealsError } = await supabase
      .from('hubspot_deals')
      .select('*, integrations!hubspot_deals_integration_id_fkey(id, integration_type, product_id)')
      .or('deal_stage.ilike.%closedlost%,deal_stage.ilike.%closed lost%,deal_stage.ilike.%closed_lost%')
      .gte('last_modified_date', twentyFourHoursAgo)

    if (dealsError) {
      console.error('[closed-lost-analyzer] Error fetching deals:', dealsError)
      throw dealsError
    }

    if (!closedLostDeals || closedLostDeals.length === 0) {
      console.log('[closed-lost-analyzer] No closed-lost deals found in the last 24 hours')
      return new Response(
        JSON.stringify({ success: true, message: 'No closed-lost deals to analyze', count: 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    console.log(`[closed-lost-analyzer] Found ${closedLostDeals.length} closed-lost deals`)

    // 2. Group deals by integration (org context)
    const dealsByIntegration: Record<string, typeof closedLostDeals> = {}
    for (const deal of closedLostDeals) {
      const intId = deal.integration_id
      if (!dealsByIntegration[intId]) dealsByIntegration[intId] = []
      dealsByIntegration[intId].push(deal)
    }

    let totalAnalyzed = 0

    // 3. Process each integration's deals
    for (const [integrationId, deals] of Object.entries(dealsByIntegration)) {
      try {
        const integration = (deals[0] as any).integrations
        if (!integration) {
          console.warn(`[closed-lost-analyzer] No integration found for ${integrationId}, skipping`)
          continue
        }

        const productId = integration.product_id

        // Get org context via product -> portfolio -> team -> org
        const { data: product } = await supabase
          .from('products')
          .select('id, name, portfolio_id, portfolios!inner(team_id, teams!inner(organization_id))')
          .eq('id', productId)
          .single()

        if (!product) {
          console.warn(`[closed-lost-analyzer] Product ${productId} not found, skipping`)
          continue
        }

        const orgId = (product as any).portfolios?.teams?.organization_id
        if (!orgId) {
          console.warn(`[closed-lost-analyzer] Org not found for product ${productId}, skipping`)
          continue
        }

        // Check if we already analyzed these deals today
        const existingIds = deals.map(d => d.hubspot_id)
        const { data: alreadyAnalyzed } = await supabase
          .from('closed_lost_analyses')
          .select('deal_hubspot_id')
          .in('deal_hubspot_id', existingIds)
          .gte('analyzed_at', twentyFourHoursAgo)

        const alreadyDone = new Set((alreadyAnalyzed ?? []).map(a => a.deal_hubspot_id))
        const newDeals = deals.filter(d => !alreadyDone.has(d.hubspot_id))

        if (newDeals.length === 0) {
          console.log(`[closed-lost-analyzer] All deals for integration ${integrationId} already analyzed`)
          continue
        }

        // Gather product context for AI
        const [personasResult, competitorsResult, positioningResult] = await Promise.all([
          supabase.from('personas').select('name, role_title, pain_points').eq('product_id', productId).limit(5),
          supabase.from('competitors').select('name, description, category').eq('product_id', productId).limit(10),
          supabase.from('positioning_canvas_versions').select('canvas_data').eq('product_id', productId).eq('status', 'active').limit(1),
        ])

        const contextSummary = {
          product_name: product.name,
          personas: (personasResult.data ?? []).map(p => `${p.name} (${p.role_title})`),
          competitors: (competitorsResult.data ?? []).map(c => c.name),
          has_positioning: (positioningResult.data ?? []).length > 0,
        }

        // 3a. AI Analysis - categorize each deal
        const dealSummaries = newDeals.map(d => ({
          name: d.deal_name || 'Unknown',
          amount: d.amount,
          stage: d.deal_stage,
          company: d.company_name,
          close_date: d.close_date,
          properties: d.properties,
        }))

        const aiAnalysisResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${LOVABLE_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'google/gemini-3-flash-preview',
            messages: [
              {
                role: 'system',
                content: `You are a B2B SaaS deal analysis expert. Analyze closed-lost deals and categorize them.
For each deal, determine:
1. loss_category: one of "competitor", "pricing", "product_gap", "timing", "budget", "no_decision", "other"
2. loss_summary: 1-2 sentence explanation
3. is_product_deficiency: boolean - true if the loss stems from a missing feature or product limitation
4. product_insight: if is_product_deficiency is true, describe the specific product gap

Product context: ${JSON.stringify(contextSummary)}`
              },
              {
                role: 'user',
                content: `Analyze these ${newDeals.length} closed-lost deals:\n${JSON.stringify(dealSummaries, null, 2)}`
              }
            ],
            tools: [{
              type: 'function',
              function: {
                name: 'analyze_closed_lost_deals',
                description: 'Return analysis for each closed-lost deal',
                parameters: {
                  type: 'object',
                  properties: {
                    analyses: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          deal_name: { type: 'string' },
                          loss_category: { type: 'string', enum: ['competitor', 'pricing', 'product_gap', 'timing', 'budget', 'no_decision', 'other'] },
                          loss_summary: { type: 'string' },
                          is_product_deficiency: { type: 'boolean' },
                          product_insight: { type: 'string' }
                        },
                        required: ['deal_name', 'loss_category', 'loss_summary', 'is_product_deficiency'],
                        additionalProperties: false
                      }
                    },
                    consolidated_summary: { type: 'string', description: 'Overall summary of loss patterns for the product team' }
                  },
                  required: ['analyses', 'consolidated_summary'],
                  additionalProperties: false
                }
              }
            }],
            tool_choice: { type: 'function', function: { name: 'analyze_closed_lost_deals' } }
          }),
        })

        if (!aiAnalysisResponse.ok) {
          const errText = await aiAnalysisResponse.text()
          console.error(`[closed-lost-analyzer] AI analysis failed [${aiAnalysisResponse.status}]:`, errText)
          continue
        }

        const aiData = await aiAnalysisResponse.json()
        const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0]
        if (!toolCall) {
          console.error('[closed-lost-analyzer] No tool call in AI response')
          continue
        }

        const analysisResult = JSON.parse(toolCall.function.arguments)
        const { analyses, consolidated_summary } = analysisResult

        console.log(`[closed-lost-analyzer] AI analyzed ${analyses.length} deals. Summary: ${consolidated_summary.substring(0, 100)}...`)

        // 3b. Generate strategic recommendation
        const recommendationResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${LOVABLE_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'google/gemini-3-flash-preview',
            messages: [
              {
                role: 'system',
                content: `You are a strategic product advisor for a B2B SaaS company. Based on closed-lost deal analysis, provide actionable recommendations to reduce future losses. Be specific and prioritize by impact.
Product: ${product.name}
Competitors: ${contextSummary.competitors.join(', ')}
Personas: ${contextSummary.personas.join(', ')}`
              },
              {
                role: 'user',
                content: `Here are today's closed-lost deal analyses:\n${JSON.stringify(analyses, null, 2)}\n\nConsolidated summary: ${consolidated_summary}\n\nProvide 3-5 strategic recommendations to reduce future closed-lost deals.`
              }
            ],
          }),
        })

        let strategicRecommendation = ''
        if (recommendationResponse.ok) {
          const recData = await recommendationResponse.json()
          strategicRecommendation = recData.choices?.[0]?.message?.content || ''
        }

        // 4. Insert analysis records
        const insertRecords = newDeals.map((deal, idx) => {
          const analysis = analyses[idx] || analyses.find((a: any) => a.deal_name === deal.deal_name) || {
            loss_category: 'other',
            loss_summary: 'Unable to determine loss reason',
          }
          return {
            organization_id: orgId,
            integration_id: integrationId,
            deal_hubspot_id: deal.hubspot_id,
            deal_name: deal.deal_name,
            loss_category: analysis.loss_category,
            loss_summary: analysis.loss_summary,
            ai_recommendation: strategicRecommendation,
          }
        })

        const { error: insertError } = await supabase
          .from('closed_lost_analyses')
          .insert(insertRecords)

        if (insertError) {
          console.error('[closed-lost-analyzer] Insert error:', insertError)
        }

        totalAnalyzed += newDeals.length

        // 5a. Send Slack notification to product team
        try {
          const { data: slackIntegration } = await supabase
            .from('integrations')
            .select('id')
            .eq('integration_type', 'slack')
            .eq('product_id', productId)
            .limit(1)
            .maybeSingle()

          if (slackIntegration) {
            const slackMessage = `📊 *Daily Closed-Lost Deal Analysis*\n\n` +
              `*${newDeals.length} deal(s) lost today for ${product.name}*\n\n` +
              `${consolidated_summary}\n\n` +
              `*Deal Breakdown:*\n` +
              analyses.map((a: any) => `• *${a.deal_name}* — ${a.loss_category}: ${a.loss_summary}`).join('\n') +
              `\n\n*Strategic Recommendations:*\n${strategicRecommendation.substring(0, 1500)}`

            // Use the slack-messaging function internally
            const slackResponse = await fetch(
              `${Deno.env.get('SUPABASE_URL')}/functions/v1/slack-messaging`,
              {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  integration_id: slackIntegration.id,
                  operation: 'list_channels',
                }),
              }
            )

            if (slackResponse.ok) {
              const channelsData = await slackResponse.json()
              // Find a product-related channel, fallback to general
              const channels = channelsData.channels || []
              const productChannel = channels.find((c: any) =>
                c.name?.includes('product') || c.name?.includes('engineering')
              ) || channels.find((c: any) => c.name === 'general')

              if (productChannel) {
                await fetch(
                  `${Deno.env.get('SUPABASE_URL')}/functions/v1/slack-messaging`,
                  {
                    method: 'POST',
                    headers: {
                      'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
                      'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                      integration_id: slackIntegration.id,
                      operation: 'send_message',
                      channel_id: productChannel.id,
                      message: slackMessage,
                    }),
                  }
                )

                // Mark as slack notified
                await supabase
                  .from('closed_lost_analyses')
                  .update({ slack_notified: true })
                  .in('deal_hubspot_id', newDeals.map(d => d.hubspot_id))
                  .eq('organization_id', orgId)

                console.log(`[closed-lost-analyzer] Slack notification sent to #${productChannel.name}`)
              }
            }
          } else {
            console.log('[closed-lost-analyzer] No Slack integration found, skipping notification')
          }
        } catch (slackErr) {
          console.error('[closed-lost-analyzer] Slack notification error:', slackErr)
        }

        // 5b. Push product-gap insights to Productboard
        try {
          const productGapDeals = analyses.filter((a: any) => a.is_product_deficiency && a.product_insight)

          if (productGapDeals.length > 0) {
            const { data: pbIntegration } = await supabase
              .from('integrations')
              .select('id')
              .eq('integration_type', 'productboard')
              .eq('product_id', productId)
              .limit(1)
              .maybeSingle()

            if (pbIntegration) {
              // Get Productboard token
              const { data: pbSecret } = await supabase
                .from('integration_secrets')
                .select('encrypted_access_token')
                .eq('integration_id', pbIntegration.id)
                .maybeSingle()

              if (pbSecret?.encrypted_access_token) {
                // Decrypt token
                const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0))
                const keyB64 = Deno.env.get('ENCRYPTION_KEY')

                if (keyB64) {
                  const raw = b64ToBytes(keyB64)
                  const cryptoKey = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt'])

                  let pbToken = pbSecret.encrypted_access_token
                  if (pbToken.includes(':')) {
                    const [ivB64, ctB64] = pbToken.split(':')
                    const iv = b64ToBytes(ivB64)
                    const ct = Uint8Array.from(atob(ctB64), c => c.charCodeAt(0))
                    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, cryptoKey, ct)
                    pbToken = new TextDecoder().decode(plain)
                  }

                  // Push each product gap as a Productboard note
                  for (const gap of productGapDeals) {
                    try {
                      const noteResponse = await fetch('https://api.productboard.com/notes', {
                        method: 'POST',
                        headers: {
                          'Authorization': `Bearer ${pbToken}`,
                          'Content-Type': 'application/json',
                          'X-Version': '1',
                        },
                        body: JSON.stringify({
                          title: `[Closed-Lost] ${gap.deal_name} — Product Gap`,
                          content: `**Deal:** ${gap.deal_name}\n**Category:** ${gap.loss_category}\n**Summary:** ${gap.loss_summary}\n\n**Product Insight:** ${gap.product_insight}`,
                          tags: ['closed-lost', 'product-gap', 'auto-generated'],
                        }),
                      })

                      if (noteResponse.ok) {
                        console.log(`[closed-lost-analyzer] Productboard insight pushed for ${gap.deal_name}`)
                      } else {
                        console.warn(`[closed-lost-analyzer] Productboard API returned ${noteResponse.status}`)
                      }
                    } catch (pbErr) {
                      console.error('[closed-lost-analyzer] Productboard push error:', pbErr)
                    }
                  }

                  // Mark as pushed
                  const gapDealNames = productGapDeals.map((g: any) => g.deal_name)
                  const gapHubspotIds = newDeals
                    .filter(d => gapDealNames.includes(d.deal_name))
                    .map(d => d.hubspot_id)

                  if (gapHubspotIds.length > 0) {
                    await supabase
                      .from('closed_lost_analyses')
                      .update({ productboard_pushed: true })
                      .in('deal_hubspot_id', gapHubspotIds)
                      .eq('organization_id', orgId)
                  }
                }
              }
            } else {
              console.log('[closed-lost-analyzer] No Productboard integration found, skipping insight push')
            }
          }
        } catch (pbErr) {
          console.error('[closed-lost-analyzer] Productboard error:', pbErr)
        }

        // 5c. Store as STAR execution
        try {
          // Find or note the closed-lost STAR definition
          const { data: starDef } = await supabase
            .from('star_definitions')
            .select('id')
            .eq('organization_id', orgId)
            .ilike('name', '%closed%lost%')
            .limit(1)
            .maybeSingle()

          if (starDef) {
            await supabase
              .from('star_executions')
              .insert({
                star_id: starDef.id,
                status: 'completed',
                output_data: {
                  type: 'closed_lost_analysis',
                  deal_count: newDeals.length,
                  summary: consolidated_summary,
                  recommendation: strategicRecommendation,
                  analyses,
                },
                completed_at: new Date().toISOString(),
              })

            console.log('[closed-lost-analyzer] STAR execution recorded')
          }
        } catch (starErr) {
          console.error('[closed-lost-analyzer] STAR execution error:', starErr)
        }

      } catch (integrationErr) {
        console.error(`[closed-lost-analyzer] Error processing integration ${integrationId}:`, integrationErr)
      }
    }

    console.log(`[closed-lost-analyzer] Complete. Analyzed ${totalAnalyzed} deals.`)

    return new Response(
      JSON.stringify({ success: true, analyzed: totalAnalyzed }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('[closed-lost-analyzer] Fatal error:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
