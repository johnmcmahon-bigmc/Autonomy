
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const payload = await req.json()
    console.log('HeyGen webhook received:', payload)

    // Parse HeyGen v2 webhook payload
    const { callback_id, event_type, video_id } = payload;
    const eventData = payload.event_data || {};
    const { status, video_url, thumbnail_url, error } = eventData;

    console.log('Parsed webhook data:', { callback_id, event_type, video_id, status, video_url, thumbnail_url, error });

    // Initialize Supabase client
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    let videoRecord = null;

    // Try to find video record by callback_id (preferred - this is the DB record ID)
    if (callback_id) {
      const { data, error: findError } = await supabaseClient
        .from('launch_enablement_videos')
        .select('*')
        .eq('id', callback_id)
        .single()
      
      if (!findError && data) {
        videoRecord = data;
        console.log('Found video record by callback_id:', callback_id);
      }
    }

    // Fallback: find by video_id (HeyGen's video ID)
    if (!videoRecord && video_id) {
      const { data, error: findError } = await supabaseClient
        .from('launch_enablement_videos')
        .select('*')
        .eq('video_id', video_id)
        .single()
      
      if (!findError && data) {
        videoRecord = data;
        console.log('Found video record by video_id:', video_id);
      }
    }

    // Update video record if found (may not exist for DAG-invoked HeyGen videos)
    if (videoRecord) {
      const updateData: any = {
        status: status === 'completed' ? 'completed' :
                status === 'failed' ? 'failed' : 'processing',
        updated_at: new Date().toISOString()
      }

      if (video_url) updateData.video_url = video_url
      if (thumbnail_url) updateData.thumbnail_url = thumbnail_url
      if (error) updateData.error_message = error
      if (status === 'completed') updateData.completed_at = new Date().toISOString()

      const { error: updateError } = await supabaseClient
        .from('launch_enablement_videos')
        .update(updateData)
        .eq('id', videoRecord.id)

      if (updateError) {
        console.error('Error updating video record:', updateError)
      } else {
        console.log('Video record updated successfully:', videoRecord.id)
      }
    } else {
      console.log('No launch_enablement_videos record found for callback_id:', callback_id, '— checking for DAG resume path')
    }

    // ── DAG resume: if callback_id encodes "{executionId}:{nodeId}", resume the STAR executor ──
    if (callback_id && /^[0-9a-f-]{36}:[a-z0-9_-]+$/i.test(callback_id) && status === 'completed') {
      const [executionId, nodeId] = callback_id.split(':');
      const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
      const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
      try {
        await fetch(`${supabaseUrl}/functions/v1/star-executor-resume`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${supabaseKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            execution_id: executionId,
            node_id: nodeId,
            output: {
              assetType: 'video',
              assetUrl: video_url ?? null,
              thumbnail_url: thumbnail_url ?? null,
              heygen_video_id: video_id ?? null,
            },
          }),
        });
        console.log('star-executor-resume triggered for execution:', executionId, 'node:', nodeId);
      } catch (resumeErr) {
        console.warn('Failed to trigger star-executor-resume:', resumeErr);
      }
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('Webhook processing error:', error)
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }
})
