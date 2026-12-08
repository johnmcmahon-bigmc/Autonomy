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

    const { listId } = await req.json();
    
    const HUBSPOT_ACCESS_TOKEN = Deno.env.get('HUBSPOT_ACCESS_TOKEN');
    
    if (!HUBSPOT_ACCESS_TOKEN) {
      throw new Error('HubSpot access token not configured');
    }

    // Get contacts from HubSpot list
    const contactsResponse = await fetch(
      `https://api.hubapi.com/contacts/v1/lists/${listId}/contacts/all?count=100&property=email&property=firstname&property=lastname&property=jobtitle&property=company`,
      {
        headers: {
          'Authorization': `Bearer ${HUBSPOT_ACCESS_TOKEN}`,
        }
      }
    );

    const contactsData = await contactsResponse.json();
    
    const contacts = contactsData.contacts?.map((contact: any) => {
      const props = contact.properties;
      return {
        id: contact.vid,
        name: `${props.firstname?.value || ''} ${props.lastname?.value || ''}`.trim() || 'Unknown Contact',
        email: props.email?.value || '',
        role: props.jobtitle?.value || 'Contact',
        company: props.company?.value || ''
      };
    }) || [];

    return new Response(
      JSON.stringify({ contacts }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    );

  } catch (error) {
    console.error('HubSpot list contacts error:', error);
    return new Response(
      JSON.stringify({ 
        error: 'Failed to get list contacts', 
        details: error instanceof Error ? error.message : 'Unknown error' 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    );
  }
});