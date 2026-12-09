import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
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
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { launchId } = await req.json();

    if (!launchId) {
      return new Response(JSON.stringify({ error: 'Launch ID is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log('Generating messaging for launch:', launchId);

    // Fetch launch details
    const { data: launch, error: launchError } = await supabaseClient
      .from('launches')
      .select(`
        id,
        name,
        description,
        launch_date,
        status,
        metadata,
        products (
          id,
          name,
          description
        )
      `)
      .eq('id', launchId)
      .single();

    if (launchError || !launch) {
      return new Response(JSON.stringify({ error: 'Launch not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Fetch release items
    const { data: releaseItems } = await supabaseClient
      .from('launch_release_items')
      .select('title, description, status, priority')
      .eq('launch_id', launchId);

    // Fetch product messaging/positioning if available
    const productsArr = launch.products as unknown as Array<{ id: string; name: string; description: string }> | null;
    const productId = productsArr?.[0]?.id;
    let productContext = '';
    
    if (productId) {
      const { data: messagingHouse } = await supabaseClient
        .from('messaging_house')
        .select('*')
        .eq('product_id', productId)
        .order('created_at', { ascending: false })
        .limit(1);

      const { data: personas } = await supabaseClient
        .from('personas')
        .select('name, role, pain_points, goals')
        .eq('product_id', productId)
        .limit(3);

      const { data: icpData } = await supabaseClient
        .from('icp_data')
        .select('*')
        .eq('product_id', productId)
        .limit(1);

      if (messagingHouse?.[0]) {
        productContext += `\nExisting Product Messaging:\n${JSON.stringify(messagingHouse[0], null, 2)}`;
      }
      if (personas && personas.length > 0) {
        productContext += `\nTarget Personas:\n${JSON.stringify(personas, null, 2)}`;
      }
      if (icpData?.[0]) {
        productContext += `\nIdeal Customer Profile:\n${JSON.stringify(icpData[0], null, 2)}`;
      }
    }

    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');
    if (!lovableApiKey) {
      throw new Error('Lovable AI key not configured');
    }

    // Build context-rich prompt
    const prompt = `You are a product marketing expert tasked with creating compelling launch messaging.

Launch Details:
- Launch Name: ${launch.name}
- Product: ${productsArr?.[0]?.name || 'Unknown'}
- Product Description: ${productsArr?.[0]?.description || 'Not provided'}
- Launch Description: ${launch.description || 'Not provided'}
- Launch Date: ${launch.launch_date || 'TBD'}
- Status: ${launch.status}

Release Features & Items:
${releaseItems && releaseItems.length > 0 ? releaseItems.map(item => `- ${item.title}: ${item.description || 'No description'} (${item.status})`).join('\n') : 'No specific release items provided'}

${productContext}

Create a comprehensive launch messaging framework with:

1. **Name**: A descriptive name for this messaging framework (e.g., "${launch.name} Launch Messaging")

2. **Core Value Proposition**: A compelling 2-3 sentence value proposition that clearly communicates:
   - What's being launched and why it matters
   - The primary benefit to customers
   - What makes this launch unique or important

3. **Key Benefits** (3-5 benefits): Specific, outcome-focused benefits. Each should:
   - Start with an action verb
   - Be customer-centric (not feature-focused)
   - Be concise (under 15 words each)

4. **Competitive Differentiators** (2-4 differentiators): What makes this launch stand out:
   - Focus on unique advantages
   - Compare implicitly (not explicitly naming competitors)
   - Be specific and credible

5. **Taglines** (2-3 options): Short, memorable phrases (5-7 words max):
   - Capture the essence of the launch
   - Be aspirational and memorable
   - Use active language

6. **Channel Snippets**: Tailored messaging for different channels:
   - email_subject: Compelling email subject line (50 chars max)
   - email_preview: First line of email (90 chars max)
   - social_short: Twitter/LinkedIn post (280 chars max)
   - website_hero: Hero section text (15-20 words)
   - sales_pitch: Elevator pitch for sales team (2-3 sentences)

Return ONLY a valid JSON object with this exact structure:
{
  "name": "string",
  "core_value_proposition": "string",
  "key_benefits": ["string", "string", "string"],
  "competitive_differentiators": ["string", "string"],
  "taglines": ["string", "string"],
  "channel_snippets": {
    "email_subject": "string",
    "email_preview": "string",
    "social_short": "string",
    "website_hero": "string",
    "sales_pitch": "string"
  }
}

Important: Focus on outcomes and customer impact. Use the release items to inform concrete benefits. If product context exists, align with existing messaging but emphasize what's new in this launch.`;

    console.log('Calling Lovable AI for messaging generation...');

    const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-pro',
        messages: [
          {
            role: 'system',
            content: 'You are an expert product marketing strategist who creates compelling, customer-focused messaging. You always return valid JSON responses.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        throw new Error('Rate limit exceeded. Please try again in a moment.');
      }
      if (aiResponse.status === 402) {
        throw new Error('AI credits exhausted. Please add more credits.');
      }
      const error = await aiResponse.text();
      console.error('Lovable AI error:', error);
      throw new Error('Failed to generate messaging from AI');
    }

    const aiResult = await aiResponse.json();
    const content = aiResult.choices[0]?.message?.content;

    if (!content) {
      throw new Error('No content generated from AI');
    }

    // Parse JSON response
    let messaging;
    try {
      // Try to extract JSON from markdown code blocks if present
      const jsonMatch = content.match(/```json\n?([\s\S]*?)\n?```/) || content.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch ? (jsonMatch[1] || jsonMatch[0]) : content;
      messaging = JSON.parse(jsonStr);
    } catch (parseError) {
      console.error('Error parsing AI response:', parseError);
      console.error('AI response content:', content);
      throw new Error('Failed to parse AI response');
    }

    console.log('Successfully generated messaging');

    return new Response(JSON.stringify({
      success: true,
      messaging,
      launchName: launch.name
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error generating launch messaging:', error);
    return new Response(JSON.stringify({
      error: (error as Error).message || 'Internal server error'
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
