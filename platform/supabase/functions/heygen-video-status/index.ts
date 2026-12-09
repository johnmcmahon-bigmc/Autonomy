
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
    const { videoId, heygenVideoId } = await req.json()
    
    if (!videoId && !heygenVideoId) {
      throw new Error('Either videoId (DB record ID) or heygenVideoId (HeyGen video ID) is required')
    }

    // Initialize Supabase client
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Get video record from database - try by DB ID first, then by HeyGen video ID
    let videoRecord = null;
    
    if (videoId) {
      const { data, error } = await supabaseClient
        .from('launch_enablement_videos')
        .select('*')
        .eq('id', videoId)
        .single()
      
      if (!error && data) {
        videoRecord = data;
      }
    }
    
    if (!videoRecord && heygenVideoId) {
      const { data, error } = await supabaseClient
        .from('launch_enablement_videos')
        .select('*')
        .eq('video_id', heygenVideoId)
        .single()
      
      if (!error && data) {
        videoRecord = data;
      }
    }

    if (!videoRecord) {
      throw new Error('Video record not found')
    }

    // If already completed, return cached data
    if (videoRecord.status === 'completed' && videoRecord.video_url) {
      return new Response(JSON.stringify({
        status: 'completed',
        videoUrl: videoRecord.video_url,
        thumbnailUrl: videoRecord.thumbnail_url
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Check status with HeyGen v1 API
    const heygenApiKey = Deno.env.get('HEYGEN_API_KEY')
    if (!heygenApiKey) {
      throw new Error('HeyGen API key not configured')
    }

    const heygenResponse = await fetch(
      `https://api.heygen.com/v1/video_status.get?video_id=${videoRecord.video_id}`,
      {
        method: 'GET',
        headers: {
          'X-Api-Key': heygenApiKey
        }
      }
    )

    if (!heygenResponse.ok) {
      const errText = await heygenResponse.text().catch(() => '')
      throw new Error(`HeyGen API error: ${heygenResponse.status} ${errText}`)
    }

    const heygenData = await heygenResponse.json()
    const status = heygenData.data?.status || 'processing'
    const videoUrl = heygenData.data?.video_url
    const thumbnailUrl = heygenData.data?.cover_image_url || heygenData.data?.thumbnail_url
    const error = heygenData.data?.error

    // Update database record
    const updateData: any = { 
      status: status === 'completed' ? 'completed' : 
              status === 'failed' ? 'failed' : 'processing',
      updated_at: new Date().toISOString()
    }

    if (videoUrl) updateData.video_url = videoUrl
    if (thumbnailUrl) updateData.thumbnail_url = thumbnailUrl
    if (error) updateData.error_message = error
    if (status === 'completed') updateData.completed_at = new Date().toISOString()

    await supabaseClient
      .from('launch_enablement_videos')
      .update(updateData)
      .eq('id', videoRecord.id)

    // Create launch asset when video is completed
    if (status === 'completed' && videoUrl) {
      // Get launch details for proper asset naming
      const { data: launchData } = await supabaseClient
        .from('launches')
        .select('name')
        .eq('id', videoRecord.launch_id)
        .single()
      
      const launchName = launchData?.name || 'Launch'
      
      const assetData = {
        launch_id: videoRecord.launch_id,
        name: `${launchName} - Sales Enablement Video`,
        asset_type: 'video',
        file_url: videoUrl,
        description: `Sales enablement video generated for ${launchName} launch`,
        approval_status: 'approved',
        owner_id: videoRecord.created_by_user_id,
        target_personas: [],
        target_icps: [],
        associated_channels: []
      }

      await supabaseClient
        .from('launch_assets')
        .upsert(assetData, {
          onConflict: 'launch_id,name',
          ignoreDuplicates: false
        })
    }

    return new Response(JSON.stringify({
      status: updateData.status,
      videoUrl: videoUrl,
      thumbnailUrl: thumbnailUrl,
      error: error
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('Error checking video status:', error)
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }
})
