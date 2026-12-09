// Edge function that triggers a full sync for every active HubSpot integration.
// Called by pg_cron every night at 02:00 UTC via net.http_post, but can also be
// invoked manually for testing.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    // Fetch all active HubSpot integrations (with connection_data so we can
    // see which custom objects each one opted into).
    const { data: integrations, error } = await supabase
      .from('integrations')
      .select('id, connection_data')
      .eq('integration_type', 'hubspot');

    if (error) throw error;
    if (!integrations?.length) {
      return new Response(JSON.stringify({ message: 'No HubSpot integrations found' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const results: { integration_id: string; success: boolean; error?: string }[] = [];

    for (const { id, connection_data } of integrations as Array<{ id: string; connection_data: any }>) {
      try {
        const customObjects = Array.isArray(connection_data?.selected_custom_objects)
          ? connection_data.selected_custom_objects
          : [];
        const syncTypes = [
          'pipelines',
          'contacts',
          'companies',
          'deals',
          'tickets',
          'notes',
          'meetings',
          ...(customObjects.length ? ['custom_objects'] : []),
        ];
        const { error: syncError } = await supabase.functions.invoke('hubspot-sync', {
          body: {
            integration_id: id,
            sync_types: syncTypes,
            sync_source: 'automated_nightly',
          },
        });
        results.push({ integration_id: id, success: !syncError, error: syncError?.message });
      } catch (e: any) {
        results.push({ integration_id: id, success: false, error: e.message });
      }
    }

    return new Response(JSON.stringify({ results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
