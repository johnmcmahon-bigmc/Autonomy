import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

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
    const heygenApiKey = Deno.env.get('HEYGEN_API_KEY');
    if (!heygenApiKey) {
      console.error('HeyGen API key not configured');
      throw new Error('HeyGen API key not configured');
    }

    console.log('Fetching HeyGen voices...');

    // Fetch voices from HeyGen API v2
    const heygenResponse = await fetch('https://api.heygen.com/v2/voices', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${heygenApiKey}`,
        'Content-Type': 'application/json'
      }
    });

    console.log('HeyGen voices response status:', heygenResponse.status);

    if (!heygenResponse.ok) {
      const errorText = await heygenResponse.text();
      console.error('HeyGen API error response:', errorText);
      console.log('Using fallback voices due to API error');
      
      // Return fallback voices on API error
      const fallbackVoices = [
        {
          voice_id: '007e1378fc454a9f976db570ba6164a7',
          name: 'Female English (GB)',
          language: 'English',
          gender: 'Female',
          preview_audio: null
        },
        {
          voice_id: 'b8d4e3f2a1c9d5e7f8a2b3c4d5e6f7g8',
          name: 'Male English (US)',
          language: 'English',
          gender: 'Male', 
          preview_audio: null
        }
      ];
      
      return new Response(JSON.stringify({ 
        success: true,
        voices: fallbackVoices,
        warning: 'Using fallback voices due to API unavailability'
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const heygenData = await heygenResponse.json();
    console.log('HeyGen voices data:', JSON.stringify(heygenData, null, 2));

    // Extract voices from response. HeyGen v2 actually returns
    // `{ error: null, data: { voices: [...] } }` — `data` is an *object*,
    // not an array. The previous shape checks all missed it, so the function
    // returned `voices: []` silently and the picker rendered empty.
    let voices: any[] = [];
    if (heygenData?.data?.voices && Array.isArray(heygenData.data.voices)) {
      voices = heygenData.data.voices;
    } else if (heygenData?.data && Array.isArray(heygenData.data)) {
      voices = heygenData.data;
    } else if (heygenData?.voices && Array.isArray(heygenData.voices)) {
      voices = heygenData.voices;
    } else if (Array.isArray(heygenData)) {
      voices = heygenData;
    }
    
    console.log(`Successfully fetched ${voices.length} voices`);

    return new Response(JSON.stringify({ 
      success: true,
      voices: voices
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error: any) {
    console.error('Voices fetch error:', error);
    
    return new Response(
      JSON.stringify({ error: error.message || 'Failed to fetch voices' }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});