
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Verify JWT authentication
    const _authHeader = req.headers.get('Authorization');
    if (!_authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const _authClient = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', { global: { headers: { Authorization: _authHeader! } } });
    const { data: { user: _user }, error: _authErr } = await _authClient.auth.getUser();
    if (_authErr || !_user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const { launchId, duration = 75 } = await req.json()
    
    console.log('Script generation request:', { launchId, duration });
    
    if (!launchId) {
      console.error('Missing launch ID in request');
      return new Response(
        JSON.stringify({ error: 'Launch ID is required' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Initialize Supabase client
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    console.log('Fetching launch data for ID:', launchId);

    // Get launch data first
    const { data: launch, error: launchError } = await supabaseClient
      .from('launches')
      .select(`
        *,
        products(name)
      `)
      .eq('id', launchId)
      .maybeSingle()

    if (launchError) {
      console.error('Launch query error:', launchError);
      return new Response(
        JSON.stringify({ error: `Database error: ${launchError.message}` }),
        { 
          status: 500, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    if (!launch) {
      console.error('No launch found with ID:', launchId);
      return new Response(
        JSON.stringify({ error: `Launch with ID ${launchId} not found` }),
        { 
          status: 404, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Get executive summaries separately
    const { data: executiveSummaries } = await supabaseClient
      .from('executive_summaries')
      .select('data')
      .eq('launch_id', launchId)

    // Get personas separately if we have a product
    let personas = []
    let icpData = null
    
    if (launch.product_id) {
      const { data: personasData } = await supabaseClient
        .from('personas')
        .select('name, role_title, goals, pain_points')
        .eq('product_id', launch.product_id)
      
      const { data: icpDataResult } = await supabaseClient
        .from('icp_data')
        .select('*')
        .eq('product_id', launch.product_id)
        .maybeSingle()
      
      personas = personasData || []
      icpData = icpDataResult
    }

    // Fetch features based on source system
    let productboardFeatures: any[] = [];
    let prodpadIdeas: any[] = [];
    
    if (launch.source_system === 'productboard') {
      const { data } = await supabaseClient
        .from('productboard_features')
        .select('name, description, status')
        .eq('release_id', launch.source_id || '')
        .limit(10);
      productboardFeatures = data || [];
    } else if (launch.source_system === 'prodpad') {
      // Get ProdPad integration and ideas
      const { data: integration } = await supabaseClient
        .from('integrations')
        .select('id')
        .eq('product_id', launch.product_id)
        .eq('integration_type', 'prodpad')
        .single();

      if (integration) {
        const initiativeId = launch.metadata?.prodpad_initiative_id || launch.source_id;
        const { data } = await supabaseClient
          .from('prodpad_ideas')
          .select('title, description, status, prodpad_id')
          .eq('integration_id', integration.id)
          .eq('initiative_id', initiativeId)
          .limit(10);
        prodpadIdeas = data || [];
      }
    }

    console.log('Launch data retrieved:', {
      launchName: launch.name,
      productName: launch.products?.name,
      hasExecutiveSummary: !!executiveSummaries?.[0],
      personasCount: personas.length,
      hasIcpData: !!icpData,
      featuresCount: productboardFeatures?.length || 0,
      prodpadIdeasCount: prodpadIdeas?.length || 0
    });

    // Get OpenAI API key
    const openaiApiKey = Deno.env.get('OPENAI_API_KEY')
    if (!openaiApiKey) {
      console.error('OpenAI API key not configured');
      return new Response(
        JSON.stringify({ error: 'OpenAI API key not configured' }),
        { 
          status: 500, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Calculate target word count based on duration (150 words per minute)
    const wordsPerMinute = 150
    const targetWords = Math.floor((duration / 60) * wordsPerMinute)
    const minWords = Math.max(120, targetWords - 20);
    const maxWords = Math.min(200, targetWords + 20);

    // System prompt for sales enablement focus
    const systemPrompt = `You are a world-class sales enablement leader. 
Your job: write compelling, conversational video scripts for sales teams. 
Each script is read aloud by a virtual presenter in 60–90 seconds, so it must:
- Be between 120–200 words (based on the selected target).
- Use short, simple sentences for clear speech and lip-sync.
- Sound motivational, confident, and engaging — avoid jargon and corporate clichés.
- Explain the value of the release in plain business terms.
- Highlight 2–3 sales drivers: how this helps close deals, increase ACV, or expand accounts.
- End with a clear rallying call: why this matters for sales now.

Tone:
- Direct, clear, and energising. 
- Written for the sales team, not customers.
- Balance excitement with clarity.

Always return plain text only — no JSON, no formatting.`;

    // Build features list from available data
    let featuresList = '';
    if (productboardFeatures && productboardFeatures.length > 0) {
      productboardFeatures.forEach((feature, index) => {
        featuresList += `${index + 1}. ${feature.name} — ${feature.description || 'No description available'}\n`;
      });
    } else if (prodpadIdeas && prodpadIdeas.length > 0) {
      prodpadIdeas.forEach((idea, index) => {
        featuresList += `${index + 1}. ${idea.title} — ${idea.description || 'No description available'}\n`;
      });
    }

    // User prompt with context
    const userPrompt = `Context:
Company: ${launch.organization?.name || 'Vee'}
Product/Portfolio: ${launch.products?.name || 'Vee Platform'}
Release: ${launch.name}
Target launch date: ${launch.launch_date || 'TBD'}

Features in this release:
${featuresList || 'New features and improvements to enhance user experience.'}

Task:
Create a ${minWords}–${maxWords} word video script for the sales enablement team. 
The script should:
- Start with a strong opening hook.
- Summarise the release in plain language.
- Highlight how these features help sales win and expand deals.
- Give 2–3 specific talking points reps can use with customers.
- End with a motivational close.`;

    console.log('Generating script with OpenAI GPT-4o...');

    // Generate script using OpenAI GPT-4o
    const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        max_tokens: 800,
        temperature: 0.2
      })
    })

    if (!openaiResponse.ok) {
      const errorText = await openaiResponse.text();
      console.error(`OpenAI API error: ${openaiResponse.status} - ${errorText}`);
      return new Response(
        JSON.stringify({ error: `OpenAI API error: ${openaiResponse.status}` }),
        { 
          status: 500, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    const openaiData = await openaiResponse.json()
    let script = openaiData.choices?.[0]?.message?.content || 'Script generation failed'
    
    // Remove bracketed stage directions like [Opening with enthusiasm]
    script = script.replace(/\[[\w\s,]+\]\s*/g, '');
    
    console.log('Script generated successfully, length:', script.length);

    return new Response(JSON.stringify({ script }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('Error generating script:', error)
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }
})
