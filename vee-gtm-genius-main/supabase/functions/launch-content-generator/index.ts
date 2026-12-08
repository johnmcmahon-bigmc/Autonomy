import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface ContentRequest {
  launch_id: string
  content_type: 'announcement_email' | 'press_release' | 'blog_post' | 'social_posts' | 'release_notes' | 'launch_checklist' | 'stakeholder_update'
  target_audience: string
  tone: 'professional' | 'casual' | 'technical' | 'enthusiastic'
  user_id: string
  custom_instructions?: string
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
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY')
    if (!lovableApiKey) {
      throw new Error('Lovable AI key not configured')
    }

    const requestData: ContentRequest = await req.json()
    console.log('Content generation request:', requestData)

    // Get launch context
    const { data: launch, error: launchError } = await supabaseClient
      .from('launches')
      .select(`
        *,
        products!inner (
          name,
          description,
          portfolios!inner (
            teams!inner (
              organization_id,
              organizations!inner (name)
            )
          )
        )
      `)
      .eq('id', requestData.launch_id)
      .single()

    if (launchError || !launch) {
      throw new Error('Launch not found')
    }

    // Get messaging house and personas for context
    const [
      { data: messagingHouse },
      { data: personas },
      { data: tasks }
    ] = await Promise.all([
      supabaseClient
        .from('messaging_house')
        .select('*')
        .eq('product_id', launch.product_id)
        .limit(1),
      supabaseClient
        .from('personas')
        .select('*')
        .eq('product_id', launch.product_id),
      supabaseClient
        .from('launch_tasks')
        .select('*')
        .eq('launch_id', requestData.launch_id)
        .eq('status', 'completed')
    ])

    // Generate content based on type
    const aiPrompt = generateContentPrompt(requestData, launch, messagingHouse?.[0], personas || [], tasks || [])

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [{ role: 'user', content: aiPrompt }],
      }),
    })

    if (!response.ok) {
      if (response.status === 429) {
        throw new Error('Rate limit exceeded. Please try again in a moment.')
      }
      if (response.status === 402) {
        throw new Error('AI credits exhausted. Please add more credits.')
      }
      throw new Error(`Lovable AI error: ${response.status}`)
    }

    const aiResult = await response.json()
    const generatedContent = aiResult.choices[0]?.message?.content || ''

    // Store the generated content
    const { data: asset, error: assetError } = await supabaseClient
      .from('launch_assets')
      .insert({
        launch_id: requestData.launch_id,
        asset_type: requestData.content_type,
        title: `Generated ${requestData.content_type.replace('_', ' ')}`,
        content: generatedContent,
        status: 'draft',
        created_by: requestData.user_id
      })
      .select()
      .single()

    if (assetError) throw assetError

    console.log('Content generated and stored:', asset.id)

    return new Response(JSON.stringify({
      success: true,
      asset,
      content: generatedContent
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (error) {
    console.error('Error in launch-content-generator:', error)
    
    return new Response(JSON.stringify({ 
      error: (error as Error).message || 'Internal server error',
      success: false
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})

function generateContentPrompt(
  requestData: ContentRequest, 
  launch: any, 
  messagingHouse: any, 
  personas: any[], 
  completedTasks: any[]
) {
  const baseContext = `
PRODUCT CONTEXT:
- Product: ${launch.products?.name}
- Description: ${launch.products?.description || 'Not provided'}
- Organization: ${launch.products?.portfolios?.teams?.organizations?.name}

LAUNCH CONTEXT:
- Launch: ${launch.name}
- Description: ${launch.description || 'Not provided'}
- Status: ${launch.status}
- Launch Date: ${launch.launch_date || 'TBD'}

MESSAGING CONTEXT:
${messagingHouse ? `
- Value Prop: ${messagingHouse.value_proposition || 'Not defined'}
- Key Messages: ${messagingHouse.key_messages?.join(', ') || 'Not defined'}
` : '- No messaging house defined'}

AUDIENCE CONTEXT:
- Target: ${requestData.target_audience}
- Personas: ${personas?.map(p => `${p.name} (${p.role_title})`).join(', ') || 'Not defined'}

PROGRESS CONTEXT:
- Completed Tasks: ${completedTasks?.length || 0}
- Key Completed: ${completedTasks?.slice(0, 3).map(t => t.title).join(', ') || 'None'}

INSTRUCTIONS:
- Tone: ${requestData.tone}
- Content Type: ${requestData.content_type}
${requestData.custom_instructions ? `- Custom: ${requestData.custom_instructions}` : ''}
`

  switch (requestData.content_type) {
    case 'announcement_email':
      return `${baseContext}
Generate a compelling announcement email for this launch. Include:
- Subject line
- Personalized greeting
- Clear value proposition
- Key benefits
- Call to action
- Professional signature

Format as complete email ready to send.`

    case 'press_release':
      return `${baseContext}
Generate a professional press release for this launch. Include:
- Compelling headline
- Location and date
- Executive quote
- Product benefits
- Market context
- Company boilerplate
- Contact information

Follow AP style guidelines.`

    case 'blog_post':
      return `${baseContext}
Generate an engaging blog post announcing this launch. Include:
- SEO-optimized title
- Introduction hook
- Problem/solution narrative
- Feature highlights
- Customer benefits
- Call to action
- Meta description

Target 800-1200 words, conversational tone.`

    case 'social_posts':
      return `${baseContext}
Generate 5 social media posts for different platforms:
1. LinkedIn (professional)
2. Twitter/X (concise)
3. Facebook (engaging)
4. Instagram (visual-focused)
5. YouTube (description)

Include relevant hashtags and mentions.`

    case 'release_notes':
      return `${baseContext}
Generate technical release notes. Include:
- Version/release identifier
- New features list
- Improvements
- Bug fixes
- Breaking changes (if any)
- Migration notes
- Known issues

Format for developer/technical audience.`

    case 'stakeholder_update':
      return `${baseContext}
Generate an executive stakeholder update. Include:
- Launch status summary
- Key milestones achieved
- Metrics and progress
- Upcoming activities
- Risks and mitigation
- Resource needs
- Next steps

Executive summary format, data-driven.`

    default:
      return `${baseContext}
Generate appropriate content for ${requestData.content_type}.`
  }
}