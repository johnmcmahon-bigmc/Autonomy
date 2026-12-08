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
    const { productId, productContent, icpData, personaData, jtbdData, valueProposition, competitorAnalysis } = await req.json();

    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');
    if (!lovableApiKey) {
      throw new Error('Lovable AI key not configured');
    }

    const positioningPrompt = `Positioning Strategy Generator (for Products & Services)

You're a senior product marketer and brand strategist tasked with creating a winning positioning strategy. You'll use provided product/service content and strategic add-ons to define target, category, problem, differentiation, and supporting narrative blocks that clarify how the product wins.

📥 Source Content
${productContent}

📊 Strategic Add-Ons for Higher Accuracy

${icpData ? `ICP Output: ${icpData}` : ''}

${personaData ? `Buyer Persona Output: ${personaData}` : ''}

${jtbdData ? `JTBD Output: ${jtbdData}` : ''}

${valueProposition ? `Value Proposition: ${valueProposition}` : ''}

${competitorAnalysis ? `Competitor Analysis: ${competitorAnalysis}` : ''}

📄 Output Structure (Positioning Strategy Canvas)

🧡 Positioning Summary
Concise positioning thesis in one line:
"[Product/Service] is taking a [Category or Use Case-Based] positioning strategy."

1. 🏷️ Target Definition
Create a table with:
- Target Company Type
- Target Department  
- Target Role
- Use Case or Job

2. 🧩 Problem, Status Quo & Differentiation
Create a 4-column analysis:
- Problem Summary
- Current Way (how it's solved now)
- Why That Sucks (what fails)
- Differentiation Summary (how you're better)

3. 💡 Capability Stack
Create a 3-column table:
- Capability
- Feature  
- Benefit

4. ⚔️ Competitive Positioning (Venn Alignment)
Analyze three segments:
- What customers want (use JTBD or ICP data)
- What you do best (use Value Prop + internal strengths)  
- What competitors do best (use Competitive Analysis)

Position in the "Winning Zone" = Overlap of customer desire and brand strength, not competitor dominance.

5. ✍️ Classic Positioning Statement
"For [ICP or persona], who [has this need], [product/service] is a [category] that [core benefit]. Unlike [primary alternative], it [differentiating reason to believe]."

Provide detailed, strategic insights with clear rationale for each positioning decision. Focus on practical implications for go-to-market execution and competitive differentiation.`;

    console.log('Generating positioning strategy with OpenAI...');

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-pro',
        messages: [
          { role: 'system', content: 'You are a senior product marketer and brand strategist with deep expertise in competitive positioning and go-to-market strategy. Create comprehensive positioning frameworks that drive clear market differentiation and strategic advantage.' },
          { role: 'user', content: positioningPrompt }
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
    const positioningContent = data.choices[0].message.content;

    // Store the positioning strategy in knowledge entities
    const { data: positioningEntity, error: positioningError } = await supabase
      .from('knowledge_entities')
      .insert({
        entity_type: 'positioning_strategy',
        entity_id: `positioning_${productId}`,
        name: `Positioning Strategy for ${productContent.split('\n')[0] || 'Product'}`,
        description: 'AI-generated positioning strategy and competitive framework',
        properties: {
          product_id: productId,
          analysis_content: positioningContent,
          generated_at: new Date().toISOString(),
          input_parameters: {
            productContent,
            hasICP: !!icpData,
            hasPersonas: !!personaData,
            hasJTBD: !!jtbdData,
            hasValueProp: !!valueProposition,
            hasCompetitorAnalysis: !!competitorAnalysis
          }
        },
        product_id: productId,
        source_type: 'ai_generated',
        created_by: 'gtm-positioning-strategy'
      })
      .select()
      .single();

    if (positioningError) {
      console.error('Error storing positioning entity:', positioningError);
    }

    console.log('Positioning strategy generation completed successfully');

    return new Response(
      JSON.stringify({ 
        success: true, 
        positioningContent,
        entityId: positioningEntity?.id 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in gtm-positioning-strategy:', error);
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});