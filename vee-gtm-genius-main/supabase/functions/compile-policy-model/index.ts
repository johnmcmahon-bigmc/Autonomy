import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(supabaseUrl, serviceKey);

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers });
}

function statusForDatabaseError(code?: string) {
  if (code === '42501') return 403;
  if (code === '42704') return 404;
  if (code === '22023') return 400;
  if (code === '55000') return 409;
  return 500;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const body = await req.json();
    const policyPackId = body.policy_pack_id as string | undefined;
    const userId = body.user_id as string | undefined;
    const modelKey = body.model_key as string | undefined;
    const name = body.name as string | undefined;

    if (!policyPackId || !userId) {
      return json({ error: 'policy_pack_id and user_id are required' }, 400);
    }

    // Compilation is deliberately deterministic. Approved controls are copied
    // exactly into the executable model and source documents become the
    // provenance manifest. This avoids a large, slow and non-repeatable LLM
    // request while preserving the governance boundary.
    const { data, error } = await admin.rpc('compile_policy_pack_draft_model', {
      p_policy_pack_id: policyPackId,
      p_user_id: userId,
      p_model_key: modelKey ?? null,
      p_name: name ?? null,
    });

    if (error) {
      console.error('[compile-policy-model] database compilation failed:', error);
      return json({ error: error.message, code: error.code, details: error.details }, statusForDatabaseError(error.code));
    }

    return json(data);
  } catch (error) {
    console.error('[compile-policy-model] failed:', error);
    return json({ error: error instanceof Error ? error.message : 'Compilation failed' }, 500);
  }
});
