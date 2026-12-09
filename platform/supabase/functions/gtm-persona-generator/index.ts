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
    const { productId, productName, productOverview, useCases, differentiators, primaryUserRoles, icpData } = await req.json();

    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');
    if (!lovableApiKey) {
      throw new Error('Lovable AI key not configured');
    }

    const personaPrompt = `🧠 Role Context
You are a B2B product marketing strategist tasked with creating high-fidelity buyer personas for a new product. These personas will be used in go-to-market planning, sales enablement, and product strategy.

📦 Product Context
Product Name: ${productName}
Product Overview: ${productOverview}
Use Cases: ${useCases}
Differentiators: ${differentiators}
Primary User Roles: ${primaryUserRoles}

${icpData ? `📊 ICP Data:\n${icpData}` : ''}

Generate detailed buyer personas for the product described above. Create 3-4 personas maximum. Format each persona as a structured card with the following sections:

🔹 [Persona Card: ((Persona Name))]

For each persona, provide:

🧑 Persona Name & Role
- Descriptive, memorable name (e.g., "Strategic Sam")
- Job title and typical seniority

🖙️ Buyer Type
- Economic / Technical / User / Coach / Other
- Brief justification for the classification

📈 Years of Experience
- Average years in role
- Impact on risk tolerance and innovation appetite

💼 Key Characteristics
- Work style (e.g. analytical, collaborative)
- Communication preferences
- Professional values (e.g. speed, security, ROI)

✅ Jobs to Be Done
- Core responsibilities
- Workflows or goals this product supports

⚠️ Pain Points
- Day-to-day frustrations
- Systemic challenges or blockers

🌟 Goals & Motivations
- Career and organisational goals
- Typical KPIs or OKRs

🎯 Gains
- Desired outcomes or improvements
- Emotional or business-level results they care about

😖 Frustrations
- Repeated disappointments or past failures with similar tools
- Process inefficiencies they dislike

🚀 Quick Wins
- Simple actions or features that deliver instant value
- Confidence-building moments early in the customer journey

🔍 Preferred Features & Decision Criteria
- Product aspects they prioritise (e.g. ease of integration, compliance)
- Triggers for buying or switching

📊 ICP & CRM Insights
- Firmographics (industry, size, region, revenue model)
- Technographics (tools used across stack)
- Common deal patterns and buying behavior

🧠 Additional Logical Attributes
- Buying authority
- Procurement style (pilot-friendly, top-down mandate, committee-based)
- Interaction tendencies with sales or marketing teams

Generate realistic, concrete personas with specific patterns and practical implications. Avoid vague generalisations.`;

    console.log('Generating buyer personas with OpenAI...');

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: 'You are an expert B2B product marketing strategist specializing in creating detailed, actionable buyer personas. Focus on realistic patterns and practical insights that can be used for go-to-market strategy and sales enablement.' },
          { role: 'user', content: personaPrompt }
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
    const personaContent = data.choices[0].message.content;

    // Store the persona analysis in knowledge entities
    const { data: personaEntity, error: personaError } = await supabase
      .from('knowledge_entities')
      .insert({
        entity_type: 'buyer_personas',
        entity_id: `personas_${productId}`,
        name: `Buyer Personas for ${productName}`,
        description: 'AI-generated buyer persona analysis',
        properties: {
          product_id: productId,
          product_name: productName,
          analysis_content: personaContent,
          generated_at: new Date().toISOString(),
          input_parameters: {
            productOverview,
            useCases,
            differentiators,
            primaryUserRoles
          }
        },
        product_id: productId,
        source_type: 'ai_generated',
        created_by: 'gtm-persona-generator'
      })
      .select()
      .single();

    if (personaError) {
      console.error('Error storing persona entity:', personaError);
    }

    console.log('Persona generation completed successfully');

    return new Response(
      JSON.stringify({ 
        success: true, 
        personaContent,
        entityId: personaEntity?.id 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in gtm-persona-generator:', error);
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});