// ─────────────────────────────────────────────────────────────────────
// PPTX template thumbnails — v1 no-op scaffold.
//
// Deferred to v1.1 per the plan: the real implementation will hand each
// layout to CloudConvert (or alternative) and persist the rendered PNG
// to `pptx-templates/{org_id}/{template_id}/thumbs/{layout_id}.png`,
// then update `parsed_metadata.layouts[].thumbnail_storage_path`.
//
// For now: when called with `{ version_id }`, it flips
// `parsed_metadata.thumbnail_status` to `'skipped'` so the UI can stop
// showing a spinner and render the layout-name cards. Shape is frozen
// so v1.1 can swap the body in without touching callers.
// ─────────────────────────────────────────────────────────────────────

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(supabaseUrl, supabaseServiceRoleKey);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const body = await req.json().catch(() => ({}));
    const version_id = String(body?.version_id ?? '').trim();
    if (!version_id) return json({ error: 'Missing version_id' }, 400);

    const { data, error } = await admin
      .from('pptx_template_versions')
      .select('parsed_metadata')
      .eq('id', version_id)
      .single();
    if (error || !data) return json({ error: error?.message ?? 'not found' }, 404);

    const next = {
      ...(data.parsed_metadata as Record<string, unknown>),
      thumbnail_status: 'skipped',
    };
    const { error: upErr } = await admin
      .from('pptx_template_versions')
      .update({ parsed_metadata: next })
      .eq('id', version_id);
    if (upErr) return json({ error: upErr.message }, 500);

    return json({ ok: true, status: 'skipped', reason: 'thumbnails deferred to v1.1' });
  } catch (err) {
    return json({ error: (err as Error).message }, 500);
  }
});
