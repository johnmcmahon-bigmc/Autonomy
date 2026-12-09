import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface AttributionMatch {
  deal_id: string;
  tactic_id: string;
  confidence: number;
  reason: string;
  utm_match_data: Record<string, any>;
}

Deno.serve(async (req) => {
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

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { integration_id, deal_ids } = await req.json();

    if (!integration_id) {
      throw new Error('Integration ID is required');
    }

    console.log('Starting deal attribution for integration:', integration_id, 'deals:', deal_ids?.length || 'all');

    // Get all deals to process (either specific deal_ids or all recent deals)
    let dealsQuery = supabase
      .from('hubspot_deals')
      .select('id, hubspot_id, utm_source, utm_medium, utm_campaign, utm_term, utm_content, deal_name, amount, deal_stage, create_date, properties')
      .eq('integration_id', integration_id);

    if (deal_ids && deal_ids.length > 0) {
      dealsQuery = dealsQuery.in('hubspot_id', deal_ids);
    } else {
      // Process deals from last 30 days if no specific deals provided
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      dealsQuery = dealsQuery.gte('create_date', thirtyDaysAgo);
    }

    const { data: deals, error: dealsError } = await dealsQuery;

    if (dealsError) {
      throw new Error(`Failed to fetch deals: ${dealsError.message}`);
    }

    if (!deals || deals.length === 0) {
      console.log('No deals found for attribution');
      return new Response(JSON.stringify({ success: true, attributions: 0 }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Get the product ID from the integration to find relevant launch tactics
    const { data: integration, error: integrationError } = await supabase
      .from('integrations')
      .select('product_id')
      .eq('id', integration_id)
      .single();

    if (integrationError || !integration) {
      throw new Error('Integration not found');
    }

    // Get all launch tactics for this product (active within last 6 months)
    const sixMonthsAgo = new Date(Date.now() - 6 * 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const { data: tactics, error: tacticsError } = await supabase
      .from('launch_tactics')
      .select(`
        id, 
        launch_id, 
        tactic_type, 
        flight_start, 
        flight_end, 
        unified_campaign_spec, 
        platform_ref_json,
        launches!inner(product_id)
      `)
      .eq('launches.product_id', integration.product_id)
      .gte('flight_end', sixMonthsAgo);

    if (tacticsError) {
      throw new Error(`Failed to fetch launch tactics: ${tacticsError.message}`);
    }

    if (!tactics || tactics.length === 0) {
      console.log('No launch tactics found for attribution');
      return new Response(JSON.stringify({ success: true, attributions: 0 }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    console.log(`Processing ${deals.length} deals against ${tactics.length} tactics`);

    const attributions: AttributionMatch[] = [];

    // Process each deal for attribution
    for (const deal of deals) {
      const dealAttributions = await attributeDeal(deal, tactics, supabase);
      attributions.push(...dealAttributions);
    }

    // Save attributions to database
    let savedAttributions = 0;
    for (const attribution of attributions) {
      // Check if attribution already exists
      const { data: existing } = await supabase
        .from('hubspot_deal_attributions')
        .select('id')
        .eq('deal_id', attribution.deal_id)
        .eq('tactic_id', attribution.tactic_id)
        .single();

      if (!existing) {
        const { error: insertError } = await supabase
          .from('hubspot_deal_attributions')
          .insert({
            deal_id: attribution.deal_id,
            tactic_id: attribution.tactic_id,
            attribution_confidence: attribution.confidence,
            attribution_reason: attribution.reason,
            utm_match_data: attribution.utm_match_data
          });

        if (insertError) {
          console.error('Failed to save attribution:', insertError);
        } else {
          savedAttributions++;
        }
      }
    }

    // Create CRM touchpoints for high-confidence attributions
    const highConfidenceAttributions = attributions.filter(a => a.confidence >= 0.8);
    for (const attribution of highConfidenceAttributions) {
      await createCRMTouchpoint(attribution, supabase);
    }

    console.log(`Attribution complete: ${savedAttributions} new attributions saved`);

    return new Response(JSON.stringify({ 
      success: true, 
      processed_deals: deals.length,
      attributions: savedAttributions,
      high_confidence: highConfidenceAttributions.length
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Attribution error:', error);
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});

async function attributeDeal(deal: any, tactics: any[], supabase: any): Promise<AttributionMatch[]> {
  const attributions: AttributionMatch[] = [];

  // Skip deals without UTM data
  if (!deal.utm_campaign && !deal.utm_source && !deal.utm_medium) {
    return attributions;
  }

  console.log(`Attributing deal: ${deal.deal_name} (UTM: ${deal.utm_campaign || 'none'})`);

  for (const tactic of tactics) {
    const confidence = calculateAttributionConfidence(deal, tactic);
    
    if (confidence > 0.3) { // Only create attributions above 30% confidence
      attributions.push({
        deal_id: deal.id,
        tactic_id: tactic.id,
        confidence,
        reason: generateAttributionReason(deal, tactic, confidence),
        utm_match_data: {
          deal_utm: {
            source: deal.utm_source,
            medium: deal.utm_medium,
            campaign: deal.utm_campaign,
            term: deal.utm_term,
            content: deal.utm_content
          },
          tactic_campaign_spec: tactic.unified_campaign_spec,
          platform_ref: tactic.platform_ref_json,
          flight_period: {
            start: tactic.flight_start,
            end: tactic.flight_end
          }
        }
      });
    }
  }

  return attributions.sort((a, b) => b.confidence - a.confidence); // Return highest confidence first
}

function calculateAttributionConfidence(deal: any, tactic: any): number {
  let confidence = 0;
  const campaignSpec = tactic.unified_campaign_spec || {};
  const platformRef = tactic.platform_ref_json || {};

  // Check if deal is within tactic flight dates
  const dealDate = new Date(deal.create_date);
  const flightStart = new Date(tactic.flight_start);
  const flightEnd = new Date(tactic.flight_end);
  
  if (dealDate < flightStart || dealDate > flightEnd) {
    return 0; // No attribution outside flight dates
  }

  // UTM Campaign exact match (highest confidence)
  if (deal.utm_campaign && campaignSpec.campaign_name) {
    if (deal.utm_campaign.toLowerCase() === campaignSpec.campaign_name.toLowerCase()) {
      confidence += 0.7;
    } else if (deal.utm_campaign.toLowerCase().includes(campaignSpec.campaign_name.toLowerCase()) ||
               campaignSpec.campaign_name.toLowerCase().includes(deal.utm_campaign.toLowerCase())) {
      confidence += 0.5;
    }
  }

  // UTM Source matching
  if (deal.utm_source && campaignSpec.utm_source) {
    if (deal.utm_source.toLowerCase() === campaignSpec.utm_source.toLowerCase()) {
      confidence += 0.3;
    }
  }

  // UTM Medium matching
  if (deal.utm_medium && campaignSpec.utm_medium) {
    if (deal.utm_medium.toLowerCase() === campaignSpec.utm_medium.toLowerCase()) {
      confidence += 0.2;
    }
  }

  // Channel type alignment
  const tacticChannel = tactic.tactic_type?.toLowerCase();
  if (tacticChannel && deal.utm_source) {
    if ((tacticChannel.includes('google') && deal.utm_source.includes('google')) ||
        (tacticChannel.includes('facebook') && deal.utm_source.includes('facebook')) ||
        (tacticChannel.includes('linkedin') && deal.utm_source.includes('linkedin')) ||
        (tacticChannel.includes('email') && deal.utm_source.includes('email'))) {
      confidence += 0.3;
    }
  }

  // Time-based proximity boost
  const daysDiff = Math.abs((dealDate.getTime() - flightStart.getTime()) / (1000 * 60 * 60 * 24));
  if (daysDiff <= 7) {
    confidence += 0.1; // Boost for deals created soon after campaign start
  }

  return Math.min(confidence, 1.0); // Cap at 100%
}

function generateAttributionReason(deal: any, tactic: any, confidence: number): string {
  const reasons = [];
  
  if (confidence >= 0.7) {
    reasons.push('Strong UTM campaign match');
  } else if (confidence >= 0.5) {
    reasons.push('Partial UTM match');
  } else if (confidence >= 0.3) {
    reasons.push('Channel and timing alignment');
  }

  const campaignSpec = tactic.unified_campaign_spec || {};
  if (deal.utm_campaign === campaignSpec.campaign_name) {
    reasons.push('exact campaign name');
  }
  if (deal.utm_source === campaignSpec.utm_source) {
    reasons.push('matching source');
  }

  return reasons.join(', ') || 'low confidence match';
}

async function createCRMTouchpoint(attribution: AttributionMatch, supabase: any) {
  try {
    // Get deal details
    const { data: deal } = await supabase
      .from('hubspot_deals')
      .select('hubspot_id, create_date, integration_id')
      .eq('id', attribution.deal_id)
      .single();

    if (!deal) return;

    // Get organization ID from integration
    const { data: integration } = await supabase
      .from('integrations')
      .select('product_id, products!inner(portfolio_id, portfolios!inner(team_id, teams!inner(organization_id)))')
      .eq('id', deal.integration_id)
      .single();

    if (!integration) return;

    const orgId = integration.products.portfolios.teams.organization_id;

    // Create touchpoint
    await supabase
      .from('crm_touchpoints')
      .insert({
        organization_id: orgId,
        deal_id: deal.hubspot_id,
        tactic_id: attribution.tactic_id,
        touch_datetime: deal.create_date,
        utm_json: attribution.utm_match_data.deal_utm,
        source_provider: 'hubspot'
      });

    console.log(`Created CRM touchpoint for deal ${deal.hubspot_id}`);
  } catch (error) {
    console.error('Failed to create CRM touchpoint:', error);
  }
}