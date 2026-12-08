import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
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
    const { buyerRoomId, personaData, companyData, launchContext } = await req.json();
    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
    
    if (!OPENAI_API_KEY) {
      throw new Error('OpenAI API key not configured');
    }

    // Generate AI-powered executive summary
    const prompt = `
Create a compelling executive summary for a buyer enablement room based on:

Buyer Persona: ${personaData?.name || 'Business Decision Maker'}
- Role: ${personaData?.role_title || 'Executive'}
- Industry: ${personaData?.industry || 'Technology'}
- Company Size: ${personaData?.company_size || 'Enterprise'}
- Key Goals: ${personaData?.goals?.join(', ') || 'Drive business growth'}
- Pain Points: ${personaData?.pain_points?.join(', ') || 'Operational inefficiencies'}

Company Context:
- Company: ${companyData?.name || 'Prospective Client'}
- Industry: ${companyData?.industry || 'Technology'}
- Size: ${companyData?.employees ? `${companyData.employees} employees` : 'Enterprise scale'}

Launch/Product Context:
- Product: ${launchContext?.product_name || 'Our Solution'}
- Key Features: ${launchContext?.key_features?.join(', ') || 'Advanced capabilities'}
- Value Props: ${launchContext?.value_propositions?.join(', ') || 'Improved efficiency and ROI'}

Write a personalized 2-3 paragraph executive summary that:
1. Addresses their specific role and industry challenges
2. Positions our solution as the answer to their pain points
3. Highlights relevant ROI and business outcomes
4. Creates urgency around their goals

Keep it executive-level (avoid technical jargon), compelling, and actionable.
`;

    const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4',
        messages: [
          {
            role: 'system',
            content: 'You are an expert sales and marketing executive who creates compelling, personalized executive summaries for B2B buyer enablement rooms.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 800,
        temperature: 0.7
      })
    });

    const aiData = await openaiResponse.json();
    const summary = aiData.choices?.[0]?.message?.content || 'Unable to generate summary at this time.';

    // Store the generated summary
    const { error: insertError } = await supabase
      .from('buyer_room_summaries')
      .insert({
        buyer_room_id: buyerRoomId,
        executive_summary: summary,
        persona_context: personaData,
        company_context: companyData,
        launch_context: launchContext,
        generated_at: new Date().toISOString()
      });

    if (insertError) {
      console.error('Error storing summary:', insertError);
    }

    return new Response(
      JSON.stringify({ 
        summary,
        generated_at: new Date().toISOString()
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    );

  } catch (error) {
    console.error('AI executive summary error:', error);
    return new Response(
      JSON.stringify({ 
        error: 'Failed to generate executive summary', 
        details: error instanceof Error ? error.message : 'Unknown error' 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    );
  }
});