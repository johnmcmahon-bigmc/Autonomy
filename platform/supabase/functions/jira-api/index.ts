import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

async function refreshJiraToken(supabase: any, userId: string, refreshToken: string) {
  try {
    const jiraClientId = Deno.env.get('JIRA_CLIENT_ID')
    const jiraClientSecret = Deno.env.get('JIRA_CLIENT_SECRET')

    if (!jiraClientId || !jiraClientSecret) {
      throw new Error('Jira credentials not configured as environment secrets')
    }

    const tokenResponse = await fetch('https://auth.atlassian.com/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'refresh_token',
        client_id: jiraClientId,
        client_secret: jiraClientSecret,
        refresh_token: refreshToken
      })
    })

    if (!tokenResponse.ok) {
      throw new Error('Failed to refresh token')
    }

    const tokens = await tokenResponse.json()
    const expiresAt = new Date(Date.now() + tokens.expires_in * 1000).toISOString()

    await supabase
      .from('integration_secrets')
      .update({
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        expires_at: expiresAt
      })
      .eq('user_id', userId)
      .eq('integration_type', 'jira')

    return tokens.access_token
  } catch (error) {
    console.error('Token refresh failed:', error)
    throw error
  }
}

async function getValidToken(supabase: any, userId: string) {
  const { data: tokenData } = await supabase
    .from('integration_secrets')
    .select('access_token, refresh_token, expires_at')
    .eq('user_id', userId)
    .eq('integration_type', 'jira')
    .single()

  if (!tokenData) {
    throw new Error('No Jira tokens found')
  }

  const now = new Date()
  const expiresAt = new Date(tokenData.expires_at)
  
  if (now >= expiresAt) {
    console.log('Token expired, refreshing...')
    return await refreshJiraToken(supabase, userId, tokenData.refresh_token)
  }

  return tokenData.access_token
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Validate Authorization header
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Missing or invalid authorization' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Verify the JWT and derive user identity from the token
    const _jiraApiAuthClient = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', { global: { headers: { Authorization: authHeader! } } });
    const { data: { user: _jiraApiUser }, error: _jiraApiAuthErr } = await _jiraApiAuthClient.auth.getUser();
    if (_jiraApiAuthErr || !_jiraApiUser) {
      return new Response(JSON.stringify({ error: 'Unauthorized: invalid token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const verifiedUserId = _jiraApiUser.id
    if (!verifiedUserId) {
      return new Response(JSON.stringify({ error: 'Unauthorized: no subject in token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Parse request body — ignore any user_id from the body, use verified identity
    const { action, cloud_id, params = {} } = await req.json()

    console.log(`Jira API request: ${action} for verified user ${verifiedUserId}`)

    // Get valid access token using verified user ID
    const accessToken = await getValidToken(supabase, verifiedUserId)

    let apiUrl: string
    let fetchOptions: RequestInit = {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Accept': 'application/json'
      }
    }

    switch (action) {
      case 'get_projects':
        apiUrl = `https://api.atlassian.com/ex/jira/${cloud_id}/rest/api/3/project/search?maxResults=50`
        break

      case 'get_boards':
        const projectKey = params.projectKey
        apiUrl = `https://api.atlassian.com/ex/jira/${cloud_id}/rest/agile/1.0/board?projectKeyOrId=${projectKey}`
        break

      case 'get_epics':
        const boardId = params.boardId
        apiUrl = `https://api.atlassian.com/ex/jira/${cloud_id}/rest/agile/1.0/board/${boardId}/epic?startAt=0&maxResults=50`
        break

      case 'get_epic_issues':
        const epicId = params.epicId
        apiUrl = `https://api.atlassian.com/ex/jira/${cloud_id}/rest/agile/1.0/epic/${epicId}/issue?maxResults=50`
        break

      case 'search_issues':
        const jql = params.jql || ''
        apiUrl = `https://api.atlassian.com/ex/jira/${cloud_id}/rest/api/3/search?jql=${encodeURIComponent(jql)}&maxResults=50`
        break

      default:
        return new Response(JSON.stringify({ error: 'Invalid action' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
    }

    const response = await fetch(apiUrl, fetchOptions)
    
    if (!response.ok) {
      const errorText = await response.text()
      console.error(`Jira API error (${response.status}):`, errorText)
      
      if (action === 'get_epic_issues' && response.status === 404 && params.epicKey) {
        console.log('Trying team-managed project fallback...')
        const fallbackJql = `parent="${params.epicKey}"`
        const fallbackUrl = `https://api.atlassian.com/ex/jira/${cloud_id}/rest/api/3/search?jql=${encodeURIComponent(fallbackJql)}&maxResults=50`
        
        const fallbackResponse = await fetch(fallbackUrl, fetchOptions)
        if (fallbackResponse.ok) {
          const data = await fallbackResponse.json()
          return new Response(JSON.stringify(data), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          })
        }
      }
      
      return new Response(JSON.stringify({ error: `Jira API error: ${response.status}` }), {
        status: response.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const data = await response.json()
    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('Jira API error:', error)
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
