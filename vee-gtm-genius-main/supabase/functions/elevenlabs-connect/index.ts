/**
 * ElevenLabs Connect — API-key-based integration.
 *
 * POST  { product_id, api_key }
 *   -> Validates the key against ElevenLabs voices endpoint
 *   -> Upserts an integration record + encrypted secret
 *   -> Returns { success: true, integration_id, voice_count }
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// ── Encryption helpers (match canny-connect pattern) ─────────────────────────
const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
const bytesToB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

async function getCryptoKeyOptional(): Promise<CryptoKey | null> {
  const keyB64 = Deno.env.get('ENCRYPTION_KEY');
  if (!keyB64) return null;
  const raw = b64ToBytes(keyB64);
  return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

async function encryptToken(plain?: string | null): Promise<string | null> {
  if (!plain) return null;
  const key = await getCryptoKeyOptional();
  if (!key) return plain;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plain);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded));
  return `${bytesToB64(iv)}:${bytesToB64(cipher)}`;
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
    const { product_id, api_key } = await req.json();
    if (!product_id || !api_key) {
      return json({ error: 'product_id and api_key are required' });
    }

    // Strip whitespace, newlines, zero-width chars, quotes
    const trimmedKey = api_key.replace(/[\s\u200B\u200C\u200D\uFEFF"'`]/g, '');
    console.log(`[elevenlabs-connect] Validating key: ${trimmedKey.slice(0, 6)}...${trimmedKey.slice(-4)} (${trimmedKey.length} chars)`);

    // ── 1. Validate the API key against ElevenLabs ──────────────────────
    // Per ElevenLabs docs: all keys use xi-api-key header
    const elRes = await fetch('https://api.elevenlabs.io/v1/voices', {
      headers: { 'xi-api-key': trimmedKey, 'Content-Type': 'application/json' },
    });

    console.log(`[elevenlabs-connect] ElevenLabs /v1/voices responded: ${elRes.status}`);

    if (!elRes.ok) {
      const errText = await elRes.text();
      console.error(`[elevenlabs-connect] ElevenLabs rejected key: HTTP ${elRes.status}`, errText);
      return json({ error: `ElevenLabs API rejected the key (HTTP ${elRes.status}). Verify the key at elevenlabs.io → Profile + API key.` });
    }

    const elData = await elRes.json();
    const voices = elData.voices ?? [];
    const voiceCount = voices.length;
    const accountName = `ElevenLabs (${voiceCount} voice${voiceCount !== 1 ? 's' : ''})`;

    // ── 1b. Validate the key has text_to_speech scope ───────────────────
    // /v1/voices works with read-only keys; the agentic flow needs TTS.
    // Probe with a 1-char request against Rachel (universal premade voice)
    // and the most-compatible model so this works on free tier too.
    const probeVoiceId = voices[0]?.voice_id ?? '21m00Tcm4TlvDq8ikWAM'; // Rachel
    const ttsProbe = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${probeVoiceId}`,
      {
        method: 'POST',
        headers: {
          'Accept': 'audio/mpeg',
          'Content-Type': 'application/json',
          'xi-api-key': trimmedKey,
        },
        body: JSON.stringify({ text: '.', model_id: 'eleven_turbo_v2_5' }),
      },
    );

    console.log(`[elevenlabs-connect] TTS probe responded: ${ttsProbe.status}`);

    if (!ttsProbe.ok) {
      const probeBody = await ttsProbe.text();
      let detailMsg = `HTTP ${ttsProbe.status}`;
      let detailStatus = '';
      try {
        const parsed = JSON.parse(probeBody);
        detailMsg = parsed?.detail?.message ?? parsed?.detail ?? parsed?.message ?? detailMsg;
        detailStatus = parsed?.detail?.status ?? '';
      } catch { /* use default */ }
      console.error(`[elevenlabs-connect] TTS probe failed: ${ttsProbe.status} ${detailMsg}`);
      if (ttsProbe.status === 401 && (detailStatus === 'missing_permissions' || /permission/i.test(detailMsg))) {
        return json({ error: `Key is missing the text_to_speech scope. Regenerate the key at elevenlabs.io → Profile → API Keys with text_to_speech enabled.` });
      }
      // Don't block the connection on quota or other transient issues — the
      // agentic flow will surface those at execution time. Only block on
      // hard auth/scope failures.
      if (ttsProbe.status === 401) {
        return json({ error: `ElevenLabs rejected the key for TTS: ${detailMsg}. Regenerate the key with full scopes.` });
      }
      // 422/429/etc — log but proceed (the key has TTS access, just hit a config issue).
      console.warn(`[elevenlabs-connect] TTS probe non-blocking error (${ttsProbe.status}); proceeding with connection.`);
    }

    // ── 2. Upsert integration record ────────────────────────────────────
    const { data: integration, error: upsertErr } = await supabase
      .from('integrations')
      .upsert(
        {
          product_id,
          integration_type: 'elevenlabs',
          account_name: accountName,
          connection_data: { voice_count: voiceCount },
          last_synced_at: null,
        },
        { onConflict: 'product_id,integration_type' },
      )
      .select('id')
      .single();

    if (upsertErr) throw upsertErr;
    const integrationId = integration.id;

    // ── 3. Store encrypted API key ──────────────────────────────────────
    const encryptedKey = await encryptToken(trimmedKey);
    await supabase.from('integration_secrets').upsert(
      {
        integration_id: integrationId,
        encrypted_access_token: encryptedKey,
        encrypted_refresh_token: null,
        key_id: 'v1',
      },
      { onConflict: 'integration_id' },
    );

    return json({ success: true, integration_id: integrationId, voice_count: voiceCount });
  } catch (err: any) {
    console.error('elevenlabs-connect error:', err);
    return json({ error: err.message ?? 'Internal error' });
  }
});
