import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface ProdPadIntegrationRequest {
  productId: string
  apiKey: string
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { productId, apiKey }: ProdPadIntegrationRequest = await req.json()

    if (!productId) {
      return new Response(
        JSON.stringify({ error: 'Missing productId' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Use provided API key or fall back to environment variable
    const finalApiKey = apiKey || Deno.env.get('PRODPAD_API_KEY')
    
    if (!finalApiKey) {
      return new Response(
        JSON.stringify({ error: 'ProdPad API key is required' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Test the API key by making a simple request to ProdPad
    console.log('Testing ProdPad API connection...')
    const testResponse = await fetch('https://api.prodpad.com/v1/ideas?size=1', {
      headers: {
        'Authorization': `Bearer ${finalApiKey}`,
        'Content-Type': 'application/json'
      }
    })

    if (!testResponse.ok) {
      console.error('ProdPad API test failed:', testResponse.status, testResponse.statusText)
      return new Response(
        JSON.stringify({ error: 'Invalid API key or ProdPad connection failed' }),
        { 
          status: 401, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    const testData = await testResponse.json()
    console.log('ProdPad API test successful, received:', testData)

    // Check if integration already exists
    const { data: existingIntegration } = await supabaseClient
      .from('integrations')
      .select('id')
      .eq('product_id', productId)
      .eq('integration_type', 'prodpad')
      .single()

    let integrationId: string

    if (existingIntegration) {
      // Update existing integration
      const { error: updateError } = await supabaseClient
        .from('integrations')
        .update({
          access_token: finalApiKey,
          updated_at: new Date().toISOString(),
          last_synced_at: null // Reset sync status
        })
        .eq('id', existingIntegration.id)

      if (updateError) {
        console.error('Error updating integration:', updateError)
        throw updateError
      }

      integrationId = existingIntegration.id
      console.log('Updated existing ProdPad integration:', integrationId)
    } else {
      // Create new integration
      const { data: newIntegration, error: insertError } = await supabaseClient
        .from('integrations')
        .insert({
          product_id: productId,
          integration_type: 'prodpad',
          access_token: finalApiKey,
          connection_data: { api_test_success: true }
        })
        .select('id')
        .single()

      if (insertError) {
        console.error('Error creating integration:', insertError)
        throw insertError
      }

      integrationId = newIntegration.id
      console.log('Created new ProdPad integration:', integrationId)
    }

    // Trigger initial sync
    console.log('Triggering initial ProdPad sync...')
    const syncResponse = await supabaseClient.functions.invoke('prodpad-sync', {
      body: { integrationId }
    })

    if (syncResponse.error) {
      console.error('Error triggering sync:', syncResponse.error)
    } else {
      console.log('Sync triggered successfully')
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        integrationId,
        message: 'ProdPad integration configured successfully' 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )

  } catch (error) {
    console.error('ProdPad OAuth error:', error)
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  }
})