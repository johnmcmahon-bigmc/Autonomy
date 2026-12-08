import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight requests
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
    const { launchId, avatarId, script, duration, locale, userId, voiceId, testMode } = await req.json();
    
    console.log('Video generation request:', { 
      launchId, 
      avatarId, 
      scriptLength: script?.length, 
      duration, 
      locale, 
      userId,
      voiceId,
      testMode 
    });

    if (!launchId || !avatarId || !script || !userId) {
      throw new Error('Missing required parameters');
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    
    const heygenApiKey = Deno.env.get('HEYGEN_API_KEY');
    if (!heygenApiKey) {
      console.error('HeyGen API key not configured');
      throw new Error('HeyGen API key not configured');
    }

    // Use provided voiceId or fallback to locale mapping
    let finalVoiceId = voiceId;
    if (!finalVoiceId) {
      const mapLocaleToVoiceId = (loc: string | undefined): string => {
        const map: Record<string, string> = {
          'en-GB': '007e1378fc454a9f976db570ba6164a7', // Using the working voice ID from your test
          'en-US': '007e1378fc454a9f976db570ba6164a7',
          'en-AU': '007e1378fc454a9f976db570ba6164a7',
          'en-IN': '007e1378fc454a9f976db570ba6164a7',
        };
        return (loc && map[loc]) ? map[loc] : '007e1378fc454a9f976db570ba6164a7';
      };
      finalVoiceId = mapLocaleToVoiceId(locale);
    }

    console.log('Generating video with HeyGen (v2 API)...');
    
    // Generate a UUID for the database record that we'll use as callback_id
    const videoRecordId = crypto.randomUUID();
    
    // Generate video with HeyGen v2 API
    const heygenResponse = await fetch('https://api.heygen.com/v2/video/generate', {
      method: 'POST',
      headers: {
        'X-Api-Key': heygenApiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        title: `Launch Overview – ${launchId}`,
        video_inputs: [
          {
            character: {
              type: 'avatar',
              avatar_id: avatarId,
              avatar_style: 'normal'
            },
            voice: {
              type: 'text',
              input_text: script,
              voice_id: finalVoiceId
            }
          }
        ],
        test: testMode || false,
        callback_id: videoRecordId,
        dimension: {
          width: 1280,
          height: 720
        },
        aspect_ratio: null
      })
    });

    console.log('HeyGen response status:', heygenResponse.status);

    if (!heygenResponse.ok) {
      const errorText = await heygenResponse.text();
      console.error('HeyGen API error response:', errorText);
      
      // Try to parse HeyGen error for better messaging
      let heygenError = errorText;
      try {
        const errorJson = JSON.parse(errorText);
        heygenError = errorJson.message || errorJson.error || errorText;
      } catch (e) {
        // Keep original error text if not JSON
      }
      
      throw new Error(`HeyGen API error: ${heygenResponse.status} - ${heygenError}`);
    }

    const heygenData = await heygenResponse.json();
    console.log('HeyGen response data:', JSON.stringify(heygenData, null, 2));
    
    const videoId = heygenData.data?.video_id;

    if (!videoId) {
      console.error('Invalid HeyGen response structure:', heygenData);
      throw new Error('No video ID returned from HeyGen');
    }

    console.log('Video generation successful, video_id:', videoId);
    console.log('Saving video record to database...');

    // Store video record in database with the UUID we sent to HeyGen
    const { data: videoRecord, error: dbError } = await supabase
      .from('launch_enablement_videos')
      .insert({
        id: videoRecordId,
        launch_id: launchId,
        provider: 'heygen',
        avatar_id: avatarId,
        voice_id: finalVoiceId,
        locale: locale,
        target_duration_sec: duration,
        script_draft: script,
        script_final: script,
        video_id: videoId,
        status: 'queued',
        created_by_user_id: userId
      })
      .select()
      .single();

    if (dbError) {
      console.error('Database error:', dbError);
      throw new Error(`Database error: ${dbError.message}`);
    }

    console.log('Database record created:', videoRecord.id);

    // Subscription credit consumption (PRD §23.4 generative_assets — HeyGen
    // is 200 credits / minute, rounded up). Charging at generation time on
    // the requested duration; refining on actual rendered duration is a
    // follow-up via the heygen-webhook. Best-effort: missing org or
    // balance row shouldn't block the launch.
    try {
      const { data: launch } = await supabase
        .from('launches')
        .select('organization_id')
        .eq('id', launchId)
        .maybeSingle();
      const orgId = launch?.organization_id ?? null;
      if (orgId) {
        const minutes = Math.max(1, Math.ceil((duration as number ?? 30) / 60));
        const credits = minutes * 200;
        await supabase.rpc('consume_credits', {
          p_organization_id: orgId,
          p_team_id: null,
          p_user_id: userId ?? null,
          p_action_type: 'heygen_video_generation',
          p_credits_consumed: credits,
          p_provider: 'heygen',
          p_model: null,
          p_agent_id: null,
          p_workflow_id: null,
          p_metadata: { launch_id: launchId, video_id: videoRecord.id, requested_duration_sec: duration, minutes },
        });
      }
    } catch (err) {
      console.warn('[heygen-generate-video] consume_credits failed (non-fatal):', err);
    }

    return new Response(JSON.stringify({
      success: true,
      videoId: videoRecord.id,
      heygenVideoId: videoId,
      status: 'queued'
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error: any) {
    console.error('Video generation error:', error);
    
    return new Response(
      JSON.stringify({ error: error.message || 'Video generation failed' }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
