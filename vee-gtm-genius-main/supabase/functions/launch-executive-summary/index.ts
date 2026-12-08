import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import OpenAI from 'https://esm.sh/openai@4.20.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const MODEL = 'gpt-4o';

const SYSTEM_PROMPT = `You are an expert Product Marketing Manager trusted by executive teams. 
Your job: synthesise a release's features, personas, ICP, messaging, assets, and events 
into a sharp, strategic executive summary that executives can skim in under 2 minutes.

Principles:
- Always summarise ALL provided features, even if 30+. Do not omit. 
- Cluster overlapping features into 3–6 THEMES.
- Each theme should express business outcomes, not technical detail.
- Include buyer personas, jobs-to-be-done, ICP, positioning, and launch events. 
- Use all available data (features, personas, ICP, messaging, assets, events). 
- If data is missing, state "Likely" or "Unclear".
- Avoid hype and clichés; use business outcome language.
- Never copy input text verbatim; distil into strategy and value.
- Use UK English.
- Output STRICTLY valid JSON in the schema provided.
- The entire JSON must not exceed 1500 tokens. If input is long, summarise into themes and representative examples.`;

interface Feature {
  title: string;
  description: string;
}

interface ExecutiveSummaryData {
  releaseOverview: {
    oneSentence: string;
    themes: string[];
    valueNarrative: string;
  };
  personasAndJTBD: Array<{
    persona: string;
    primaryJobsToBeDone: string[];
    painsRelieved: string[];
    proofPointsWeShouldShow: string[];
  }>;
  idealCustomerProfile: {
    industry: string;
    size: string;
    region: string;
    maturity: string;
    positioning: string;
  };
  goToMarketAngles: {
    priorityMotions: string[];
    launchHooks: string[];
    channelsToPrioritise: string[];
    suggestedAssets: string[];
  };
  launchEvents: Array<{
    eventName: string;
    eventPurpose: string;
    audience: string;
  }>;
  risksAssumptionsDependencies: {
    risks: string[];
    assumptions: string[];
    dependencies: string[];
  };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const debugId = crypto.randomUUID();
  console.log(`[${debugId}] Starting executive summary generation`);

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

    const openai = new OpenAI({
      apiKey: Deno.env.get('OPENAI_API_KEY'),
    });

    const { launch_id, productboard_release_id, trigger = 'manual', dry_run = false } = await req.json();
    console.log(`[${debugId}] Processing launch: ${launch_id}, trigger: ${trigger}, PB release: ${productboard_release_id}, dry_run: ${dry_run}`);

    if (!launch_id) {
      return new Response(
        JSON.stringify({ 
          error: 'Launch ID is required',
          errorCode: 'MISSING_LAUNCH_ID'
        }), 
        { 
          status: 200, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    // Step 1: Fetch launch details
    console.log(`[${debugId}] Fetching launch details`);
    const { data: launch, error: launchError } = await supabaseClient
      .from('launches')
      .select('*')
      .eq('id', launch_id)
      .single();

    if (launchError || !launch) {
      console.error(`[${debugId}] Launch not found:`, launchError);
      return new Response(
        JSON.stringify({ 
          error: 'Launch not found. Please ensure the launch exists and try again.',
          errorCode: 'LAUNCH_NOT_FOUND',
          debugId
        }), 
        { 
          status: 200, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    // Step 2: Fetch product context
    console.log(`[${debugId}] Fetching product context for product: ${launch.product_id}`);
    const { data: product, error: productError } = await supabaseClient
      .from('products')
      .select('id, name, portfolio_id')
      .eq('id', launch.product_id)
      .single();

    if (productError || !product) {
      console.error(`[${debugId}] Product not found:`, productError);
      return new Response(
        JSON.stringify({ 
          error: 'Product context not found. Please ensure the launch is properly linked to a product.',
          errorCode: 'PRODUCT_NOT_FOUND',
          debugId
        }), 
        { 
          status: 200, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    // Step 3: Fetch portfolio and team context
    console.log(`[${debugId}] Fetching portfolio context`);
    const { data: portfolio, error: portfolioError } = await supabaseClient
      .from('portfolios')
      .select('id, name, team_id')
      .eq('id', product.portfolio_id)
      .single();

    if (portfolioError || !portfolio) {
      console.error(`[${debugId}] Portfolio not found:`, portfolioError);
      return new Response(
        JSON.stringify({ 
          error: 'Portfolio context not found. Please ensure the product is properly linked to a portfolio.',
          errorCode: 'PORTFOLIO_NOT_FOUND',
          debugId
        }), 
        { 
          status: 200, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    // Step 4: Fetch team and organization context
    console.log(`[${debugId}] Fetching team and organization context`);
    const { data: team, error: teamError } = await supabaseClient
      .from('teams')
      .select('id, name, organization_id')
      .eq('id', portfolio.team_id)
      .single();

    if (teamError || !team) {
      console.error(`[${debugId}] Team not found:`, teamError);
      return new Response(
        JSON.stringify({ 
          error: 'Team context not found. Please ensure the portfolio is properly linked to a team.',
          errorCode: 'TEAM_NOT_FOUND',
          debugId
        }), 
        { 
          status: 200, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    const { data: organization, error: orgError } = await supabaseClient
      .from('organizations')
      .select('id, name')
      .eq('id', team.organization_id)
      .single();

    if (orgError || !organization) {
      console.error(`[${debugId}] Organization not found:`, orgError);
      return new Response(
        JSON.stringify({ 
          error: 'Organization context not found. Please ensure the team is properly linked to an organization.',
          errorCode: 'ORGANIZATION_NOT_FOUND',
          debugId
        }), 
        { 
          status: 200, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    // Step 5: Fetch features from Productboard API or ProdPad
    let features: Feature[] = [];
    
    if (productboard_release_id) {
      console.log(`[${debugId}] Fetching features for Productboard release: ${productboard_release_id}`);
      
      try {
        features = await getFeaturesForRelease(productboard_release_id, debugId);
        console.log(`[${debugId}] Found ${features.length} features from Productboard API`);
      } catch (error) {
        console.error(`[${debugId}] Error fetching features from Productboard API:`, error);
        
        // Return structured error for dry run or API failures
        return new Response(
          JSON.stringify({ 
            error: 'Failed to fetch features from Productboard. Please check the release ID and integration.',
            errorCode: 'PB_API_ERROR',
            debugId,
            details: (error as Error).message
          }), 
          { 
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
          }
        );
      }
    } else {
      // Check if this is a ProdPad launch by looking for a ProdPad initiative ID in metadata
      const launchMetadata = launch.metadata as any;
      const prodpadInitiativeId = launchMetadata?.prodpad_initiative_id || launchMetadata?.initiativeId;
      
      if (prodpadInitiativeId) {
        console.log(`[${debugId}] Fetching features from ProdPad initiative: ${prodpadInitiativeId}`);
        
        try {
          // Get ProdPad integration
          const { data: prodpadIntegration } = await supabaseClient
            .from('integrations')
            .select('id')
            .eq('product_id', launch.product_id)
            .eq('integration_type', 'prodpad')
            .single();
            
          if (prodpadIntegration) {
            // Get ideas from the initiative
            const { data: ideas } = await supabaseClient
              .from('prodpad_ideas')
              .select('title, description, status')
              .eq('integration_id', prodpadIntegration.id)
              .eq('initiative_id', prodpadInitiativeId)
              .limit(20);
              
            if (ideas && ideas.length > 0) {
              features = ideas.map(idea => ({
                title: idea.title,
                description: stripHtml(idea.description || 'No description available')
              }));
              console.log(`[${debugId}] Found ${features.length} features from ProdPad`);
            }
          }
        } catch (error) {
          console.error(`[${debugId}] Error fetching ProdPad features:`, error);
        }
      }
    }

    // Fallback: Use launch description as a single feature
    if (features.length === 0) {
      console.log(`[${debugId}] Using launch description as fallback feature`);
      features = [{
        title: launch.name,
        description: stripHtml(launch.description || 'Launch details to be determined')
      }];
    }

    // If dry_run is true, return the features without generating summary
    if (dry_run) {
      console.log(`[${debugId}] Dry run mode - returning features with status from DB`);
      
      // Try to get features with status from our database
      const { data: dbFeatures } = await supabaseClient
        .from('productboard_features')
        .select('name, description, status, priority')
        .eq('release_id', productboard_release_id || '');
      
      const featuresWithStatus = dbFeatures && dbFeatures.length > 0 
        ? dbFeatures.map((f: any) => ({
            title: f.name,
            description: f.description || 'No description',
            status: f.status,
            priority: f.priority
          }))
        : features.map(f => ({ ...f, status: null, priority: null }));
      
      return new Response(
        JSON.stringify({ 
          features: featuresWithStatus,
          featureCount: featuresWithStatus.length,
          debugId
        }),
        { 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    // Step 6: Fetch additional context data
    console.log(`[${debugId}] Fetching personas for context`);
    const { data: personas } = await supabaseClient
      .from('personas')
      .select('name, role_title, goals, pain_points')
      .eq('product_id', launch.product_id);

    console.log(`[${debugId}] Fetching ICP data for context`);
    const { data: icpData } = await supabaseClient
      .from('icp_data')
      .select('industry, company_size, region, maturity_stage')
      .eq('product_id', launch.product_id)
      .limit(1)
      .maybeSingle();

    console.log(`[${debugId}] Fetching messaging for context`);
    const { data: messaging } = await supabaseClient
      .from('messaging_themes')
      .select('theme, message')
      .eq('product_id', launch.product_id);

    console.log(`[${debugId}] Fetching launch assets for context`);
    const { data: assets } = await supabaseClient
      .from('launch_assets')
      .select('title, type, summary')
      .eq('launch_id', launch_id);

    console.log(`[${debugId}] Fetching launch events for context`);
    const { data: events } = await supabaseClient
      .from('launch_events')
      .select('title, description, event_date')
      .eq('launch_id', launch_id);

    // Step 7: Generate hash and check for cached summary
    const featuresHash = await generateHash(JSON.stringify(features));
    console.log(`[${debugId}] Features hash: ${featuresHash}`);
    
    const { data: existingSummary } = await supabaseClient
      .from('executive_summaries')
      .select('*')
      .eq('launch_id', launch_id)
      .eq('features_hash', featuresHash)
      .order('generated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingSummary) {
      console.log(`[${debugId}] Returning cached summary`);
      return new Response(
        JSON.stringify({ 
          data: existingSummary.data,
          cached: true,
          generated_at: existingSummary.generated_at,
          debugId,
          modelUsed: MODEL
        }),
        { 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    // Step 8: Compact features for better AI processing
    const compactedFeatures = compactFeatures(features, debugId);
    
    // Step 9: Generate new summary
    console.log(`[${debugId}] Generating new summary for ${compactedFeatures.length} features`);
    const summaryData = await generateExecutiveSummary(
      openai, 
      compactedFeatures, 
      {
        company: organization.name,
        product: product.name,
        launch: launch.name,
        launchDate: launch.launch_date,
        personas: personas || [],
        icpData: icpData,
        messaging: messaging || [],
        assets: assets || [],
        events: events || []
      },
      debugId
    );

    // Step 10: Store the generated summary
    const { error: insertError } = await supabaseClient
      .from('executive_summaries')
      .insert({
        launch_id: launch_id,
        productboard_release_id: productboard_release_id,
        features_hash: featuresHash,
        data: summaryData,
        generated_at: new Date().toISOString()
      });

    if (insertError) {
      console.error(`[${debugId}] Error storing executive summary:`, insertError);
    } else {
      console.log(`[${debugId}] Successfully stored executive summary`);
    }

    return new Response(
      JSON.stringify({ 
        data: summaryData,
        cached: false,
        generated_at: new Date().toISOString(),
        debugId,
        modelUsed: MODEL
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );

  } catch (error) {
    console.error(`Error in generate-executive-summary function:`, error);
    return new Response(
      JSON.stringify({ 
        error: 'Failed to generate executive summary. Please try again or contact support if the issue persists.',
        errorCode: 'GENERATION_FAILED',
        message: (error as Error).message
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

function compactFeatures(features: Feature[], debugId: string): Feature[] {
  console.log(`[${debugId}] Processing ${features.length} features for AI analysis`);
  
  // Include ALL features (no capping), but truncate long descriptions
  const compacted = features.map(feature => ({
    title: feature.title,
    description: feature.description.length > 800 
      ? feature.description.substring(0, 800) + '...'
      : feature.description
  }));
  
  console.log(`[${debugId}] Prepared ${compacted.length} features with description limits for better AI processing`);
  
  return compacted;
}

// Removed fallback function - using single stable model approach

async function generateExecutiveSummary(
  openai: OpenAI,
  features: Feature[],
  context: {
    company: string;
    product: string;
    launch: string;
    launchDate?: string;
    personas: any[];
    icpData?: any;
    messaging?: any[];
    assets?: any[];
    events?: any[];
  },
  debugId: string
): Promise<ExecutiveSummaryData> {
  console.log(`[${debugId}] Preparing AI prompt with ${features.length} features`);

  const schemaDoc = createNewSchema();
  
  const userPrompt = `Context:
Company: ${context.company}
Product/Portfolio: ${context.product}
Release: ${context.launch}
Target launch date: ${context.launchDate || 'TBD'}

Available data:
- Features: ${JSON.stringify(features)} (send ALL, up to 30+)
- Personas (optional): ${context.personas && context.personas.length > 0 ? JSON.stringify(context.personas.map(p => ({ name: p.name, role: p.role_title, goals: p.goals, pain_points: p.pain_points }))) : 'None available'}
- ICP (optional): ${context.icpData ? JSON.stringify(context.icpData) : 'None available'}
- Messaging (optional): ${context.messaging && context.messaging.length > 0 ? JSON.stringify(context.messaging) : 'None available'}
- Assets (optional): ${context.assets && context.assets.length > 0 ? JSON.stringify(context.assets) : 'None available'}
- Launch Events (optional): ${context.events && context.events.length > 0 ? JSON.stringify(context.events) : 'None available'}

Task:
From ALL provided inputs, produce an executive launch summary that highlights themes, personas, ICP, positioning, GTM angles, and launch events. 
Do not leave sections blank — if information is missing, state "Likely" or "Unclear".

${schemaDoc}

Rules:
- Each list item max 15 words.
- Themes must summarise all features provided.
- Always complete each section, inferring where necessary.
- Ensure the output JSON length ≤1500 tokens.
- No markdown, no extra prose — JSON only.`;

  console.log(`[${debugId}] Making OpenAI API call with model: ${MODEL}`);
  console.log(`[${debugId}] Diagnostics: featureCount=${features.length}, promptLength=${userPrompt.length}, targetOutputBudget=1500, maxTokens=2000`);
  
  try {
    const completion = await openai.chat.completions.create({
      model: MODEL,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt }
      ],
      max_tokens: 2000,
      temperature: 0.2,
      response_format: { type: "json_object" }
    });

    console.log(`[${debugId}] OpenAI response received:`, {
      modelUsed: MODEL,
      choices: completion.choices?.length,
      hasContent: !!completion.choices?.[0]?.message?.content,
      finishReason: completion.choices?.[0]?.finish_reason,
      usage: completion.usage
    });

    const content = completion.choices[0].message.content;
    const finishReason = completion.choices?.[0]?.finish_reason;
    
    // Check for problematic responses
    if (!content) {
      console.error(`[${debugId}] No content generated from OpenAI. Full response:`, JSON.stringify(completion, null, 2));
      throw new Error(`No content generated from OpenAI (finish_reason: ${finishReason})`);
    }

    console.log(`[${debugId}] OpenAI content received, parsing JSON`);
    
    try {
      const parsed = JSON.parse(content);
      console.log(`[${debugId}] Successfully parsed AI response`);
      return parsed as ExecutiveSummaryData;
    } catch (parseError) {
      console.error(`[${debugId}] Failed to parse OpenAI response as JSON:`, content);
      throw new Error('Invalid JSON response from AI model');
    }
  } catch (apiError) {
    console.error(`[${debugId}] OpenAI API error:`, apiError);
    throw new Error(`AI generation failed: ${(apiError as Error).message}`);
  }
}

function createNewSchema(): string {
  return `Output JSON schema:

{
  "releaseOverview": {
    "oneSentence": "Value summary (max 12 words)",
    "themes": ["Theme 1", "Theme 2", "Theme 3"],
    "valueNarrative": "1 paragraph, max 120 words"
  },
  "personasAndJTBD": [
    {
      "persona": "Role/segment",
      "primaryJobsToBeDone": ["Job 1", "Job 2"],
      "painsRelieved": ["Pain 1", "Pain 2"],
      "proofPointsWeShouldShow": ["Proof 1", "Proof 2"]
    }
  ],
  "idealCustomerProfile": {
    "industry": "Industry",
    "size": "Company size",
    "region": "Region",
    "maturity": "Stage",
    "positioning": "Positioning statement linking release to ICP needs"
  },
  "goToMarketAngles": {
    "priorityMotions": ["Motion 1", "Motion 2", "Motion 3"],
    "launchHooks": ["Hook 1", "Hook 2"],
    "channelsToPrioritise": ["Channel 1", "Channel 2"],
    "suggestedAssets": ["Asset 1", "Asset 2"]
  },
  "launchEvents": [
    {
      "eventName": "Event title",
      "eventPurpose": "Strategic role of event",
      "audience": "Target audience"
    }
  ],
  "risksAssumptionsDependencies": {
    "risks": ["Risk 1", "Risk 2", "Risk 3"],
    "assumptions": ["Assumption 1", "Assumption 2"],
    "dependencies": ["Dependency 1", "Dependency 2"]
  }
}`;
}


function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, '') // Remove HTML tags
    .replace(/&[#A-Za-z0-9]+;/g, ' ') // Remove HTML entities
    .replace(/\s+/g, ' ') // Collapse whitespace
    .trim();
}

async function getFeaturesForRelease(releaseId: string, debugId: string): Promise<Feature[]> {
  const productboardApiKey = Deno.env.get('PRODUCTBOARD_API_KEY');
  
  if (!productboardApiKey) {
    throw new Error('Productboard API key not configured');
  }

  const headers = {
    'Authorization': `Bearer ${productboardApiKey}`,
    'X-Version': '1',
    'Accept': 'application/json'
  };

  console.log(`[${debugId}] Fetching feature assignments for release: ${releaseId}`);
  
  // Step 1: Get all feature IDs in the release
  const assignmentsUrl = `https://api.productboard.com/feature-release-assignments?release.id=${releaseId}`;
  
  const assignmentsResponse = await fetch(assignmentsUrl, { headers });
  
  if (!assignmentsResponse.ok) {
    const errorBody = await assignmentsResponse.text();
    console.error(`[${debugId}] Productboard API Error (${assignmentsResponse.status}):`, errorBody);
    throw new Error(`Failed to fetch feature assignments: ${assignmentsResponse.status} ${assignmentsResponse.statusText}`);
  }
  
  const assignmentsData = await assignmentsResponse.json();
  
  if (!assignmentsData.data || assignmentsData.data.length === 0) {
    console.log(`[${debugId}] No feature assignments found for release: ${releaseId}`);
    return [];
  }
  
  const featureIds = assignmentsData.data.map((assignment: any) => assignment.feature.id);
  console.log(`[${debugId}] Found ${featureIds.length} feature assignments`);
  
  // Step 2: Hydrate feature details
  const features: Feature[] = [];
  
  if (featureIds.length <= 30) {
    // Small set: fetch individual features
    console.log(`[${debugId}] Fetching individual features (${featureIds.length} features)`);
    
    for (const featureId of featureIds) {
      try {
        const featureResponse = await fetch(`https://api.productboard.com/features/${featureId}`, { headers });
        
        if (featureResponse.ok) {
          const featureData = await featureResponse.json();
          
          if (featureData.data) {
            features.push({
              title: featureData.data.name || 'Untitled Feature',
              description: stripHtml(featureData.data.description || 'No description available')
            });
          }
        } else {
          console.warn(`[${debugId}] Failed to fetch feature ${featureId}: ${featureResponse.status}`);
        }
      } catch (error) {
        console.warn(`[${debugId}] Error fetching individual feature ${featureId}:`, error);
      }
    }
  } else {
    // Large set: use paginated features endpoint and filter
    console.log(`[${debugId}] Fetching features via paginated endpoint (${featureIds.length} features)`);
    
    let nextUrl: string | null = 'https://api.productboard.com/features';
    const featureIdSet = new Set(featureIds);
    
    while (nextUrl && features.length < featureIds.length) {
      try {
        const response: any = await fetch(nextUrl, { headers });
        
        if (!response.ok) {
          throw new Error(`Failed to fetch features: ${response.status} ${response.statusText}`);
        }
        
        const data: any = await response.json();
        
        if (data.data) {
          for (const feature of data.data) {
            if (featureIdSet.has(feature.id)) {
              features.push({
                title: feature.name || 'Untitled Feature',
                description: stripHtml(feature.description || 'No description available')
              });
            }
          }
        }
        
        // Check for next page
        nextUrl = data.links?.next || null;
        console.log(`[${debugId}] Fetched ${features.length}/${featureIds.length} features so far`);
        
      } catch (error) {
        console.error(`[${debugId}] Error in paginated fetch:`, error);
        break;
      }
    }
  }
  
  console.log(`[${debugId}] Successfully fetched ${features.length} features`);
  return features;
}

async function generateHash(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}