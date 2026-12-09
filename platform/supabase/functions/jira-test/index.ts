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
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Require authentication
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Missing authorization' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const _jiraAuthClient = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', { global: { headers: { Authorization: authHeader! } } });
    const { data: { user: _jiraUser }, error: _jiraAuthErr } = await _jiraAuthClient.auth.getUser();
    if (_jiraAuthErr || !_jiraUser) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Check if secrets are configured (report presence only, not values)
    const { data: secrets, error: secretsError } = await supabase
      .from('app_secrets')
      .select('name')
      .in('name', ['JIRA_CLIENT_ID', 'JIRA_CLIENT_SECRET', 'SITE_URL'])
      
    if (secretsError) {
      return new Response(JSON.stringify({ 
        error: 'Failed to fetch secrets configuration',
      }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const secretNames = secrets?.map(s => s.name) || []

    const result = {
      secretsConfigured: {
        jiraClientId: secretNames.includes('JIRA_CLIENT_ID'),
        jiraClientSecret: secretNames.includes('JIRA_CLIENT_SECRET'),
        siteUrl: secretNames.includes('SITE_URL')
      },
      status: 'success'
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('Jira test error:', error)
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
