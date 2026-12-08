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
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { organizationId, slackWebhookUrl, changes } = await req.json()
    
    if (!slackWebhookUrl || !changes) {
      throw new Error('Missing required parameters')
    }

    console.log(`Sending Slack notification for org: ${organizationId}`)

    // Get recent competitor changes
    const { data: recentChanges } = await supabaseClient
      .from('comp_competitor_changes')
      .select(`
        *,
        comp_competitors!inner(name)
      `)
      .eq('organization_id', organizationId)
      .gte('detected_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
      .order('detected_at', { ascending: false })
      .limit(10)

    if (!recentChanges || recentChanges.length === 0) {
      return new Response(JSON.stringify({
        success: true,
        message: 'No changes to notify'
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Build Slack message
    const blocks = [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: "🎯 Competitor Intelligence Update"
        }
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*${changes.changes_processed || 0}* competitor updates and *${changes.new_competitors_added || 0}* new competitors detected in the last 24 hours.`
        }
      },
      {
        type: "divider"
      }
    ]

    // Add recent changes
    for (const change of recentChanges.slice(0, 5)) {
      let emoji = "📊"
      switch (change.change_type) {
        case 'funding': emoji = "💰"; break;
        case 'product': emoji = "🚀"; break;
        case 'pricing': emoji = "💲"; break;
        case 'announcement': emoji = "📢"; break;
        default: emoji = "📊";
      }

      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: `${emoji} *${change.comp_competitors.name}*\n${change.summary}`
        }
      } as any)
    }

    if (recentChanges.length > 5) {
      blocks.push({
        type: "context",
        elements: [
          {
            type: "mrkdwn",
            text: `_And ${recentChanges.length - 5} more updates..._`
          }
        ]
      } as any)
    }

    // Add CTA button
    blocks.push(
      {
        type: "divider"
      },
      {
        type: "actions",
        elements: [
          {
            type: "button",
            text: {
              type: "plain_text",
              text: "View Competitor Hub"
            },
            style: "primary",
            url: `${Deno.env.get('SUPABASE_URL')?.replace('supabase.co', 'lovable.app')}/competitors`
          }
        ]
      } as any
    )

    const slackPayload = {
      text: `Competitor Intelligence Update: ${changes.changes_processed} updates, ${changes.new_competitors_added} new competitors`,
      blocks: blocks
    }

    // Send to Slack
    const slackResponse = await fetch(slackWebhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(slackPayload)
    })

    if (!slackResponse.ok) {
      throw new Error(`Slack webhook failed: ${slackResponse.statusText}`)
    }

    // Log notification
    await supabaseClient
      .from('comp_agent_logs')
      .insert({
        organization_id: organizationId,
        worker: 'competitor-slack-notifier',
        routine: 'slack_notification',
        payload: { 
          changes_sent: recentChanges.length,
          webhook_status: 'sent'
        },
        status: 'ok'
      })

    console.log(`Slack notification sent for ${recentChanges.length} changes`)

    return new Response(JSON.stringify({
      success: true,
      changes_sent: recentChanges.length
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('Error in competitor-slack-notifier:', error)
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : String(error),
      success: false 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})