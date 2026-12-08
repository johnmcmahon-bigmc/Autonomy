import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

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

    const { query, type } = await req.json();
    
    // Get HubSpot access token from app_secrets
    const HUBSPOT_ACCESS_TOKEN = Deno.env.get('HUBSPOT_ACCESS_TOKEN');
    
    if (!HUBSPOT_ACCESS_TOKEN) {
      throw new Error('HubSpot access token not configured');
    }

    let searchResults = [];

    if (type === 'deals') {
      // Search HubSpot deals
      const dealResponse = await fetch(
        `https://api.hubapi.com/crm/v3/objects/deals/search`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${HUBSPOT_ACCESS_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            filterGroups: [
              {
                filters: [
                  {
                    propertyName: 'dealname',
                    operator: 'CONTAINS_TOKEN',
                    value: query
                  }
                ]
              }
            ],
            properties: ['dealname', 'amount', 'dealstage', 'hubspot_owner_id', 'closedate'],
            limit: 20
          })
        }
      );

      const dealData = await dealResponse.json();
      searchResults = dealData.results?.map((deal: any) => ({
        id: deal.id,
        name: deal.properties.dealname || 'Untitled Deal',
        amount: deal.properties.amount,
        stage: deal.properties.dealstage,
        closeDate: deal.properties.closedate,
        type: 'deal'
      })) || [];

    } else if (type === 'lists') {
      // Search HubSpot lists
      const listResponse = await fetch(
        `https://api.hubapi.com/contacts/v1/lists?count=50`,
        {
          headers: {
            'Authorization': `Bearer ${HUBSPOT_ACCESS_TOKEN}`,
          }
        }
      );

      const listData = await listResponse.json();
      searchResults = listData.lists?.filter((list: any) => 
        list.name.toLowerCase().includes(query.toLowerCase())
      ).map((list: any) => ({
        id: list.listId,
        name: list.name,
        size: list.metaData?.size || 0,
        type: 'list'
      })) || [];

    } else if (type === 'companies') {
      // Search HubSpot companies
      const companyResponse = await fetch(
        `https://api.hubapi.com/crm/v3/objects/companies/search`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${HUBSPOT_ACCESS_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            filterGroups: [
              {
                filters: [
                  {
                    propertyName: 'name',
                    operator: 'CONTAINS_TOKEN',
                    value: query
                  }
                ]
              }
            ],
            properties: ['name', 'domain', 'industry', 'numberofemployees'],
            limit: 20
          })
        }
      );

      const companyData = await companyResponse.json();
      searchResults = companyData.results?.map((company: any) => ({
        id: company.id,
        name: company.properties.name || 'Untitled Company',
        domain: company.properties.domain,
        industry: company.properties.industry,
        employees: company.properties.numberofemployees,
        type: 'company'
      })) || [];
    }

    return new Response(
      JSON.stringify({ results: searchResults }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    );

  } catch (error) {
    console.error('HubSpot search error:', error);
    return new Response(
      JSON.stringify({ 
        error: 'Failed to search HubSpot', 
        details: error instanceof Error ? error.message : 'Unknown error' 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    );
  }
});