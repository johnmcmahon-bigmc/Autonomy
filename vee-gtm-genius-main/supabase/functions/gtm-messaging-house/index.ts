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
    const { productId, productName, productFunction, launchContext, personaData, icpData, competitiveLandscape, coreDifferentiators, brandVoice, positioningData, primaryFeatures, painPointsSolved, currentUseCases, visionMission, shortTermGoals, longTermGoals, valuePropositionData } = await req.json();

    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');
    if (!lovableApiKey) {
      throw new Error('Lovable AI key not configured');
    }

    const messagingPrompt = `Momentum Messaging House Generator

You're an advanced marketing copywriter collaborating with brand strategists. Your task is to generate a complete Momentum Messaging House for a product using strategic inputs provided below. The output should clearly communicate the product's value, differentiation, and emotional appeal—aligned to the brand's tone.

🔍 Strategic Foundation:
${icpData ? `ICP Output: ${icpData}` : ''}
${personaData ? `Persona Output: ${personaData}` : ''}
${valuePropositionData ? `Value Proposition Output: ${valuePropositionData}` : ''}
${positioningData ? `Positioning Output: ${positioningData}` : ''}

📦 Product Basics:
Product Name: ${productName}
Product Function: ${productFunction}
Launch Context: ${launchContext}

🌟 Target Market & Positioning:
Buyer Personas: ${personaData ? 'Provided above' : 'Not provided'}
Ideal Customer Profile (ICP): ${icpData ? 'Provided above' : 'Not provided'}
Competitive Landscape: ${competitiveLandscape}
Core Differentiators: ${coreDifferentiators}

🎣️ Brand & Voice Details:
Brand Voice: ${brandVoice}
Positioning Statement: ${positioningData ? 'Provided above' : 'Not provided'}

🧠 Key Product Benefits & Features:
Primary Features: ${primaryFeatures}
Pain Points Solved: ${painPointsSolved}
Current Customer Use Cases: ${currentUseCases}

🏁 Company & Product Goals:
Vision/Mission: ${visionMission}
Short-Term Goals: ${shortTermGoals}
Long-Term Goals: ${longTermGoals}

Generate a complete Momentum Messaging House with the following structure:

🏗 Momentum Messaging House: ${productName}

1. Overview Messaging Elements
- Product Name
- Vision Statement (1-line inspirational vision)
- Strapline (Crisp product tagline or slogan)

2. Propositions (Short, Long & Differentiation)
- Short Proposition (One or two sentences summarizing the product's core promise)
- Long Proposition (Expanded product narrative – what it does, the problem it solves, who it helps, and why it matters)
- Why ${productName}? (List 3–4 proof points or differentiators that show why this product stands out)

3. Value Pillars (x3)
For each pillar, provide:
- Pillar Title (e.g., Strategic Alignment)
- Strapline (Short, punchy descriptor)
- Core Capabilities (Bullet list of core features in this pillar)
- Snappy Message (A memorable one-liner)
- Description (Short paragraph explaining the value this delivers)
- Personas (Which personas benefit from this pillar)
- Scenarios (Example situation this pillar supports)
- Use Cases (Real or hypothetical applications, ideally measurable)

4. Targeting & Audience Alignment
- Ideal Customer Profile (ICP) summary
- Buyer Personas and their goals, pains, and key buying triggers
- Primary Use Cases (Key JTBDs / outcomes the product supports)

Create compelling, memorable messaging that differentiates the product and resonates with target personas. Focus on outcomes and emotional appeal, not just features.`;

    console.log('Generating momentum messaging house with Lovable AI...');

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-pro',
        messages: [
          { role: 'system', content: 'You are an expert marketing copywriter and brand strategist specializing in creating compelling messaging frameworks. Focus on emotional resonance, clear differentiation, and outcome-driven messaging that drives action.' },
          { role: 'user', content: messagingPrompt }
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        throw new Error('Rate limit exceeded. Please try again in a moment.');
      }
      if (response.status === 402) {
        throw new Error('AI credits exhausted. Please add more credits.');
      }
      const errorData = await response.text();
      console.error('Lovable AI error:', errorData);
      throw new Error(`Lovable AI error: ${response.status}`);
    }

    const data = await response.json();
    const messagingContent = data.choices[0].message.content;

    // Store the messaging house in knowledge entities
    const { data: messagingEntity, error: messagingError } = await supabase
      .from('knowledge_entities')
      .insert({
        entity_type: 'messaging_house',
        entity_id: `messaging_${productId}`,
        name: `Momentum Messaging House for ${productName}`,
        description: 'AI-generated comprehensive messaging framework and value communication strategy',
        properties: {
          product_id: productId,
          product_name: productName,
          analysis_content: messagingContent,
          generated_at: new Date().toISOString(),
          input_parameters: {
            productFunction,
            launchContext,
            competitiveLandscape,
            coreDifferentiators,
            brandVoice,
            primaryFeatures,
            painPointsSolved,
            currentUseCases,
            visionMission,
            shortTermGoals,
            longTermGoals
          }
        },
        product_id: productId,
        source_type: 'ai_generated',
        created_by: 'gtm-messaging-house'
      })
      .select()
      .single();

    if (messagingError) {
      console.error('Error storing messaging entity:', messagingError);
    }

    console.log('Messaging house generation completed successfully');

    return new Response(
      JSON.stringify({ 
        success: true, 
        messagingContent,
        entityId: messagingEntity?.id 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in gtm-messaging-house:', error);
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});