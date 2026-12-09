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
    const { productId, productName, productDescription, targetAudience, keyFeatures, businessStage, geographicFocus, knownCompetitors, icpData } = await req.json();

    const openAIApiKey = Deno.env.get('OPENAI_API_KEY');
    if (!openAIApiKey) {
      throw new Error('OpenAI API key not configured');
    }

    const competitorPrompt = `Generate a detailed competitive analysis for a product using the context provided below. Follow best-practice frameworks and segment your analysis using the following 11 categories. Include qualitative insights as well as quantifiable scoring for each competitor, enabling placement in a Gartner-style Magic Quadrant based on Ability to Execute and Completeness of Vision.

🗒 Context  
Product Name: ${productName}
Product Description: ${productDescription}
Target Audience: ${targetAudience}
Key Features / Differentiators: ${keyFeatures}
Stage of Business: ${businessStage}
Geographic Focus: ${geographicFocus}
Known Competitors: ${knownCompetitors || 'Please identify relevant competitors'}

${icpData ? `💡 Ideal Customer Profile (ICP):\n${icpData}` : ''}

🌊 Structure the Output Using the Following Sections:

1. **Product Overview**  
– Product name, company, industry, primary function, launch stage, geographic focus, website, mission  

2. **Product Offering**  
– Core features, unique selling proposition (USP), roadmap direction, integration capabilities  
– Include a short summary of how each competitor's offering compares to yours  

3. **Target Market & Positioning**  
– Audience segments, company sizes, geographies served  
– Differentiation and messaging focus, market share if known  

4. **Pricing Strategy**  
– Pricing model (e.g. freemium, usage-based, tiered), entry to enterprise pricing, free trials, discounting approaches  

5. **Partnerships & Customer Base**  
– Key partnerships, notable customers, case studies, customer retention/satisfaction data if available  

6. **Go-to-Market Strategy**  
– Channels used (inbound, outbound, PLG, etc.), sales motions, CAC, conversion strategies, sales cycle dynamics  

7. **Technical Differentiators**  
– Tech stack highlights, performance, extensibility (e.g. API, SDK), compliance, security standards  

8. **SWOT Snapshot**  
– Bullet-point summary of each competitor's Strengths, Weaknesses, Opportunities, and Threats in relation to your product  

9. **Recent Developments**  
– Notable product launches, funding events, rebrands, M&A activity, pricing or GTM shifts in the last 6–12 months  

10. **Gartner-style Scoring & Magic Quadrant Placement**  
Assign a score out of 10 in each of the following two categories for each competitor:

- **Ability to Execute** (product quality, customer base, GTM traction, partnerships)  
- **Completeness of Vision** (innovation, roadmap, market understanding, long-term strategy)  

Summarize results in a table format with quadrant placement:
- **Leaders**: High execution + high vision  
- **Challengers**: High execution + lower vision  
- **Visionaries**: High vision + lower execution  
- **Niche Players**: Lower execution + lower vision  

11. **Strategic Recommendations**  
– What does the analysis reveal?  
– What should the product or GTM team do next?  
– Where are the biggest gaps or opportunities?

Provide detailed, actionable insights with specific data points where possible. Focus on practical implications for competitive positioning and go-to-market strategy.`;

    console.log('Generating competitor analysis with OpenAI...');

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openAIApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-5-2025-08-07',
        messages: [
          { role: 'system', content: 'You are a senior competitive intelligence analyst and product marketing strategist. Provide comprehensive, data-driven competitive analysis with actionable insights for strategic positioning and go-to-market planning.' },
          { role: 'user', content: competitorPrompt }
        ],
        max_completion_tokens: 4000,
      }),
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error('OpenAI API error:', errorData);
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const data = await response.json();
    const competitorContent = data.choices[0].message.content;

    // Store the competitor analysis in knowledge entities
    const { data: competitorEntity, error: competitorError } = await supabase
      .from('knowledge_entities')
      .insert({
        entity_type: 'competitor_analysis',
        entity_id: `competitors_${productId}`,
        name: `Competitor Analysis for ${productName}`,
        description: 'AI-generated competitive intelligence analysis',
        properties: {
          product_id: productId,
          product_name: productName,
          analysis_content: competitorContent,
          generated_at: new Date().toISOString(),
          input_parameters: {
            productDescription,
            targetAudience,
            keyFeatures,
            businessStage,
            geographicFocus,
            knownCompetitors
          }
        },
        product_id: productId,
        source_type: 'ai_generated',
        created_by: 'gtm-competitor-analysis'
      })
      .select()
      .single();

    if (competitorError) {
      console.error('Error storing competitor entity:', competitorError);
    }

    console.log('Competitor analysis completed successfully');

    return new Response(
      JSON.stringify({ 
        success: true, 
        competitorContent,
        entityId: competitorEntity?.id 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in gtm-competitor-analysis:', error);
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});