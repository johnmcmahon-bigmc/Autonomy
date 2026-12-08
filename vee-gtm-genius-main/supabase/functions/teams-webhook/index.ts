import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

/**
 * Teams Webhook — Bot Framework Messaging Endpoint
 *
 * Microsoft sends Bot Framework activities here when:
 * - The bot is added to a team/channel (conversationUpdate)
 * - A user sends the bot a message (message)
 *
 * This function captures conversation references so the
 * teams-messaging function can send proactive messages.
 */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  // Bot Framework always POSTs activities
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 })
  }

  try {
    const activity = await req.json()
    console.log('Teams webhook received activity:', {
      type: activity.type,
      channelId: activity.channelId,
      serviceUrl: activity.serviceUrl,
      conversationId: activity.conversation?.id,
      tenantId: activity.channelData?.tenant?.id,
      membersAdded: activity.membersAdded?.length,
    })

    // Always respond 200 to Bot Framework — required for health
    if (activity.type === 'conversationUpdate') {
      await handleConversationUpdate(activity)
    } else if (activity.type === 'message') {
      console.log('Received message from user:', activity.text?.substring(0, 100))
      // Future: two-way chat handling
    } else {
      console.log('Ignoring activity type:', activity.type)
    }

    return new Response(JSON.stringify({ status: 'ok' }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('Teams webhook error:', error)
    // Still return 200 to prevent Microsoft from retrying endlessly
    return new Response(JSON.stringify({ status: 'error', message: (error as Error).message }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})

async function handleConversationUpdate(activity: any) {
  const botAppId = Deno.env.get('TEAMS_BOT_APP_ID')
  if (!botAppId) {
    console.error('TEAMS_BOT_APP_ID not configured — cannot process conversationUpdate')
    return
  }

  // Check if the bot was added to the conversation
  const membersAdded = activity.membersAdded || []
  const botWasAdded = membersAdded.some(
    (m: any) => m.id?.includes(botAppId) || m.id === activity.recipient?.id
  )

  if (!botWasAdded) {
    console.log('conversationUpdate received but bot was not in membersAdded — skipping')
    return
  }

  console.log('Bot was added to conversation! Storing conversation reference…')

  const serviceUrl = activity.serviceUrl
  const conversationId = activity.conversation?.id
  const tenantId = activity.channelData?.tenant?.id
  const teamId = activity.channelData?.team?.id
  const channelId = activity.channelData?.channel?.id

  if (!serviceUrl || !conversationId || !tenantId) {
    console.error('Missing required fields from conversationUpdate:', {
      serviceUrl: !!serviceUrl,
      conversationId: !!conversationId,
      tenantId: !!tenantId,
    })
    return
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  )

  // Find the Teams integration matching this tenant
  // Look for integrations where connection_data contains the tenant ID
  const { data: integrations, error: queryErr } = await supabase
    .from('integrations')
    .select('*')
    .eq('integration_type', 'teams')

  if (queryErr) {
    console.error('Error querying integrations:', queryErr)
    return
  }

  if (!integrations || integrations.length === 0) {
    console.error('No Teams integrations found in database')
    return
  }

  console.log(`Found ${integrations.length} Teams integration(s), matching tenant: ${tenantId}`)

  // Find matching integration by tenant ID or update the first one
  let targetIntegration = integrations.find((i: any) => {
    const cd = i.connection_data || {}
    return cd.tenant_id === tenantId || cd.bot_tenant_id === tenantId
  })

  // If no tenant match, use the first Teams integration
  if (!targetIntegration) {
    console.log('No tenant match found — updating first Teams integration')
    targetIntegration = integrations[0]
  }

  // Build updated connection_data
  const existingData = targetIntegration.connection_data || {}
  const channelConversations = existingData.channel_conversations || {}

  // Store the channel → conversation mapping
  if (channelId) {
    channelConversations[channelId] = conversationId
  }

  const updatedConnectionData = {
    ...existingData,
    bot_service_url: serviceUrl,
    bot_conversation_id: conversationId,
    bot_tenant_id: tenantId,
    bot_team_id: teamId,
    bot_channel_id: channelId,
    channel_conversations: channelConversations,
    bot_installed_at: new Date().toISOString(),
  }

  const { error: updateErr } = await supabase
    .from('integrations')
    .update({
      connection_data: updatedConnectionData,
      updated_at: new Date().toISOString(),
    })
    .eq('id', targetIntegration.id)

  if (updateErr) {
    console.error('Error updating integration with conversation reference:', updateErr)
    return
  }

  console.log('✅ Conversation reference stored successfully for integration:', targetIntegration.id, {
    serviceUrl,
    conversationId,
    tenantId,
    teamId,
    channelId,
  })
}
