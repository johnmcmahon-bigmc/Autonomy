import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';

// Pipedrive → knowledge graph sync. Mirrors hubspot-knowledge-sync but reads
// from pipedrive_organizations and pipedrive_deals and tags rows with
// source_type='pipedrive' so downstream filters can distinguish providers.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  console.log('Pipedrive Knowledge Sync function called');

  try {
    // Fire-and-forget invocations from pipedrive-sync use the service role
    // key via functions.invoke, so we accept any Bearer header and only fall
    // through if none is present (mirrors hubspot-knowledge-sync guard).
    const _authHeader = req.headers.get('Authorization');
    if (!_authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { integration_id } = await req.json();
    if (!integration_id) {
      throw new Error('integration_id is required');
    }

    console.log(`Starting knowledge sync for Pipedrive integration: ${integration_id}`);

    const { data: integration, error: integrationError } = await supabase
      .from('integrations')
      .select('product_id')
      .eq('id', integration_id)
      .single();
    if (integrationError || !integration) {
      throw new Error(`Integration not found: ${integrationError?.message}`);
    }

    const productId = integration.product_id;
    let entitiesCreated = 0;
    let relationshipsCreated = 0;

    // Organizations → COMPANY entities
    const { data: organizations } = await supabase
      .from('pipedrive_organizations')
      .select('*')
      .eq('integration_id', integration_id);

    if (organizations) {
      for (const org of organizations) {
        const entityId = `pipedrive-organization-${org.pipedrive_org_id}`;
        const { error: entityError } = await supabase
          .from('knowledge_entities')
          .upsert({
            entity_id: entityId,
            entity_type: 'COMPANY',
            name: org.name || 'Unknown Organization',
            description: org.address ? `Organization based at ${org.address}` : 'Pipedrive organization',
            product_id: productId,
            source_type: 'pipedrive',
            source_id: org.pipedrive_org_id,
            properties: {
              address: org.address,
              owner_id: org.owner_id,
              owner_name: org.owner_name,
              add_time: org.add_time,
              update_time: org.update_time,
            },
          }, { onConflict: 'entity_id' });

        if (!entityError) entitiesCreated++;
      }
    }

    // Deals → DEAL entities
    const { data: deals } = await supabase
      .from('pipedrive_deals')
      .select('*')
      .eq('integration_id', integration_id);

    if (deals) {
      for (const deal of deals) {
        const entityId = `pipedrive-deal-${deal.pipedrive_deal_id}`;
        const { error: entityError } = await supabase
          .from('knowledge_entities')
          .upsert({
            entity_id: entityId,
            entity_type: 'DEAL',
            name: deal.title || 'Unknown Deal',
            description: `Deal worth ${deal.value != null ? deal.value : 'Unknown'} ${deal.currency ?? ''} in ${deal.stage_label || 'Unknown Stage'}`.trim(),
            product_id: productId,
            source_type: 'pipedrive',
            source_id: deal.pipedrive_deal_id,
            properties: {
              value: deal.value,
              currency: deal.currency,
              status: deal.status,
              pipeline_id: deal.pipeline_id,
              pipeline_label: deal.pipeline_label,
              stage_id: deal.stage_id,
              stage_label: deal.stage_label,
              person_id: deal.person_id,
              org_id: deal.org_id,
              owner_id: deal.owner_id,
              owner_name: deal.owner_name,
              add_time: deal.add_time,
              update_time: deal.update_time,
              close_time: deal.close_time,
              won_time: deal.won_time,
              lost_time: deal.lost_time,
              lost_reason: deal.lost_reason,
            },
          }, { onConflict: 'entity_id' });

        if (!entityError) entitiesCreated++;

        // Relationship: deal BELONGS_TO organization
        if (deal.org_id && organizations) {
          const relatedOrg = organizations.find((o: any) => String(o.pipedrive_org_id) === String(deal.org_id));
          if (relatedOrg) {
            const { data: dealEntity } = await supabase
              .from('knowledge_entities')
              .select('id')
              .eq('entity_id', entityId)
              .single();
            const { data: orgEntity } = await supabase
              .from('knowledge_entities')
              .select('id')
              .eq('entity_id', `pipedrive-organization-${relatedOrg.pipedrive_org_id}`)
              .single();

            if (dealEntity && orgEntity) {
              const { error: relationshipError } = await supabase
                .from('knowledge_relationships')
                .upsert({
                  source_entity_id: dealEntity.id,
                  target_entity_id: orgEntity.id,
                  relationship_type: 'BELONGS_TO',
                  source_type: 'pipedrive',
                }, { onConflict: 'source_entity_id,target_entity_id,relationship_type' });
              if (!relationshipError) relationshipsCreated++;
            }
          }
        }
      }
    }

    console.log(`Pipedrive knowledge sync completed. Entities: ${entitiesCreated}, Relationships: ${relationshipsCreated}`);

    return new Response(JSON.stringify({
      success: true,
      entities_created: entitiesCreated,
      relationships_created: relationshipsCreated,
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (error) {
    console.error('Pipedrive knowledge sync error:', error);
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
