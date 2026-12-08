import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ChannelPlanRequest {
  launchId: string;
  budgetCeiling?: number;
  geos?: string[];
  personas?: string[];
}

interface TacticRecommendation {
  tactic_type: string;
  objective: string;
  budget_planned_gbp: number;
  mql_target: number;
  sql_target: number;
  pipeline_target_gbp: number;
  flight_start: string;
  flight_end: string;
  unified_campaign_spec: any;
}

interface ChannelRecommendation {
  channel_type: string;
  budget_planned_gbp: number;
  mql_target: number;
  sql_target: number;
  pipeline_target_gbp: number;
  forecast_pipeline_gbp: number;
  roi_pct_forecast: number;
  tactics: TacticRecommendation[];
}

const SEEDED_TACTICS = {
  ads: [
    { type: 'search_brand', name: 'Brand Search Campaigns', objective: 'traffic' },
    { type: 'search_competitor', name: 'Competitor Search', objective: 'lead_gen' },
    { type: 'linkedin_lead_gen', name: 'LinkedIn Lead Generation', objective: 'lead_gen' },
    { type: 'retargeting', name: 'Website Retargeting', objective: 'opgen' }
  ],
  pr: [
    { type: 'launch_press_release', name: 'Launch Press Release', objective: 'awareness' },
    { type: 'thought_leadership', name: 'Thought Leadership Articles', objective: 'awareness' },
    { type: 'podcast_guesting', name: 'Podcast Appearances', objective: 'awareness' }
  ],
  social: [
    { type: 'announcement_thread', name: 'Launch Announcement Thread', objective: 'awareness' },
    { type: 'proof_posts', name: 'Social Proof Posts', objective: 'traffic' },
    { type: 'founder_content', name: 'Founder-led Content', objective: 'awareness' }
  ],
  email: [
    { type: 'launch_announce', name: 'Launch Announcement Email', objective: 'traffic' },
    { type: 'nurture_sequence', name: 'Email Nurture Sequence', objective: 'lead_gen' },
    { type: 'webinar_invite', name: 'Webinar Invitation', objective: 'lead_gen' }
  ],
  partners: [
    { type: 'co_webinar', name: 'Partner Co-Webinar', objective: 'lead_gen' },
    { type: 'co_marketing', name: 'Joint Marketing Campaign', objective: 'awareness' },
    { type: 'mdf_request', name: 'MDF Co-Investment', objective: 'lead_gen' }
  ],
  events: [
    { type: 'launch_webinar', name: 'Product Launch Webinar', objective: 'lead_gen' },
    { type: 'conference_booth', name: 'Conference Presence', objective: 'awareness' },
    { type: 'user_conference', name: 'User Conference Session', objective: 'retention' }
  ],
  content: [
    { type: 'launch_blog', name: 'Launch Blog Series', objective: 'traffic' },
    { type: 'comparison_page', name: 'Competitive Comparison Page', objective: 'lead_gen' },
    { type: 'battlecard_pdf', name: 'Sales Battlecard PDF', objective: 'opgen' }
  ]
};

const DEFAULT_KPIS = {
  ads: { ctr: 2.5, cpc_gbp: 3.50, cpl_gbp: 85, sql_rate: 0.15 },
  pr: { mentions: 10, traffic_lift: 0.25, cpl_gbp: 120, sql_rate: 0.08 },
  social: { engagement_rate: 0.04, ctr: 1.2, cpl_gbp: 95, sql_rate: 0.10 },
  email: { open_rate: 0.22, ctr: 0.03, cpl_gbp: 45, sql_rate: 0.20 },
  partners: { cpl_gbp: 65, sql_rate: 0.25, close_rate: 0.15 },
  events: { attendance_rate: 0.45, cpl_gbp: 180, sql_rate: 0.30 },
  content: { traffic_lift: 0.35, cpl_gbp: 55, sql_rate: 0.18 }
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
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const openaiApiKey = Deno.env.get('OPENAI_API_KEY');

    if (!openaiApiKey) {
      throw new Error('OPENAI_API_KEY is not configured');
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey);

    const { launchId, budgetCeiling = 50000, geos = ['UK', 'US'], personas = [] }: ChannelPlanRequest = await req.json();

    console.log('Generating channel plan for launch:', { launchId, budgetCeiling, geos, personas });

    // Get launch context
    const { data: launch, error: launchError } = await supabase
      .from('launches')
      .select(`
        *,
        products (
          *,
          portfolios (
            teams (
              organizations (*)
            )
          )
        )
      `)
      .eq('id', launchId)
      .single();

    if (launchError || !launch) {
      throw new Error('Launch not found');
    }

    // Get product context (personas, ICPs, messaging)
    const [
      { data: productPersonas },
      { data: messagingHouse },
      { data: existingChannels }
    ] = await Promise.all([
      supabase.from('personas').select('*').eq('product_id', launch.product_id),
      supabase.from('messaging_house').select('*').eq('product_id', launch.product_id).limit(1),
      supabase.from('launch_channels').select('*').eq('launch_id', launchId)
    ]);

    const contextData = {
      launch: {
        name: launch.name,
        description: launch.description,
        launch_date: launch.launch_date,
        product_name: launch.products?.name
      },
      personas: productPersonas || [],
      messaging: messagingHouse?.[0] || null,
      existing_channels: existingChannels || [],
      budget_ceiling: budgetCeiling,
      target_geos: geos
    };

    // Generate AI recommendations
    const aiPrompt = `You are Vee's GTM Channel Planner. Generate a comprehensive multi-channel go-to-market plan for a B2B SaaS product launch.

CONTEXT:
${JSON.stringify(contextData, null, 2)}

REQUIREMENTS:
- Budget ceiling: £${budgetCeiling.toLocaleString()}
- Target geos: ${geos.join(', ')}
- Launch date: ${launch.launch_date}

CHANNEL SELECTION CRITERIA:
1. Prioritize channels that align with personas and ICPs
2. Balance high-intent (search, email) with awareness (PR, social, events)
3. Consider launch timeline and channel activation speed
4. Optimize for pipeline generation and ROI

TACTICS PER CHANNEL:
- Ads: Search campaigns, LinkedIn ads, retargeting
- PR: Press releases, thought leadership, podcast guesting  
- Social: Launch announcements, proof posts, founder content
- Email: Launch emails, nurture sequences, webinar invites
- Partners: Co-webinars, joint campaigns, MDF requests
- Events: Launch webinars, conference presence
- Content: Launch blogs, comparison pages, battlecards

BUDGET ALLOCATION GUIDELINES:
- Paid channels (ads): 40-50% of budget
- Owned channels (email, content): 20-25%
- Earned channels (PR, social): 15-20%
- Events/partnerships: 15-25%

OUTPUT FORMAT:
Return a JSON array of channel recommendations, each containing:
{
  "channel_type": "ads|pr|social|email|partners|events|content",
  "budget_planned_gbp": number,
  "mql_target": number,
  "sql_target": number,
  "pipeline_target_gbp": number,
  "forecast_pipeline_gbp": number,
  "roi_pct_forecast": number,
  "tactics": [
    {
      "tactic_type": "string",
      "objective": "awareness|traffic|lead_gen|opgen|retention",
      "budget_planned_gbp": number,
      "mql_target": number,
      "sql_target": number,
      "pipeline_target_gbp": number,
      "flight_start": "YYYY-MM-DD",
      "flight_end": "YYYY-MM-DD",
      "unified_campaign_spec": {
        "name": "Campaign name",
        "objective": "lead_gen",
        "audiences": [{"type": "job_titles", "values": ["VP Product"]}],
        "creatives": [{"headline": "Headline", "body": "Body copy"}],
        "tracking": {"utm_campaign": "launch-slug", "utm_source": "channel"}
      }
    }
  ]
}

Focus on realistic, achievable targets based on typical B2B SaaS conversion rates and the provided budget.`;

    const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages: [
          { 
            role: 'system', 
            content: 'You are an expert GTM strategist specializing in B2B SaaS channel planning. Return only valid JSON arrays with no markdown formatting.' 
          },
          { role: 'user', content: aiPrompt }
        ],
        temperature: 0.7,
        max_tokens: 4000
      }),
    });

    if (!openaiResponse.ok) {
      throw new Error(`OpenAI API error: ${openaiResponse.status}`);
    }

    const aiResult = await openaiResponse.json();
    const aiContent = aiResult.choices[0].message.content.trim();
    
    // Parse AI response and validate
    let channelRecommendations: ChannelRecommendation[];
    try {
      // Remove markdown code blocks if present
      const cleanContent = aiContent.replace(/```json\n?|\n?```/g, '');
      channelRecommendations = JSON.parse(cleanContent);
    } catch (parseError) {
      console.error('Failed to parse AI response:', aiContent);
      throw new Error('AI returned invalid JSON format');
    }

    // Validate and enhance recommendations with defaults
    const enhancedRecommendations = channelRecommendations.map((channel) => {
      const defaultKpis = DEFAULT_KPIS[channel.channel_type as keyof typeof DEFAULT_KPIS] || DEFAULT_KPIS.ads;
      
      return {
        ...channel,
        forecast_pipeline_gbp: channel.forecast_pipeline_gbp || channel.pipeline_target_gbp,
        roi_pct_forecast: channel.roi_pct_forecast || 
          ((channel.pipeline_target_gbp - channel.budget_planned_gbp) / channel.budget_planned_gbp * 100),
        tactics: channel.tactics.map((tactic) => ({
          ...tactic,
          kpis_json: defaultKpis,
          unified_campaign_spec: tactic.unified_campaign_spec || {
            name: tactic.tactic_type.replace(/_/g, ' '),
            objective: tactic.objective,
            tracking: {
              utm_campaign: launch.name.toLowerCase().replace(/\s+/g, '-'),
              utm_source: channel.channel_type,
              utm_medium: channel.channel_type === 'ads' ? 'paid' : 'organic'
            }
          }
        }))
      };
    });

    // Store AI generation record
    await supabase
      .from('ai_generations')
      .insert({
        launch_id: launchId,
        artifact_type: 'channel_plan',
        prompt: aiPrompt,
        input_context_json: contextData,
        output_json: enhancedRecommendations,
        status: 'draft'
      });

    console.log(`Generated ${enhancedRecommendations.length} channel recommendations`);

    return new Response(JSON.stringify({ 
      success: true,
      recommendations: enhancedRecommendations,
      total_budget: enhancedRecommendations.reduce((sum, ch) => sum + ch.budget_planned_gbp, 0),
      total_pipeline_forecast: enhancedRecommendations.reduce((sum, ch) => sum + ch.forecast_pipeline_gbp, 0)
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: any) {
    console.error('Error in gtm-channel-planner:', error);
    return new Response(JSON.stringify({ 
      error: error.message || 'Channel planning failed',
      success: false 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});