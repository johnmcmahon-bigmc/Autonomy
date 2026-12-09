import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  console.log('HubSpot Knowledge Sync function called');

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
    );

    const { integration_id } = await req.json();

    if (!integration_id) {
      throw new Error('integration_id is required');
    }

    console.log(`Starting knowledge sync for HubSpot integration: ${integration_id}`);

    // Get integration details to find the product_id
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

    // Sync HubSpot Companies to Knowledge Entities
    const { data: companies } = await supabase
      .from('hubspot_companies')
      .select('*')
      .eq('integration_id', integration_id);

    if (companies) {
      for (const company of companies) {
        const entityId = `hubspot-company-${company.hubspot_id}`;
        
        const { error: entityError } = await supabase
          .from('knowledge_entities')
          .upsert({
            entity_id: entityId,
            entity_type: 'COMPANY',
            name: company.name || 'Unknown Company',
            description: `Company in ${company.industry || 'Unknown Industry'}`,
            product_id: productId,
            source_type: 'hubspot',
            source_id: company.hubspot_id,
            properties: {
              industry: company.industry,
              city: company.city,
              state: company.state,
              country: company.country,
              website: company.website,
              domain: company.domain,
              phone: company.phone,
              annual_revenue: company.annual_revenue,
              number_of_employees: company.number_of_employees,
              company_owner: company.company_owner,
              create_date: company.create_date,
              last_modified_date: company.last_modified_date
            }
          }, {
            onConflict: 'entity_id'
          });

        if (!entityError) {
          entitiesCreated++;
        }
      }
    }

    // Sync HubSpot Deals to Knowledge Entities
    const { data: deals } = await supabase
      .from('hubspot_deals')
      .select('*')
      .eq('integration_id', integration_id);

    if (deals) {
      for (const deal of deals) {
        const entityId = `hubspot-deal-${deal.hubspot_id}`;
        
        const { error: entityError } = await supabase
          .from('knowledge_entities')
          .upsert({
            entity_id: entityId,
            entity_type: 'DEAL',
            name: deal.deal_name || 'Unknown Deal',
            description: `Deal worth ${deal.amount || 'Unknown'} in ${deal.deal_stage || 'Unknown Stage'}`,
            product_id: productId,
            source_type: 'hubspot',
            source_id: deal.hubspot_id,
            properties: {
              amount: deal.amount,
              deal_stage: deal.deal_stage,
              deal_type: deal.deal_type,
              pipeline: deal.pipeline,
              close_date: deal.close_date,
              company_name: deal.company_name,
              deal_owner: deal.deal_owner,
              lead_source: deal.lead_source,
              create_date: deal.create_date,
              last_modified_date: deal.last_modified_date
            }
          }, {
            onConflict: 'entity_id'
          });

        if (!entityError) {
          entitiesCreated++;
        }

        // Create relationships between deals and companies
        if (deal.company_name && companies) {
          const relatedCompany = companies.find(c => c.name === deal.company_name);
          if (relatedCompany) {
            const { data: dealEntity } = await supabase
              .from('knowledge_entities')
              .select('id')
              .eq('entity_id', entityId)
              .single();

            const { data: companyEntity } = await supabase
              .from('knowledge_entities')
              .select('id')
              .eq('entity_id', `hubspot-company-${relatedCompany.hubspot_id}`)
              .single();

            if (dealEntity && companyEntity) {
              const { error: relationshipError } = await supabase
                .from('knowledge_relationships')
                .upsert({
                  source_entity_id: dealEntity.id,
                  target_entity_id: companyEntity.id,
                  relationship_type: 'BELONGS_TO',
                  source_type: 'hubspot'
                }, {
                  onConflict: 'source_entity_id,target_entity_id,relationship_type'
                });

              if (!relationshipError) {
                relationshipsCreated++;
              }
            }
          }
        }
      }
    }

    console.log(`HubSpot knowledge sync completed. Entities: ${entitiesCreated}, Relationships: ${relationshipsCreated}`);

    return new Response(JSON.stringify({
      success: true,
      entities_created: entitiesCreated,
      relationships_created: relationshipsCreated
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('HubSpot knowledge sync error:', error);
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});