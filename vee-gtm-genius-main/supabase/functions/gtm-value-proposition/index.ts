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
    const { productId, productName, productSummary, productCategory, icpData, personaData, positioningData, jtbdData } = await req.json();

    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');
    if (!lovableApiKey) {
      throw new Error('Lovable AI key not configured');
    }

    const valuePropositionPrompt = `Value Proposition Canvas Generator

You're a senior product marketer and strategist tasked with creating a complete Value Proposition Canvas for a new product.

📥 Required Inputs

Product Overview:
- Product Name: ${productName}
- Product Summary: ${productSummary}
- Product Category: ${productCategory}

Target Market:
${icpData ? `ICP (Ideal Customer Profile): ${icpData}` : ''}
${personaData ? `Buyer Personas: ${personaData}` : ''}

Strategic Foundation:
${positioningData ? `Positioning Statement: ${positioningData}` : ''}
${jtbdData ? `Jobs to Be Done (JTBD): ${jtbdData}` : ''}

🌟 Output Format: Value Proposition Canvas

📦 Product
Brief product description and positioning

✨ Gain Creators
- Specific gains the product creates for customers
- Quantifiable benefits and outcomes
- Emotional and functional gains

🛠️ Pain Relievers  
- Specific pains the product addresses
- How it eliminates frustrations and barriers
- Process improvements and efficiency gains

🌟 Customer Gains
- Desired outcomes customers seek
- Functional, emotional, and social gains
- Success metrics and KPIs improvement

❌ Customer Pains
- Frustrations and obstacles customers face
- Risks and negative outcomes they want to avoid
- Current process inefficiencies

🎯 JTBD (Jobs to Be Done)
- Core jobs customers hire the product to do
- Functional and emotional jobs
- Related jobs and job context

Structure the output as a comprehensive value proposition canvas with clear connections between customer needs and product solutions. Include specific examples and quantifiable benefits where possible.

Focus on creating compelling value propositions that clearly communicate why customers should choose this product over alternatives.`;

    console.log('Generating value proposition canvas with OpenAI...');

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-pro',
        messages: [
          { role: 'system', content: 'You are a senior product marketing strategist specializing in value proposition design and customer-centric messaging. Create compelling value propositions that clearly connect customer needs with product benefits.' },
          { role: 'user', content: valuePropositionPrompt }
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
    const valuePropositionContent = data.choices[0].message.content;

    // Store the value proposition in knowledge entities
    const { data: valuePropositionEntity, error: valuePropositionError } = await supabase
      .from('knowledge_entities')
      .insert({
        entity_type: 'value_proposition',
        entity_id: `value_prop_${productId}`,
        name: `Value Proposition Canvas for ${productName}`,
        description: 'AI-generated value proposition canvas and customer-product fit analysis',
        properties: {
          product_id: productId,
          product_name: productName,
          analysis_content: valuePropositionContent,
          generated_at: new Date().toISOString(),
          input_parameters: {
            productSummary,
            productCategory,
            hasICP: !!icpData,
            hasPersonas: !!personaData,
            hasPositioning: !!positioningData,
            hasJTBD: !!jtbdData
          }
        },
        product_id: productId,
        source_type: 'ai_generated',
        created_by: 'gtm-value-proposition'
      })
      .select()
      .single();

    if (valuePropositionError) {
      console.error('Error storing value proposition entity:', valuePropositionError);
    }

    console.log('Value proposition generation completed successfully');

    return new Response(
      JSON.stringify({ 
        success: true, 
        valuePropositionContent,
        entityId: valuePropositionEntity?.id 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in gtm-value-proposition:', error);
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});