/**
 * ElevenLabs Voices — fetches the user's voice library.
 *
 * POST  { product_id? }
 *   -> Resolves ElevenLabs integration for the product/org
 *   -> Decrypts API key from vault
 *   -> Calls ElevenLabs GET /v1/voices
 *   -> Returns { voices: [{ voice_id, name, category, labels }] }
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// ── Decryption helpers ───────────────────────────────────────────────────────
const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

async function getCryptoKeyOptional(): Promise<CryptoKey | null> {
  const keyB64 = Deno.env.get('ENCRYPTION_KEY');
  if (!keyB64) return null;
  const raw = b64ToBytes(keyB64);
  return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
}

async function decryptToken(stored: string): Promise<string> {
  const key = await getCryptoKeyOptional();
  if (!key || !stored.includes(':')) return stored; // plaintext fallback
  const [ivB64, cipherB64] = stored.split(':');
  const iv = b64ToBytes(ivB64);
  const cipher = b64ToBytes(cipherB64);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
  return new TextDecoder().decode(plain);
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  try {
    const body = await req.json().catch(() => ({}));
    const productId = body.product_id as string | undefined;

    // ── 1. Find the ElevenLabs integration ──────────────────────────────
    let integrationId: string | null = null;

    if (productId) {
      const { data } = await supabase
        .from('integrations')
        .select('id')
        .eq('product_id', productId)
        .eq('integration_type', 'elevenlabs')
        .limit(1)
        .maybeSingle();
      integrationId = data?.id ?? null;
    }

    // Fallback: find any elevenlabs integration in the system
    if (!integrationId) {
      const { data } = await supabase
        .from('integrations')
        .select('id')
        .eq('integration_type', 'elevenlabs')
        .limit(1)
        .maybeSingle();
      integrationId = data?.id ?? null;
    }

    if (!integrationId) {
      return json({ voices: [], error: 'not_connected' });
    }

    // ── 2. Decrypt API key ──────────────────────────────────────────────
    const { data: secret } = await supabase
      .from('integration_secrets')
      .select('encrypted_access_token')
      .eq('integration_id', integrationId)
      .single();

    if (!secret?.encrypted_access_token) {
      return json({ voices: [], error: 'no_api_key' });
    }

    const apiKey = await decryptToken(secret.encrypted_access_token);

    // ── 3. Fetch voices from ElevenLabs ─────────────────────────────────
    // Per ElevenLabs docs: all keys use xi-api-key header
    const elRes = await fetch('https://api.elevenlabs.io/v1/voices', {
      headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json' },
    });

    if (!elRes.ok) {
      const errText = await elRes.text();
      console.error('ElevenLabs voices fetch failed:', elRes.status, errText);
      if (elRes.status === 401) {
        return json({ voices: [], error: 'auth_invalid', message: 'API key is no longer valid. Update it in Integrations → ElevenLabs.' });
      }
      return json({ voices: [], error: `elevenlabs_api_error: ${elRes.status}` });
    }

    const elData = await elRes.json();
    const voices = (elData.voices ?? []).map((v: any) => ({
      voice_id: v.voice_id,
      name: v.name,
      category: v.category ?? 'premade',
      labels: v.labels ?? {},
    }));

    return json({ voices });
  } catch (err: any) {
    console.error('elevenlabs-voices error:', err);
    return json({ voices: [], error: err.message ?? 'Internal error' });
  }
});
