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
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { action, organizationId, productId, competitorId } = await req.json();

    switch (action) {
      case 'get-all': {
        const { data: competitors } = await supabase
          .from('comp_competitors')
          .select('*')
          .eq('organization_id', organizationId)
          .order('relevance_rank', { ascending: true });

        const { data: metrics } = await supabase
          .from('comp_competitor_metrics')
          .select('*')
          .eq('organization_id', organizationId)
          .order('date', { ascending: false });

        const { data: changes } = await supabase
          .from('comp_competitor_changes')
          .select('*')
          .eq('organization_id', organizationId)
          .eq('status', 'pending')
          .order('detected_at', { ascending: false })
          .limit(20);

        return new Response(JSON.stringify({
          success: true,
          competitors: competitors || [],
          metrics: metrics || [],
          changes: changes || [],
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'get-battlecard': {
        const { data: battlecard } = await supabase
          .from('comp_battlecards')
          .select('*')
          .eq('competitor_id', competitorId)
          .single();

        return new Response(JSON.stringify({
          success: true,
          battlecard: battlecard || null,
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'run-discovery': {
        const { data, error } = await supabase.functions.invoke('competitor-orchestrator', {
          body: { organizationId, productId, forceRescan: true }
        });

        if (error) throw error;

        return new Response(JSON.stringify({
          success: true,
          data,
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'refresh-intel': {
        const { data, error } = await supabase.functions.invoke('competitor-monitoring', {
          body: { organizationId, productId }
        });

        if (error) throw error;

        return new Response(JSON.stringify({
          success: true,
          data,
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      default:
        throw new Error(`Unknown action: ${action}`);
    }

  } catch (error: any) {
    console.error('Competitor API error:', error);
    return new Response(JSON.stringify({
      success: false,
      error: error.message,
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
