
import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface PersonaImageRequest {
  personas: Array<{
    id?: string;
    name: string;
    role_title: string;
    buyer_type: string;
    industry?: string;
    company_size?: string;
    years_experience?: number;
  }>;
}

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
    const openAIApiKey = Deno.env.get('OPENAI_API_KEY');
    if (!openAIApiKey) {
      throw new Error('OPENAI_API_KEY is not set');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { personas }: PersonaImageRequest = await req.json();
    console.log('Generating images for personas:', personas.length);

    const results = await Promise.all(
      personas.map(async (persona) => {
        try {
          // Construct photorealistic prompt
          const prompt = constructPhotorealisticPrompt(persona);
          console.log(`Generating image for ${persona.name} with prompt:`, prompt);

          // Generate image using OpenAI
          const imageUrl = await generateImageWithOpenAI(prompt, openAIApiKey);
          
          // Download and store the image in Supabase storage
          const storedUrl = await downloadAndStoreImage(imageUrl, persona, supabase);
          
          return {
            personaId: persona.id,
            personaName: persona.name,
            imageUrl: storedUrl,
            success: true
          };
        } catch (error) {
          console.error(`Failed to generate image for ${persona.name}:`, error);
          return {
            personaId: persona.id,
            personaName: persona.name,
            imageUrl: null,
            success: false,
            error: (error as Error).message
          };
        }
      })
    );

    return new Response(JSON.stringify({ results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error in generate-persona-images function:', error);
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

function constructPhotorealisticPrompt(persona: any): string {
  const { name, role_title, buyer_type, industry, company_size, years_experience } = persona;
  
  // Determine environment and attire based on industry
  let environmentCues = "modern corporate office";
  let attire = "professional business attire";
  
  if (industry) {
    const industryLower = industry.toLowerCase();
    if (industryLower.includes('health') || industryLower.includes('medical')) {
      environmentCues = "modern healthcare facility";
      attire = "professional medical or business attire";
    } else if (industryLower.includes('tech') || industryLower.includes('saas') || industryLower.includes('software')) {
      environmentCues = "contemporary tech office";
      attire = "smart casual business wear";
    } else if (industryLower.includes('finance') || industryLower.includes('banking')) {
      environmentCues = "executive boardroom";
      attire = "formal business suit";
    }
  }

  // Adjust formality based on seniority
  const isSenior = role_title.toLowerCase().includes('director') || 
                   role_title.toLowerCase().includes('vp') || 
                   role_title.toLowerCase().includes('chief') ||
                   role_title.toLowerCase().includes('head') ||
                   buyer_type === 'Economic Buyer';

  if (isSenior) {
    attire = "executive business formal";
  }

  const prompt = `Professional corporate headshot photograph of a ${role_title} in the ${industry || 'business'} sector. 

Shot with a Canon 85mm lens at f/2.8, studio lighting setup with key light and fill light. Subject wearing ${attire}, positioned at three-quarter angle with confident, approachable expression. 

Background: Softly blurred ${environmentCues} with warm, professional lighting. Clean, minimal aesthetic with subtle depth of field.

Photography style: High-end corporate photography, natural skin tones, professional retouching, sharp focus on eyes, contemporary business portrait aesthetic.

Technical specs: High resolution, professional color grading, natural lighting, photorealistic quality, commercial photography standard.

Avoid: Cartoon style, illustration, overly dramatic lighting, busy backgrounds, casual clothing, unprofessional poses.`;

  return prompt;
}

async function generateImageWithOpenAI(prompt: string, apiKey: string): Promise<string> {
  const response = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'dall-e-3',
      prompt: prompt,
      n: 1,
      size: '1024x1024',
      quality: 'hd',
      style: 'natural'
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`OpenAI API error: ${error.error?.message || 'Unknown error'}`);
  }

  const data = await response.json();
  
  if (data.data && data.data[0] && data.data[0].url) {
    return data.data[0].url;
  }
  
  throw new Error('No image data received from OpenAI');
}

async function downloadAndStoreImage(imageUrl: string, persona: any, supabase: any): Promise<string> {
  try {
    // Download the image
    const response = await fetch(imageUrl);
    if (!response.ok) {
      throw new Error('Failed to download generated image');
    }

    const blob = await response.blob();
    
    // Create unique filename
    const timestamp = Date.now();
    const personaSlug = persona.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    const fileName = `${personaSlug}-${timestamp}.png`;
    
    // Upload to Supabase storage in the persona-images bucket
    const { data, error } = await supabase.storage
      .from('persona-images')
      .upload(fileName, blob, {
        contentType: 'image/png',
        upsert: false // Always create new files to avoid conflicts
      });

    if (error) {
      console.error('Storage upload error:', error);
      throw new Error(`Failed to store image: ${error.message}`);
    }

    // Get public URL for the stored image
    const { data: { publicUrl } } = supabase.storage
      .from('persona-images')
      .getPublicUrl(fileName);

    console.log('Image stored successfully at:', publicUrl);
    return publicUrl;
  } catch (error) {
    console.error('Error storing image:', error);
    throw error;
  }
}
