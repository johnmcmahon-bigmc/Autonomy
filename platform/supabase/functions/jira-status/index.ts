import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  )

  try {
    if (req.method === 'POST') {
      const { product_id, user_id } = await req.json();

      if (!product_id) {
        return new Response(JSON.stringify({ error: 'Product ID is required' }), { 
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      console.log('Checking Jira integration status for product:', product_id, 'user:', user_id);

      // Check for existing integration
      let query = supabase
        .from('integrations')
        .select('id, integration_type, account_name, connection_data, last_synced_at')
        .eq('integration_type', 'jira');

      if (user_id) {
        query = query.eq('user_id', user_id);
      } else {
        query = query.eq('product_id', product_id);
      }

      const { data: integration, error } = await query.maybeSingle();

      if (error) {
        console.error('Database error checking integration:', error);
        return new Response(JSON.stringify({ error: 'Database error' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      if (!integration) {
        console.log('No Jira integration found');
        return new Response(JSON.stringify({ 
          status: 'disconnected',
          message: 'No Jira integration found'
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      // Check if we have valid tokens
      const { data: secrets } = await supabase
        .from('integration_secrets')
        .select('encrypted_access_token, encrypted_refresh_token')
        .eq('integration_id', integration.id)
        .maybeSingle();

      const hasTokens = secrets?.encrypted_access_token && secrets?.encrypted_refresh_token;

      console.log('Integration found:', {
        id: integration.id,
        account_name: integration.account_name,
        hasTokens: hasTokens,
        last_synced_at: integration.last_synced_at
      });

      return new Response(JSON.stringify({
        status: 'connected',
        integration: {
          id: integration.id,
          account_name: integration.account_name,
          connection_data: integration.connection_data,
          last_synced_at: integration.last_synced_at,
          has_tokens: hasTokens
        }
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });

    } else {
      return new Response('Method not allowed', { 
        status: 405, 
        headers: corsHeaders 
      });
    }

  } catch (error) {
    console.error('Jira status check error:', error)
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})