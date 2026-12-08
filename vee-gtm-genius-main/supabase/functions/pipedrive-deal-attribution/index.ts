import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Pipedrive deal attribution — mirrors hubspot-deal-attribution. Walks recent
// Pipedrive deals, matches them against launch_tactics in the same product,
// writes rows to pipedrive_deal_attributions, and creates crm_touchpoints
// for high-confidence matches tagged with source_provider='pipedrive'.
//
// Pipedrive does not natively store UTM data on deal records, so matching
// falls back to Pipedrive custom fields whose field labels contain "UTM".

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

interface DealUtm {
  source?: string;
  medium?: string;
  campaign?: string;
  term?: string;
  content?: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const _authHeader = req.headers.get('Authorization');
    if (!_authHeader?.startsWith('Bearer ')) {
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

    console.log('Starting Pipedrive deal attribution for integration:', integration_id, 'deals:', deal_ids?.length || 'all');

    // Get deals to process
    let dealsQuery = supabase
      .from('pipedrive_deals')
      .select('id, pipedrive_deal_id, title, value, currency, status, add_time, custom_fields, raw')
      .eq('integration_id', integration_id);

    if (deal_ids && deal_ids.length > 0) {
      dealsQuery = dealsQuery.in('pipedrive_deal_id', deal_ids.map((d: any) => String(d)));
    } else {
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      dealsQuery = dealsQuery.gte('add_time', thirtyDaysAgo);
    }

    const { data: deals, error: dealsError } = await dealsQuery;
    if (dealsError) throw new Error(`Failed to fetch deals: ${dealsError.message}`);
    if (!deals || deals.length === 0) {
      return new Response(JSON.stringify({ success: true, attributions: 0 }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Resolve integration → product
    const { data: integration, error: integrationError } = await supabase
      .from('integrations')
      .select('product_id')
      .eq('id', integration_id)
      .single();
    if (integrationError || !integration) throw new Error('Integration not found');

    // Fetch UTM-style custom field labels so we know which hash keys to read
    const { data: utmFields } = await supabase
      .from('pipedrive_field_mappings')
      .select('field_key, field_label')
      .eq('integration_id', integration_id)
      .eq('object_type', 'deal')
      .ilike('field_label', '%utm%');
    const utmFieldMap: Record<string, string> = {};
    for (const f of (utmFields ?? []) as any[]) {
      // e.g. "UTM Source" -> "source"
      const bucket = f.field_label?.toLowerCase().replace(/utm[_\- ]*/i, '').trim();
      if (bucket) utmFieldMap[bucket] = f.field_key;
    }

    // Fetch launch tactics active within the last 6 months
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
    if (tacticsError) throw new Error(`Failed to fetch launch tactics: ${tacticsError.message}`);
    if (!tactics || tactics.length === 0) {
      return new Response(JSON.stringify({ success: true, attributions: 0 }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    console.log(`Processing ${deals.length} Pipedrive deals against ${tactics.length} tactics`);

    const attributions: AttributionMatch[] = [];

    for (const deal of deals) {
      const utm = extractDealUtm(deal, utmFieldMap);
      const dealAttributions = attributeDeal({ ...deal, utm }, tactics);
      attributions.push(...dealAttributions);
    }

    let savedAttributions = 0;
    for (const attribution of attributions) {
      const { data: existing } = await supabase
        .from('pipedrive_deal_attributions')
        .select('id')
        .eq('deal_id', attribution.deal_id)
        .eq('tactic_id', attribution.tactic_id)
        .maybeSingle();

      if (!existing) {
        const { error: insertError } = await supabase
          .from('pipedrive_deal_attributions')
          .insert({
            deal_id: attribution.deal_id,
            tactic_id: attribution.tactic_id,
            attribution_confidence: attribution.confidence,
            attribution_reason: attribution.reason,
            utm_match_data: attribution.utm_match_data,
          });
        if (insertError) {
          console.error('Failed to save Pipedrive attribution:', insertError);
        } else {
          savedAttributions++;
        }
      }
    }

    // High-confidence touchpoints
    const highConfidenceAttributions = attributions.filter(a => a.confidence >= 0.8);
    for (const attribution of highConfidenceAttributions) {
      await createCRMTouchpoint(attribution, supabase);
    }

    console.log(`Pipedrive attribution complete: ${savedAttributions} new attributions saved`);

    return new Response(JSON.stringify({
      success: true,
      processed_deals: deals.length,
      attributions: savedAttributions,
      high_confidence: highConfidenceAttributions.length,
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (error) {
    console.error('Pipedrive attribution error:', error);
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});

function extractDealUtm(deal: any, utmFieldMap: Record<string, string>): DealUtm {
  const out: DealUtm = {};
  const custom = deal.custom_fields || {};
  for (const bucket of ['source', 'medium', 'campaign', 'term', 'content']) {
    const key = utmFieldMap[bucket];
    if (key && custom[key]) {
      (out as any)[bucket] = String(custom[key]);
    }
  }
  return out;
}

function attributeDeal(deal: any, tactics: any[]): AttributionMatch[] {
  const attributions: AttributionMatch[] = [];
  const utm = deal.utm as DealUtm;
  if (!utm?.campaign && !utm?.source && !utm?.medium) {
    return attributions;
  }

  for (const tactic of tactics) {
    const confidence = calculateAttributionConfidence(deal, utm, tactic);
    if (confidence > 0.3) {
      attributions.push({
        deal_id: deal.id,
        tactic_id: tactic.id,
        confidence,
        reason: generateAttributionReason(utm, tactic, confidence),
        utm_match_data: {
          deal_utm: utm,
          tactic_campaign_spec: tactic.unified_campaign_spec,
          platform_ref: tactic.platform_ref_json,
          flight_period: {
            start: tactic.flight_start,
            end: tactic.flight_end,
          },
        },
      });
    }
  }

  return attributions.sort((a, b) => b.confidence - a.confidence);
}

function calculateAttributionConfidence(deal: any, utm: DealUtm, tactic: any): number {
  let confidence = 0;
  const campaignSpec = tactic.unified_campaign_spec || {};

  const dealDate = deal.add_time ? new Date(deal.add_time) : null;
  const flightStart = new Date(tactic.flight_start);
  const flightEnd = new Date(tactic.flight_end);
  if (!dealDate || isNaN(dealDate.getTime())) return 0;
  if (dealDate < flightStart || dealDate > flightEnd) return 0;

  if (utm.campaign && campaignSpec.campaign_name) {
    if (utm.campaign.toLowerCase() === campaignSpec.campaign_name.toLowerCase()) {
      confidence += 0.7;
    } else if (utm.campaign.toLowerCase().includes(campaignSpec.campaign_name.toLowerCase()) ||
      campaignSpec.campaign_name.toLowerCase().includes(utm.campaign.toLowerCase())) {
      confidence += 0.5;
    }
  }
  if (utm.source && campaignSpec.utm_source) {
    if (utm.source.toLowerCase() === campaignSpec.utm_source.toLowerCase()) confidence += 0.3;
  }
  if (utm.medium && campaignSpec.utm_medium) {
    if (utm.medium.toLowerCase() === campaignSpec.utm_medium.toLowerCase()) confidence += 0.2;
  }

  const tacticChannel = tactic.tactic_type?.toLowerCase();
  if (tacticChannel && utm.source) {
    if ((tacticChannel.includes('google') && utm.source.includes('google')) ||
        (tacticChannel.includes('facebook') && utm.source.includes('facebook')) ||
        (tacticChannel.includes('linkedin') && utm.source.includes('linkedin')) ||
        (tacticChannel.includes('email') && utm.source.includes('email'))) {
      confidence += 0.3;
    }
  }

  const daysDiff = Math.abs((dealDate.getTime() - flightStart.getTime()) / (1000 * 60 * 60 * 24));
  if (daysDiff <= 7) confidence += 0.1;

  return Math.min(confidence, 1.0);
}

function generateAttributionReason(utm: DealUtm, tactic: any, confidence: number): string {
  const reasons: string[] = [];
  if (confidence >= 0.7) reasons.push('Strong UTM campaign match');
  else if (confidence >= 0.5) reasons.push('Partial UTM match');
  else if (confidence >= 0.3) reasons.push('Channel and timing alignment');

  const campaignSpec = tactic.unified_campaign_spec || {};
  if (utm.campaign === campaignSpec.campaign_name) reasons.push('exact campaign name');
  if (utm.source === campaignSpec.utm_source) reasons.push('matching source');

  return reasons.join(', ') || 'low confidence match';
}

async function createCRMTouchpoint(attribution: AttributionMatch, supabase: any) {
  try {
    const { data: deal } = await supabase
      .from('pipedrive_deals')
      .select('pipedrive_deal_id, add_time, integration_id')
      .eq('id', attribution.deal_id)
      .single();
    if (!deal) return;

    const { data: integration } = await supabase
      .from('integrations')
      .select('product_id, products!inner(portfolio_id, portfolios!inner(team_id, teams!inner(organization_id)))')
      .eq('id', deal.integration_id)
      .single();
    if (!integration) return;

    const orgId = (integration as any).products.portfolios.teams.organization_id;

    await supabase
      .from('crm_touchpoints')
      .insert({
        organization_id: orgId,
        deal_id: deal.pipedrive_deal_id,
        tactic_id: attribution.tactic_id,
        touch_datetime: deal.add_time,
        utm_json: attribution.utm_match_data.deal_utm,
        source_provider: 'pipedrive',
      });
  } catch (error) {
    console.error('Failed to create Pipedrive CRM touchpoint:', error);
  }
}
