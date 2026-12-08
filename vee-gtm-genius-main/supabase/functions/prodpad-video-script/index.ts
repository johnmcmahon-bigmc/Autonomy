import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface VideoScriptRequest {
  launchId: string
  initiativeId: string
  targetDuration?: number // in seconds, defaults to 120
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

    const { launchId, initiativeId, targetDuration = 120 }: VideoScriptRequest = await req.json()

    if (!launchId || !initiativeId) {
      return new Response(
        JSON.stringify({ error: 'Missing launchId or initiativeId' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Get launch details to find product and integration
    const { data: launch, error: launchError } = await supabaseClient
      .from('launches')
      .select('product_id, name, description')
      .eq('id', launchId)
      .single()

    if (launchError) {
      console.error('Error fetching launch:', launchError)
      throw launchError
    }

    // Get ProdPad integration for this product
    const { data: integration, error: integrationError } = await supabaseClient
      .from('integrations')
      .select('id')
      .eq('product_id', launch.product_id)
      .eq('integration_type', 'prodpad')
      .single()

    if (integrationError) {
      console.error('Error fetching ProdPad integration:', integrationError)
      throw integrationError
    }

    // Get initiative details - first try by prodpad_id, then fallback to local id
    let initiative = null;
    let initiativeError = null;
    
    // Try by prodpad_id first
    const { data: initiativeByProdPadId } = await supabaseClient
      .from('prodpad_initiatives')
      .select('*')
      .eq('integration_id', integration.id)
      .eq('prodpad_id', initiativeId)
      .single()

    if (initiativeByProdPadId) {
      initiative = initiativeByProdPadId;
    } else {
      // Fallback to local id (for existing data)
      const { data: initiativeByLocalId, error: localError } = await supabaseClient
        .from('prodpad_initiatives')
        .select('*')
        .eq('integration_id', integration.id)
        .eq('id', initiativeId)
        .single()
      
      initiative = initiativeByLocalId;
      initiativeError = localError;
    }

    if (!initiative) {
      console.error('Error fetching initiative:', initiativeError)
      throw new Error(`Initiative ${initiativeId} not found`)
    }

    // Get ideas linked to this initiative - use the prodpad_id from the initiative
    const { data: ideas, error: ideasError } = await supabaseClient
      .from('prodpad_ideas')
      .select('*')
      .eq('integration_id', integration.id)
      .eq('initiative_id', initiative.prodpad_id || initiativeId)
      .limit(5) // Limit to top 5 ideas for conciseness

    if (ideasError) {
      console.error('Error fetching ideas:', ideasError)
      throw ideasError
    }

    // Only generate script if there are ideas
    if (!ideas || ideas.length === 0) {
      return new Response(
        JSON.stringify({ 
          error: 'No ideas found for this initiative. Cannot generate script without feature details.' 
        }),
        { 
          status: 404, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Get product context for better personalization
    const { data: product, error: productError } = await supabaseClient
      .from('products')
      .select('name')
      .eq('id', launch.product_id)
      .single()

    if (productError) {
      console.error('Error fetching product:', productError)
    }

    // Helper function to strip HTML tags
    const stripHtml = (text: string): string => {
      if (!text) return '';
      return text.replace(/<[^>]*>/g, '').replace(/&[#A-Za-z0-9]+;/g, ' ').trim();
    }

    // Generate video script based on ProdPad data
    const productName = product?.name || 'our product'
    const releaseName = launch.name || initiative.name
    const keyFeatures = ideas.slice(0, 3).map(idea => idea.title).join(', ')
    
    // Estimate speaking pace (average 150 words per minute)
    const wordsPerMinute = 150
    const targetWords = Math.floor((targetDuration / 60) * wordsPerMinute)
    
    let script = `Hello team! I'm excited to share details about our upcoming ${releaseName} release for ${productName}.

${initiative.description ? `This release focuses on ${stripHtml(initiative.description).toLowerCase()}.` : ''}

Here are the key features we're delivering:

${ideas.map((idea, index) => {
  const cleanDescription = stripHtml(idea.description || '');
  const description = cleanDescription ? ` - ${cleanDescription.substring(0, 100)}${cleanDescription.length > 100 ? '...' : ''}` : '';
  return `${index + 1}. ${idea.title}${description}`;
}).join('\n\n')}

${ideas.length > 3 ? `\n\nPlus ${ideas.length - 3} additional enhancements that will improve the user experience.` : ''}

${initiative.start_date ? `We're planning to launch ${new Date(initiative.start_date).toLocaleDateString()}.` : ''}

This release demonstrates our commitment to delivering value to our customers and staying ahead of the competition.

For technical questions, reach out to the product team. For sales enablement materials, check our launch assets.

Thanks for your attention, and let's make this launch a success!`

    // Adjust script length if needed
    const words = script.split(' ').length
    if (words > targetWords * 1.1) {
      // Script is too long, create a shorter version
      script = `Hello team! Excited to introduce ${releaseName} for ${productName}.

Key features include:
${ideas.slice(0, 2).map(idea => `• ${idea.title}`).join('\n')}

${initiative.start_date ? `Launch target: ${new Date(initiative.start_date).toLocaleDateString()}` : ''}

This release delivers significant value to our customers. Check launch assets for sales materials.

Let's make it a success!`
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        script,
        metadata: {
          estimatedDuration: Math.ceil((script.split(' ').length / wordsPerMinute) * 60),
          wordCount: script.split(' ').length,
          featureCount: ideas.length,
          initiativeName: initiative.name
        },
        message: 'Video script generated successfully' 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )

  } catch (error) {
    console.error('Video script generation error:', error)
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  }
})