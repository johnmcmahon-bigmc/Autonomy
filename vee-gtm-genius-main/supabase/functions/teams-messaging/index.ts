import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface TeamsMessageRequest {
  integration_id: string
  content?: any
  team_id?: string
  channel_id?: string
  operation?: string
}

// ── Bot Framework auth ──────────────────────────────────────────────
async function getBotToken(): Promise<string> {
  const appId = Deno.env.get('TEAMS_BOT_APP_ID')
  const appSecret = Deno.env.get('TEAMS_BOT_APP_SECRET')
  if (!appId || !appSecret) throw new Error('TEAMS_BOT_APP_ID / TEAMS_BOT_APP_SECRET not configured')

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: appId,
    client_secret: appSecret,
    scope: 'https://api.botframework.com/.default',
  })

  const res = await fetch(
    'https://login.microsoftonline.com/74a83347-c973-4da0-9c51-2b4f1d334a0f/oauth2/v2.0/token',
    { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString() },
  )
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Bot token request failed (${res.status}): ${text}`)
  }
  const { access_token } = await res.json()
  return access_token
}

// ── Helpers ─────────────────────────────────────────────────────────

/** Convert bare URLs in text into Markdown links so Adaptive Card renders them clickable */
function linkifyUrls(text: string): string {
  // Match URLs that aren't already inside markdown link syntax [...](...)
  return text.replace(
    /(?<!\]\()https?:\/\/[^\s)]+/g,
    (url) => `[${url}](${url})`,
  )
}

// ── Adaptive Card builder ───────────────────────────────────────────
function buildAdaptiveCard(content: any): any {
  let title = 'Vee'
  let body = ''

  if (typeof content === 'string') {
    body = content
  } else if (content && typeof content === 'object') {
    title = content.title || content.name || 'Vee'
    body = content.content || content.description || content.message || ''
  }

  // Convert bare URLs to Markdown links for Adaptive Card rendering
  body = linkifyUrls(body)

  return {
    type: 'message',
    attachments: [
      {
        contentType: 'application/vnd.microsoft.card.adaptive',
        content: {
          $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
          type: 'AdaptiveCard',
          version: '1.4',
          body: [
            {
              type: 'ColumnSet',
              columns: [
                {
                  type: 'Column',
                  width: 'auto',
                  items: [
                    {
                      type: 'Image',
                      url: 'https://vee-gtm-genius.lovable.app/images/vee-whorl.png',
                      size: 'Small',
                      style: 'Person',
                      altText: 'Vee',
                    },
                  ],
                },
                {
                  type: 'Column',
                  width: 'stretch',
                  verticalContentAlignment: 'Center',
                  items: [
                    {
                      type: 'TextBlock',
                      text: title,
                      weight: 'Bolder',
                      size: 'Medium',
                    },
                  ],
                },
              ],
            },
            {
              type: 'TextBlock',
              text: body,
              wrap: true,
              spacing: 'Medium',
            },
          ],
        },
      },
    ],
  }
}

// ── Send message via Bot Framework ──────────────────────────────────
async function sendBotMessage(
  serviceUrl: string,
  conversationId: string,
  content: any,
): Promise<{ success: boolean; message_id?: string; error?: string }> {
  const token = await getBotToken()
  const activity = buildAdaptiveCard(content)

  // Ensure serviceUrl ends without trailing slash
  const base = serviceUrl.replace(/\/+$/, '')
  const url = `${base}/v3/conversations/${conversationId}/activities`

  console.log('Sending Bot Framework message to:', url)

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(activity),
  })

  if (!res.ok) {
    const text = await res.text()
    console.error('Bot Framework send failed:', res.status, text)
    return { success: false, error: `${res.status}: ${text}` }
  }

  const result = await res.json()
  return { success: true, message_id: result.id }
}

// ── Encryption helpers (shared) ─────────────────────────────────────
const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0))
const bytesToB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))

async function getCryptoKey(): Promise<CryptoKey | null> {
  const keyB64 = Deno.env.get('ENCRYPTION_KEY')
  if (!keyB64) return null
  return crypto.subtle.importKey('raw', b64ToBytes(keyB64), 'AES-GCM', false, ['encrypt', 'decrypt'])
}

async function decryptToken(data?: string | null): Promise<string | null> {
  if (!data) return null
  if (!data.includes(':')) return data
  const key = await getCryptoKey()
  if (!key) throw new Error('ENCRYPTION_KEY not configured')
  const [ivB64, ctB64] = data.split(':')
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: b64ToBytes(ivB64) },
    key,
    b64ToBytes(ctB64),
  )
  return new TextDecoder().decode(plain)
}

async function encryptToken(plain?: string | null): Promise<string | null> {
  if (!plain) return null
  const key = await getCryptoKey()
  if (!key) return plain
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plain)),
  )
  return `${bytesToB64(iv)}:${bytesToB64(cipher)}`
}

// ── Delegated-auth token helpers (for read operations) ──────────────
async function getAccessToken(supabase: any, integration: any): Promise<string | null> {
  const { data: secretRow } = await supabase
    .from('integration_secrets')
    .select('encrypted_access_token, encrypted_refresh_token')
    .eq('integration_id', integration.id)
    .maybeSingle()

  let accessToken = await decryptToken(secretRow?.encrypted_access_token)

  if (integration.token_expires_at && new Date(integration.token_expires_at) <= new Date()) {
    console.log('Access token expired, refreshing…')
    accessToken = await refreshAccessToken(supabase, integration, secretRow)
  }
  return accessToken
}

async function refreshAccessToken(supabase: any, integration: any, secretRow: any): Promise<string | null> {
  const clientId = '7fcba93e-8665-44c0-a309-eb1b46059dd2'
  const tenantId = '74a83347-c973-4da0-9c51-2b4f1d334a0f'
  const clientSecret = Deno.env.get('TEAMS_CLIENT_SECRET')
  if (!clientSecret) return null

  const refreshToken = await decryptToken(secretRow?.encrypted_refresh_token)
  if (!refreshToken) return null

  const res = await fetch(
    `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        scope: 'offline_access Chat.ReadWrite ChannelMessage.Send Team.ReadBasic.All',
      }).toString(),
    },
  )
  if (!res.ok) {
    console.error('Token refresh failed:', await res.text())
    return null
  }
  const tokens = await res.json()

  await supabase.from('integration_secrets').upsert({
    integration_id: integration.id,
    encrypted_access_token: await encryptToken(tokens.access_token),
    encrypted_refresh_token: await encryptToken(tokens.refresh_token || refreshToken),
    key_id: 'v1',
  })

  return tokens.access_token
}

// ── Graph helpers for read operations ───────────────────────────────
async function graphGet(url: string, accessToken: string) {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
  })
  return res
}

// ══════════════════════════════════════════════════════════════════════
// Main handler
// ══════════════════════════════════════════════════════════════════════
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const body: TeamsMessageRequest = await req.json()
    const { integration_id, content, team_id, channel_id, operation } = body
    console.log('Teams request:', { integration_id, operation, hasContent: !!content })

    if (!integration_id) {
      return jsonRes({ error: 'Integration ID is required' }, 400)
    }

    // Lookup integration
    const { data: integration, error: intErr } = await supabase
      .from('integrations')
      .select('*')
      .eq('id', integration_id)
      .eq('integration_type', 'teams')
      .single()

    if (intErr || !integration) {
      return jsonRes({ error: 'Teams integration not found', details: intErr?.message }, 404)
    }

    // ── Read-only operations (use delegated auth) ────────────────────
    if (operation === 'list_teams_and_channels' || operation === 'list_channels') {
      const accessToken = await getAccessToken(supabase, integration)
      if (!accessToken) return jsonRes({ error: 'No valid access token' }, 401)

      if (operation === 'list_teams_and_channels') {
        const r = await graphGet('https://graph.microsoft.com/v1.0/me/joinedTeams', accessToken)
        if (!r.ok) return jsonRes({ error: 'Failed to fetch teams', status: r.status }, r.status)
        const d = await r.json()
        return jsonRes({ success: true, teams: d.value || [] })
      }

      if (operation === 'list_channels' && team_id) {
        const r = await graphGet(`https://graph.microsoft.com/v1.0/teams/${team_id}/channels`, accessToken)
        if (!r.ok) return jsonRes({ error: 'Failed to fetch channels', status: r.status }, r.status)
        const d = await r.json()
        return jsonRes({ success: true, channels: d.value || [] })
      }
    }

    // ── Test connection (Bot Framework) ──────────────────────────────
    if (operation === 'test_connection') {
      try {
        const token = await getBotToken()
        return jsonRes({ success: true, user_name: 'Vee (Bot)', message: 'Bot Framework credentials verified successfully' })
      } catch (err) {
        return jsonRes({ success: false, error: (err as Error).message })
      }
    }

    // ── Save conversation reference (called during bot install / setup) ──
    if (operation === 'save_conversation_ref') {
      const connData = integration.connection_data || {}
      const updated = {
        ...connData,
        bot_service_url: body.content?.service_url,
        bot_conversation_id: body.content?.conversation_id,
        bot_tenant_id: body.content?.tenant_id,
      }
      await supabase.from('integrations').update({ connection_data: updated }).eq('id', integration.id)
      return jsonRes({ success: true })
    }

    // ── Send message (Bot Framework — create conversation dynamically) ──
    if (!content) return jsonRes({ error: 'Message content is required' }, 400)

    // Get tenant ID from connection_data (stored during OAuth)
    const connData = integration.connection_data as any
    const tenantId = connData?.bot_tenant_id || connData?.tenant_id || '74a83347-c973-4da0-9c51-2b4f1d334a0f'

    // Determine service URL — use stored or default to EMEA
    const serviceUrl = (connData?.bot_service_url || 'https://smba.trafficmanager.net/emea').replace(/\/+$/, '')

    if (team_id && channel_id) {
      // Send to specific channel via Bot Framework create-conversation
      try {
        const token = await getBotToken()
        const activity = buildAdaptiveCard(content)

        // Create a conversation in the channel and post
        const createConvUrl = `${serviceUrl}/v3/conversations`
        const convPayload = {
          bot: { id: Deno.env.get('TEAMS_BOT_APP_ID') },
          isGroup: true,
          channelData: { channel: { id: channel_id }, tenant: { id: tenantId } },
          activity,
        }

        console.log('Creating Bot Framework conversation in channel:', channel_id)
        const res = await fetch(createConvUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(convPayload),
        })

        if (!res.ok) {
          const text = await res.text()
          console.error('Bot Framework create-conversation failed:', res.status, text)

          let errorCode = ''
          try { errorCode = JSON.parse(text)?.error?.code || '' } catch (_) {}

          if (errorCode === 'BotNotInConversationRoster') {
            return jsonRes({
              error: 'Bot not in roster',
              error_code: 'BOT_NOT_IN_ROSTER',
              details: 'The Vee bot is not installed in this Team/Channel. Please add the Vee app to the target Team in Microsoft Teams, and ensure its Bot ID matches the TEAMS_BOT_APP_ID secret.',
            }, 403)
          }

          return jsonRes({ error: 'Failed to send bot message', details: text }, 500)
        }

        const result = await res.json()
        return jsonRes({ success: true, message_id: result.activityId || result.id })
      } catch (err) {
        console.error('Bot Framework send error:', err)
        return jsonRes({ error: (err as Error).message }, 500)
      }
    }

    // Fallback: if we have a stored conversation ref, use direct post
    const storedConvId = connData?.bot_conversation_id
    if (storedConvId) {
      const result = await sendBotMessage(serviceUrl, storedConvId, content)
      if (!result.success) {
        return jsonRes({ error: 'Failed to send bot message', details: result.error }, 500)
      }
      return jsonRes({ success: true, message_id: result.message_id })
    }

    return jsonRes({ error: 'No channel specified and no default conversation configured' }, 400)
  } catch (error) {
    console.error('Teams messaging error:', error)
    return jsonRes({ error: (error as Error).message }, 500)
  }
})

// ── JSON response helper ────────────────────────────────────────────
function jsonRes(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}
