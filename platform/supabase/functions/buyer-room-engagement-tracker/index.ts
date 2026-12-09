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
    const { 
      buyerRoomId, 
      engagementType, 
      metadata = {},
      buyerContact,
      assetId,
      accessToken 
    } = await req.json();
    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Validate that the buyer room exists and the access token matches
    if (!buyerRoomId || !accessToken) {
      return new Response(
        JSON.stringify({ error: 'Missing buyerRoomId or accessToken' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: room, error: roomError } = await supabase
      .from('buyer_rooms')
      .select('id, access_token')
      .eq('id', buyerRoomId)
      .single();

    if (roomError || !room || room.access_token !== accessToken) {
      return new Response(
        JSON.stringify({ error: 'Invalid buyer room or access token' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Record the engagement
    const { data: engagement, error: engagementError } = await supabase
      .from('buyer_engagement')
      .insert({
        buyer_room_id: buyerRoomId,
        engagement_type: engagementType,
        buyer_contact: buyerContact,
        asset_id: assetId,
        metadata: {
          ...metadata,
          user_agent: req.headers.get('user-agent'),
          timestamp: new Date().toISOString(),
          ip_address: req.headers.get('x-forwarded-for') || 'unknown'
        }
      })
      .select()
      .single();

    if (engagementError) {
      throw engagementError;
    }

    // Get buyer room details for attribution
    const { data: buyerRoom } = await supabase
      .from('buyer_rooms')
      .select(`
        id,
        deal_id,
        organization_id,
        room_name,
        buyer_company
      `)
      .eq('id', buyerRoomId)
      .single();

    // If this is significant engagement, trigger HubSpot attribution
    const significantEngagements = ['content_download', 'video_watch_complete', 'map_task_complete'];
    
    if (significantEngagements.includes(engagementType) && buyerRoom?.deal_id) {
      // Trigger HubSpot attribution update
      try {
        await supabase.functions.invoke('hubspot-attribution-writeback', {
          body: {
            dealId: buyerRoom.deal_id,
            engagementData: {
              type: engagementType,
              buyerRoom: buyerRoom.room_name,
              timestamp: new Date().toISOString(),
              contact: buyerContact
            }
          }
        });
      } catch (attributionError) {
        console.error('Attribution writeback failed:', attributionError);
        // Don't fail the main engagement tracking if attribution fails
      }
    }

    // Trigger STAR workflows for engagement-based automation
    if (engagementType === 'room_visit' || engagementType === 'content_download') {
      try {
        await supabase.functions.invoke('star-engagement-automation', {
          body: {
            buyerRoomId,
            engagementType,
            organizationId: buyerRoom?.organization_id
          }
        });
      } catch (starError) {
        console.error('STAR automation failed:', starError);
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true,
        engagementId: engagement.id,
        timestamp: new Date().toISOString()
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    );

  } catch (error) {
    console.error('Engagement tracking error:', error);
    return new Response(
      JSON.stringify({ 
        error: 'Failed to track engagement', 
        details: error instanceof Error ? error.message : 'Unknown error' 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    );
  }
});