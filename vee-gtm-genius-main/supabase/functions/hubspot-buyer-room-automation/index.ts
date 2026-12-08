import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface HubSpotWebhookPayload {
  objectId: number;
  objectType: string;
  eventType: string;
  subscriptionId: number;
  portalId: number;
  properties?: Record<string, any>;
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const payload = await req.json() as HubSpotWebhookPayload[];
    
    console.log('Received HubSpot webhook payload:', JSON.stringify(payload, null, 2));

    const results = [];

    for (const event of payload) {
      try {
        const result = await processHubSpotEvent(supabase, event);
        results.push(result);
      } catch (error) {
        console.error('Error processing event:', error);
        results.push({ 
          objectId: event.objectId, 
          success: false, 
        error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        processed: results.length,
        results 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    );

  } catch (error) {
    console.error('Error in HubSpot automation:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Unknown error',
        success: false 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    );
  }
});

async function processHubSpotEvent(supabase: any, event: HubSpotWebhookPayload) {
  const { objectId, objectType, eventType } = event;

  console.log(`Processing ${eventType} for ${objectType} ${objectId}`);

  // Determine trigger type
  let triggerType = '';
  if (objectType === 'deal' && eventType === 'creation') {
    triggerType = 'new_deal';
  } else if (objectType === 'deal' && eventType === 'propertyChange') {
    triggerType = 'deal_stage_change';
  } else if (objectType === 'contact' && eventType === 'creation') {
    triggerType = 'contact_import';
  } else {
    console.log(`Unsupported event: ${eventType} for ${objectType}`);
    return { objectId, success: false, reason: 'Unsupported event type' };
  }

  // Fetch HubSpot object details
  const hubspotData = await fetchHubSpotObject(supabase, objectType, objectId.toString());
  if (!hubspotData) {
    throw new Error(`Failed to fetch ${objectType} data from HubSpot`);
  }

  // Find organization from HubSpot integration
  const { data: integration } = await supabase
    .from('integrations')
    .select('*, products!inner(portfolio_id, portfolios!inner(team_id, teams!inner(organization_id)))')
    .eq('integration_type', 'hubspot')
    .single();

  if (!integration) {
    throw new Error('No HubSpot integration found');
  }

  const organizationId = integration.products.portfolios.teams.organization_id;

  // Create trigger record
  const { data: trigger, error: triggerError } = await supabase
    .from('hubspot_room_triggers')
    .insert({
      organization_id: organizationId,
      trigger_type: triggerType,
      hubspot_object_type: objectType,
      hubspot_object_id: objectId.toString(),
      trigger_data: hubspotData,
      status: 'pending'
    })
    .select()
    .single();

  if (triggerError) {
    throw new Error(`Failed to create trigger: ${triggerError.message}`);
  }

  // Process the trigger immediately for new deals
  if (triggerType === 'new_deal') {
    const roomResult = await createBuyerRoomFromDeal(supabase, trigger.id, hubspotData, organizationId);
    
    // Update trigger with result
    await supabase
      .from('hubspot_room_triggers')
      .update({
        status: roomResult.success ? 'processed' : 'failed',
        created_room_id: roomResult.roomId,
        processed_at: new Date().toISOString(),
        error_message: roomResult.error
      })
      .eq('id', trigger.id);

    return { 
      objectId, 
      success: roomResult.success, 
      roomId: roomResult.roomId,
      triggerId: trigger.id 
    };
  }

  return { objectId, success: true, triggerId: trigger.id, status: 'queued' };
}

async function fetchHubSpotObject(supabase: any, objectType: string, objectId: string) {
  try {
    // First try to get from our synced tables
    let tableName = '';
    switch (objectType) {
      case 'deal':
        tableName = 'hubspot_deals';
        break;
      case 'contact':
        tableName = 'hubspot_contacts';
        break;
      case 'company':
        tableName = 'hubspot_companies';
        break;
      default:
        return null;
    }

    const { data } = await supabase
      .from(tableName)
      .select('*')
      .eq('hubspot_id', objectId)
      .single();

    if (data) {
      return data;
    }

    // If not found in our DB, this would be where we'd call HubSpot API
    // For now, return mock data structure
    return {
      id: objectId,
      type: objectType,
      properties: {},
      created_at: new Date().toISOString()
    };

  } catch (error) {
    console.error('Error fetching HubSpot object:', error);
    return null;
  }
}

async function createBuyerRoomFromDeal(supabase: any, triggerId: string, dealData: any, organizationId: string) {
  try {
    // Get default template
    const { data: template } = await supabase
      .from('buyer_room_templates')
      .select('*')
      .eq('organization_id', organizationId)
      .eq('template_type', 'new_product')
      .eq('is_default', true)
      .single();

    if (!template) {
      throw new Error('No default template found');
    }

    // Extract deal information
    const dealName = dealData.dealname || dealData.name || `Deal ${dealData.id}`;
    const companyName = dealData.company || dealData.company_name || 'Unknown Company';
    const dealStage = dealData.dealstage || dealData.stage || 'qualification';
    const dealAmount = dealData.amount || 0;
    
    // Create buyer contacts from deal
    const buyerContacts = [];
    if (dealData.contact_name && dealData.contact_email) {
      buyerContacts.push({
        name: dealData.contact_name,
        email: dealData.contact_email,
        role: dealData.contact_title || 'Contact'
      });
    }

    // Create buyer room
    const { data: room, error: roomError } = await supabase
      .from('buyer_rooms')
      .insert({
        room_name: dealName,
        buyer_company: companyName,
        buyer_contacts: buyerContacts,
        deal_id: dealData.id?.toString(),
        status: 'active',
        organization_id: organizationId,
        template_data: {
          template_id: template.id,
          template_type: template.template_type,
          deal_stage: dealStage,
          deal_amount: dealAmount
        },
        mutual_action_plan: {
          items: [],
          progress: 0
        },
        access_token: generateSecureToken(),
        expires_at: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString() // 90 days
      })
      .select()
      .single();

    if (roomError) {
      throw new Error(`Failed to create buyer room: ${roomError.message}`);
    }

    // Create MAP items from template
    const mapItems = template.map_template.map((item: any, index: number) => ({
      buyer_room_id: room.id,
      title: item.title,
      description: item.description,
      owner_type: item.owner_type,
      order_index: index,
      completed: false
    }));

    const { error: mapError } = await supabase
      .from('map_items')
      .insert(mapItems);

    if (mapError) {
      console.error('Failed to create MAP items:', mapError);
      // Don't fail the room creation if MAP items fail
    }

    console.log(`Created buyer room ${room.id} for deal ${dealData.id}`);

    return { 
      success: true, 
      roomId: room.id, 
      roomName: dealName 
    };

  } catch (error) {
    console.error('Error creating buyer room from deal:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    };
  }
}

function generateSecureToken(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let token = '';
  for (let i = 0; i < 32; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
}