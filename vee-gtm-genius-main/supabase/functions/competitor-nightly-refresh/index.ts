import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Verify cron secret to prevent unauthorized invocations
  const cronSecret = Deno.env.get('CRON_SECRET');
  const incoming = req.headers.get('x-cron-secret');
  if (!cronSecret || incoming !== cronSecret) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log('Starting nightly competitor refresh...');

    // Get all organizations with competitors
    const { data: orgs } = await supabase
      .from('comp_competitors')
      .select('organization_id')
      .not('organization_id', 'is', null);

    const uniqueOrgs = [...new Set(orgs?.map(o => o.organization_id) || [])];
    console.log(`Found ${uniqueOrgs.length} organizations to refresh`);

    const results = [];

    for (const orgId of uniqueOrgs) {
      try {
        // Get the first product for this org (simplified)
        const { data: teams } = await supabase
          .from('teams')
          .select('id')
          .eq('organization_id', orgId)
          .limit(1);

        if (!teams || teams.length === 0) continue;

        const { data: portfolios } = await supabase
          .from('portfolios')
          .select('id')
          .eq('team_id', teams[0].id)
          .limit(1);

        if (!portfolios || portfolios.length === 0) continue;

        const { data: products } = await supabase
          .from('products')
          .select('id')
          .eq('portfolio_id', portfolios[0].id)
          .limit(1);

        if (!products || products.length === 0) continue;

        const productId = products[0].id;

        // Invoke orchestrator for this org/product
        const { data, error } = await supabase.functions.invoke('competitor-orchestrator', {
          body: {
            organizationId: orgId,
            productId: productId,
            forceRescan: true,
          }
        });

        if (error) {
          console.error(`Error refreshing org ${orgId}:`, error);
          results.push({ orgId, success: false, error: error.message });
        } else {
          console.log(`Successfully refreshed org ${orgId}`);
          results.push({ orgId, success: true, competitors: data?.competitors_inserted || 0 });
        }
      } catch (err: any) {
        console.error(`Error processing org ${orgId}:`, err);
        results.push({ orgId, success: false, error: err.message });
      }
    }

    return new Response(JSON.stringify({
      success: true,
      refreshed: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length,
      results,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: any) {
    console.error('Nightly refresh error:', error);
    return new Response(JSON.stringify({
      success: false,
      error: error.message,
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
