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
    // Validate Authorization header
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Missing authorization' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Verify the JWT and extract user identity
    const _jiraAuthClient = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', { global: { headers: { Authorization: authHeader! } } });
    const { data: { user: _jiraUser }, error: _jiraAuthErr } = await _jiraAuthClient.auth.getUser();
    if (_jiraAuthErr || !_jiraUser) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Derive user_id from the verified JWT — never trust client-supplied user_id
    const verifiedUserId = _jiraUser.id
    if (!verifiedUserId) {
      return new Response(JSON.stringify({ error: 'Invalid token: no subject' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const { action, payload } = await req.json()

    if (action === 'store') {
      const { 
        organization_id, 
        access_token, 
        refresh_token, 
        expires_at, 
        cloud_id, 
        site_url, 
        site_name,
        selected_project_id,
        selected_project_key 
      } = payload

      console.log(`Storing Jira credentials for verified user ${verifiedUserId}, org ${organization_id}`)

      // Store integration record using verified user_id
      const { error: integrationError } = await supabase
        .from('integrations')
        .upsert({
          user_id: verifiedUserId,
          organization_id,
          integration_type: 'jira',
          settings: {
            cloud_id,
            site_url,
            site_name,
            selected_project_id,
            selected_project_key
          }
        }, {
          onConflict: 'user_id,integration_type'
        })

      if (integrationError) {
        console.error('Failed to store integration:', integrationError)
        return new Response(JSON.stringify({ error: 'Failed to store integration' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

      // Store OAuth tokens using verified user_id
      const { error: tokenError } = await supabase
        .from('integration_secrets')
        .upsert({
          user_id: verifiedUserId,
          integration_type: 'jira',
          access_token,
          refresh_token,
          expires_at,
          token_metadata: { cloud_id, site_url }
        }, {
          onConflict: 'user_id,integration_type'
        })

      if (tokenError) {
        console.error('Failed to store tokens:', tokenError)
        return new Response(JSON.stringify({ error: 'Failed to store credentials' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })

    } else if (action === 'disconnect') {
      console.log(`Disconnecting Jira for verified user ${verifiedUserId}`)

      // Remove integration and tokens using verified user_id
      await Promise.all([
        supabase.from('integrations').delete().eq('user_id', verifiedUserId).eq('integration_type', 'jira'),
        supabase.from('integration_secrets').delete().eq('user_id', verifiedUserId).eq('integration_type', 'jira')
      ])

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    return new Response(JSON.stringify({ error: 'Invalid action' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('Jira credentials error:', error)
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
