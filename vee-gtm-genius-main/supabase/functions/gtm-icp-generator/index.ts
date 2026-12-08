import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const supabase = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
);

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
    const { productId, productName, productDescription, targetAudience, keyFeatures, gtmStrategy, businessStage, geographicFocus } = await req.json();

    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');
    if (!lovableApiKey) {
      throw new Error('Lovable AI key not configured');
    }

    const icpPrompt = `Generate a detailed Ideal Customer Profile (ICP) for a product based on the description provided. 

Use best-practice segmentation, including firmographics, technographics, use cases, goals, pain points, buying behavior, competitive alternatives, and psychographics.

Product Name: ${productName}
Product Description: ${productDescription}
Target Audience: ${targetAudience}
Key Features / Differentiators: ${keyFeatures}
Go-to-Market Strategy: ${gtmStrategy}
Stage of Business: ${businessStage}
Geographic Focus: ${geographicFocus}

Structure the ICP using the following categories:

1. Firmographics – Industry, company size, maturity, geography, and business model
2. Technographics – Tools and platforms typically used by the customer
3. Use Case Fit – Key problems the product solves and how it integrates into the user's workflow
4. Pain Points – Common challenges that motivate buying behavior
5. Goals – Both short-term and long-term business goals of the ideal customer
6. Buying Process – Triggers, decision-makers, influencers, sales cycle, and procurement preferences
7. Competitive Alternatives – Existing tools or processes customers use and why those are falling short
8. Psychographics / Operational Traits – Culture, mindset, decision-making style, working behavior
9. Channels & Influence – Where the customer learns, communities they're in, influencers they trust
10. Timing/Trigger Signals – When is the right time to engage this ICP?

Provide detailed, actionable insights for each category. Format the output in clear sections with bullet points and specific details.`;

    console.log('Generating ICP with OpenAI...');

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-pro',
        messages: [
          { role: 'system', content: 'You are a senior B2B product marketing strategist with deep expertise in creating detailed Ideal Customer Profiles. Provide comprehensive, actionable insights based on the product information provided.' },
          { role: 'user', content: icpPrompt }
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        throw new Error('Rate limit exceeded. Please wait and try again.');
      }
      if (response.status === 402) {
        throw new Error('AI credits required. Please add credits to continue.');
      }
      const errorData = await response.text();
      console.error('Lovable AI error:', errorData);
      throw new Error(`AI API error: ${response.status}`);
    }

    const data = await response.json();
    const icpContent = data.choices[0].message.content;

    // Store the ICP analysis in knowledge entities
    const { data: icpEntity, error: icpError } = await supabase
      .from('knowledge_entities')
      .insert({
        entity_type: 'icp_analysis',
        entity_id: `icp_${productId}`,
        name: `ICP Analysis for ${productName}`,
        description: 'AI-generated Ideal Customer Profile analysis',
        properties: {
          product_id: productId,
          product_name: productName,
          analysis_content: icpContent,
          generated_at: new Date().toISOString(),
          input_parameters: {
            productDescription,
            targetAudience,
            keyFeatures,
            gtmStrategy,
            businessStage,
            geographicFocus
          }
        },
        product_id: productId,
        source_type: 'ai_generated',
        created_by: 'gtm-icp-generator'
      })
      .select()
      .single();

    if (icpError) {
      console.error('Error storing ICP entity:', icpError);
    }

    console.log('ICP generation completed successfully');

    return new Response(
      JSON.stringify({ 
        success: true, 
        icpContent,
        entityId: icpEntity?.id 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in gtm-icp-generator:', error);
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});