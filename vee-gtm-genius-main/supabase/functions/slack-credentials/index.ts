// Slack Credentials Management Edge Function
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

async function logAudit(supabase: any, action: string, metadata: Record<string, unknown>) {
  try {
    await supabase.from('audit_logs').insert({
      action,
      resource_type: 'slack_credentials',
      metadata,
    })
  } catch (e) {
    console.error('audit log insert failed', e)
  }
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  // --- Authentication: require a valid JWT ---
  const authHeader = req.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) {
    return json({ error: 'Missing authorization' }, 401)
  }

  const supabaseAuth = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    { global: { headers: { Authorization: authHeader } } }
  )

  const { data: { user: _slackUser }, error: _slackAuthErr } = await supabaseAuth.auth.getUser();
  if (_slackAuthErr || !_slackUser) {
    return json({ error: 'Unauthorized' }, 401)
  }

  const verifiedUserId = _slackUser.id
  if (!verifiedUserId) {
    return json({ error: 'Invalid token: no subject' }, 401)
  }

  // Use service role client for DB operations
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { autoRefreshToken: false, persistSession: false } }
  )

  try {
    if (req.method === 'POST') {
      const body = await req.json().catch(() => ({}))
      const { client_id, client_secret } = body

      if (!client_id || !client_secret) {
        return json({ error: 'Both client_id and client_secret are required' }, 400)
      }

      console.log(`Saving Slack credentials for verified user ${verifiedUserId}...`)

      // Update/insert SLACK_CLIENT_ID secret
      const { error: idError } = await supabase
        .from('app_secrets')
        .upsert({
          name: 'SLACK_CLIENT_ID',
          secret: client_id,
        }, { onConflict: 'name' })

      if (idError) {
        console.error('Failed to save SLACK_CLIENT_ID:', idError)
        return json({ error: 'Failed to save Client ID' }, 500)
      }

      // Update/insert SLACK_CLIENT_SECRET secret
      const { error: secretError } = await supabase
        .from('app_secrets')
        .upsert({
          name: 'SLACK_CLIENT_SECRET',
          secret: client_secret,
        }, { onConflict: 'name' })

      if (secretError) {
        console.error('Failed to save SLACK_CLIENT_SECRET:', secretError)
        return json({ error: 'Failed to save Client Secret' }, 500)
      }

      await logAudit(supabase, 'slack_credentials_updated', {
        actor_user_id: verifiedUserId,
        client_id_length: client_id.length,
        secret_length: client_secret.length,
        timestamp: new Date().toISOString()
      })

      console.log('Slack credentials saved successfully')
      
      return json({
        success: true,
        message: 'Slack credentials saved successfully. Edge functions will be redeployed automatically.'
      })
    }

    return new Response('Method not allowed', { status: 405, headers: corsHeaders })
  } catch (error: any) {
    console.error('Slack credentials error:', error)
    await logAudit(supabase, 'slack_credentials_error', {
      error: error.message || 'Unknown error',
      timestamp: new Date().toISOString()
    })
    return json({ error: 'Internal server error' }, 500)
  }
})
