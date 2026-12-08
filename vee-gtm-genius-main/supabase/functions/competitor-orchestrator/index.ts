import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface CompetitorOutput {
  name: string;
  website: string;
  blurb: string;
  category_label: 'direct' | 'adjacent' | 'substitutable';
  why_relevant: string;
  threat_score: number;
  relevance_rank: number;
  quadrant_execution: number;
  quadrant_vision: number;
  quadrant_placement: string;
  performance_metrics: {
    market_penetration: number;
    functional_breadth: number;
    customer_satisfaction: number;
    execution_ability: number;
    innovation_pace: number;
    brand_strength: number;
  };
  recent_activity: Array<{
    title: string;
    summary: string;
    source_url: string;
    published_iso: string;
  }>;
  key_integrations: string[];
  pricing_hint: string;
}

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
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const openaiKey = Deno.env.get('OPENAI_API_KEY');
    
    const supabase = createClient(supabaseUrl, supabaseKey);
    
    const { productId, organizationId, forceRescan = false } = await req.json();
    
    console.log('Starting orchestrator:', { productId, organizationId, forceRescan });

    // Check cache first
    if (!forceRescan) {
      const { data: cached } = await supabase
        .from('comp_orchestrator_cache')
        .select('*')
        .eq('organization_id', organizationId)
        .gte('cached_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
        .single();

      if (cached) {
        console.log('Returning cached orchestrator result');
        return new Response(JSON.stringify({
          success: true,
          cached: true,
          data: cached.payload,
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    // 1) Context Intake
    const { data: product } = await supabase
      .from('products')
      .select('*, portfolio:portfolios(*)')
      .eq('id', productId)
      .single();

    const { data: icps } = await supabase
      .from('icps')
      .select('*')
      .eq('product_id', productId);

    const { data: personas } = await supabase
      .from('personas')
      .select('*')
      .eq('product_id', productId);

    const { data: positioning } = await supabase
      .from('positioning_canvas_versions')
      .select('*')
      .eq('product_id', productId)
      .eq('status', 'active')
      .order('updated_at', { ascending: false })
      .limit(1)
      .single();

    const { data: messaging } = await supabase
      .from('knowledge_entities')
      .select('*')
      .eq('product_id', productId)
      .eq('entity_type', 'messaging_house')
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    // Build context summary for AI
    const contextSummary = {
      product: {
        name: product?.name || 'Unknown Product',
        description: product?.description || '',
        category: product?.category || '',
      },
      icps: icps?.map(i => ({
        name: i.name,
        industry: i.industry,
        company_size: i.company_size,
        pain_points: i.pain_points,
        buying_triggers: i.buying_triggers,
      })) || [],
      personas: personas?.map(p => ({
        name: p.name,
        role: p.role_title,
        goals: p.goals,
        pain_points: p.pain_points,
      })) || [],
      positioning: positioning ? {
        category: positioning.category,
        target_audience: positioning.target_audience,
        problem_statement: positioning.problem_statement,
        solution_statement: positioning.solution_statement,
        differentiators: positioning.key_differentiators,
      } : null,
      messaging: messaging?.properties || null,
    };

    const missingContext = [];
    if (!icps || icps.length === 0) missingContext.push('ICP');
    if (!personas || personas.length === 0) missingContext.push('Personas');
    if (!positioning) missingContext.push('Positioning');
    if (!messaging) missingContext.push('Messaging');

    // 2) AI-powered competitor discovery with full orchestrator prompt
    const systemPrompt = `You are a Competitor Intelligence Orchestrator. Your role is to analyze the provided product context and return a COMPLETE competitor intelligence pack.

**Prime directive**: Never guess category from keywords alone. Infer from the context provided. Always return a complete result set - the UI must never render empty.

**Context provided:**
${JSON.stringify(contextSummary, null, 2)}

**Your tasks:**
1. Infer category, subcategories, target segments, and primary JTBD from context
2. Identify 6-10 competitors (direct, adjacent, substitutable) matching the category + ICP + JTBD
3. For EACH competitor provide:
   - Complete performance metrics (0-100 scale for each)
   - Recent activity (at least 2 items)
   - Quadrant positioning (execution 0-100, vision 0-100)
   - Pricing hint
   - Key integrations
4. Generate narrative battlecards with:
   - Where we win / where they win
   - Landmine questions
   - Objection handlers
   - Talk tracks per persona
   - Proof points

**Critical rules:**
- Exclude irrelevant big names (e.g., generic CRMs if this is a GTM platform)
- Populate ALL fields - use best effort if data is uncertain
- Provide at least 6 competitors
- Scale all metrics 0-100
- Include reasoning in analysis_notes

Return valid JSON only.`;

    const userPrompt = `Based on the context above, generate a complete competitor intelligence pack for ${product?.name}. Include category inference, 6-10 competitors with full metrics, quadrant data, and battlecard narratives.`;

    if (!openaiKey) {
      throw new Error('OPENAI_API_KEY not configured');
    }

    const aiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.7,
        response_format: { type: "json_object" }
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error('OpenAI error:', aiResponse.status, errorText);
      throw new Error(`OpenAI API error: ${aiResponse.status}`);
    }

    const aiData = await aiResponse.json();
    const aiResult = JSON.parse(aiData.choices[0].message.content);

    console.log('AI generated competitors:', aiResult.competitors?.length || 0);

    // 3) Store competitors in database
    const competitorsInserted = [];
    const competitors = aiResult.competitors || [];

    for (const comp of competitors) {
      const competitorData = {
        organization_id: organizationId,
        name: comp.name,
        website: comp.website,
        blurb: comp.summary || comp.blurb,
        category: comp.category_label,
        threat_score: comp.threat_score || 50,
        relevance_rank: comp.rank || comp.relevance_rank || 50,
        relevance_rationale: comp.why_relevant,
        quadrant_execution: comp.performance_metrics?.execution_ability || comp.x_execute || 50,
        quadrant_vision: comp.performance_metrics?.innovation_pace || comp.y_vision || 50,
        quadrant_placement: comp.type || determineQuadrant(
          comp.performance_metrics?.execution_ability || 50,
          comp.performance_metrics?.innovation_pace || 50
        ),
        swot: {
          strengths: comp.strengths || [],
          weaknesses: comp.weaknesses || [],
          opportunities: comp.opportunities || [],
          threats: comp.threats || [],
        },
        differentiators: comp.differentiators || [],
        recent_developments: comp.recent_activity || [],
        pricing: { hint: comp.pricing_hint || 'Unknown' },
        functionality_matrix: comp.feature_map || {},
        source: 'orchestrator',
      };

      const { data: inserted, error } = await supabase
        .from('comp_competitors')
        .upsert(competitorData, {
          onConflict: 'organization_id,name',
          ignoreDuplicates: false,
        })
        .select()
        .single();

      if (error) {
        console.error('Error inserting competitor:', error);
      } else {
        competitorsInserted.push(inserted);

        // Insert metrics
        if (comp.performance_metrics) {
          await supabase.from('comp_competitor_metrics').insert({
            organization_id: organizationId,
            competitor_id: inserted.id,
            date: new Date().toISOString().split('T')[0],
            market_penetration: comp.performance_metrics.market_penetration || 50,
            functional_breadth: comp.performance_metrics.functional_breadth || 50,
            csat: comp.performance_metrics.customer_satisfaction || 50,
            ability_to_execute: comp.performance_metrics.execution_ability || 50,
            innovation_pace: comp.performance_metrics.innovation_pace || 50,
            brand: comp.performance_metrics.brand_strength || 50,
          });
        }

        // Insert battlecard if provided
        if (comp.battlecard || aiResult.battlecards?.find((b: any) => b.competitor === comp.name)) {
          const battlecard = comp.battlecard || aiResult.battlecards.find((b: any) => b.competitor === comp.name);
          await supabase.from('comp_battlecards').upsert({
            organization_id: organizationId,
            competitor_id: inserted.id,
            narrative: battlecard.narrative || {},
            feature_map: battlecard.feature_map || [],
            buyer_room_assets: battlecard.buyer_room_assets || [],
          }, {
            onConflict: 'competitor_id',
          });
        }
      }
    }

    // 4) Cache the full result
    const fullPayload = {
      timestamp_iso: new Date().toISOString(),
      category: aiResult.category,
      subcategories: aiResult.subcategories || [],
      target_segments: aiResult.target_segments || [],
      primary_JTBD: aiResult.primary_JTBD,
      competitors: competitors,
      quadrant: aiResult.quadrant || {},
      battlecards: aiResult.battlecards || [],
      updates_feed: aiResult.updates_feed || [],
      analysis_notes: {
        category_reasoning: aiResult.analysis_notes?.category_reasoning || '',
        missing: missingContext,
        exclusions: aiResult.analysis_notes?.exclusions || [],
      },
      cache_policy: {
        ttl_hours: 24,
        last_research_iso: new Date().toISOString(),
      },
    };

    await supabase.from('comp_orchestrator_cache').upsert({
      organization_id: organizationId,
      product_id: productId,
      payload: fullPayload,
      cached_at: new Date().toISOString(),
    }, {
      onConflict: 'organization_id',
    });

    // 5) Log the activity
    await supabase.from('comp_agent_logs').insert({
      organization_id: organizationId,
      agent_type: 'orchestrator',
      action: 'full_discovery',
      metadata: {
        competitors_found: competitors.length,
        competitors_inserted: competitorsInserted.length,
        missing_context: missingContext,
        model_used: 'gpt-4o',
      },
    });

    return new Response(JSON.stringify({
      success: true,
      cached: false,
      competitors_found: competitors.length,
      competitors_inserted: competitorsInserted.length,
      model_used: 'gpt-4o',
      missing_context: missingContext,
      data: fullPayload,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: any) {
    console.error('Orchestrator error:', error);
    return new Response(JSON.stringify({
      success: false,
      error: error.message,
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

function determineQuadrant(execution: number, vision: number): string {
  if (execution >= 50 && vision >= 50) return 'Leader';
  if (execution >= 50 && vision < 50) return 'Challenger';
  if (execution < 50 && vision >= 50) return 'Visionary';
  return 'Niche';
}
