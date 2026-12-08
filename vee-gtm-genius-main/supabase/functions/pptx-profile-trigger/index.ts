// ─────────────────────────────────────────────────────────────────────
// PPTX profile trigger — runs the template profiler entirely in Deno.
//
// Called fire-and-forget from `pptx-template-upload` after a new
// version is persisted. Reads `pptx_template_versions.parsed_metadata`,
// runs the edge-side profile builder (geometry → estimated character
// limits + Claude classification + gap detection), and writes the
// result to `pptx_template_profiles`.
//
// Earlier revisions of this function called out to a separate Python
// service on Fly.io for LibreOffice-based dynamic probing and vision
// classification. We dropped that service to keep infrastructure inside
// Supabase; see profile-builder.ts for the trade-offs (estimated
// instead of measured character limits, text-only classification).
// ─────────────────────────────────────────────────────────────────────

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

import { buildProfile } from '../_shared/pptx/profile-builder.ts';
import type { ParsedMetadata } from '../_shared/pptx/schema.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const anthropicApiKey = Deno.env.get('ANTHROPIC_API_KEY') ?? '';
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

  let body: { template_version_id: string; template_name?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }

  const { template_version_id, template_name } = body;
  if (!template_version_id) return json({ error: 'Missing template_version_id' }, 400);

  // ── 1. Load the template version's parsed metadata + ensure profile row ───
  const { data: version, error: versionErr } = await admin
    .from('pptx_template_versions')
    .select('parsed_metadata, template_id, pptx_templates!inner(name)')
    .eq('id', template_version_id)
    .single() as unknown as {
      data: {
        parsed_metadata: ParsedMetadata;
        template_id: string;
        pptx_templates: { name: string };
      } | null;
      error: { message: string } | null;
    };

  if (versionErr || !version) {
    return json({ error: versionErr?.message ?? 'template version not found' }, 404);
  }

  // Upsert the profile row in 'profiling' state. Using upsert avoids the
  // need for a separate select-then-insert dance.
  const { data: existing } = await admin
    .from('pptx_template_profiles')
    .select('id')
    .eq('template_version_id', template_version_id)
    .maybeSingle();

  let profileId: string;
  if (existing) {
    await admin
      .from('pptx_template_profiles')
      .update({ status: 'profiling', error: null })
      .eq('id', existing.id);
    profileId = existing.id;
  } else {
    const { data: row, error: insErr } = await admin
      .from('pptx_template_profiles')
      .insert({ template_version_id, status: 'profiling' })
      .select('id')
      .single();
    if (insErr || !row) {
      return json({ error: insErr?.message ?? 'profile row insert failed' }, 500);
    }
    profileId = row.id;
  }

  // ── 2. Build the profile (this is where the actual work happens) ─────────
  // Geometry estimation is constant-time per layout. Claude classification
  // is one batched call covering every layout — well under the 150s edge
  // function cap even for 30-layout templates.
  if (!anthropicApiKey) {
    await _failProfile(profileId, 'ANTHROPIC_API_KEY not configured for edge functions');
    return json({ profile_id: profileId, status: 'failed' }, 500);
  }

  try {
    const profile = await buildProfile({
      parsed: version.parsed_metadata,
      templateName: template_name ?? version.pptx_templates?.name ?? '',
      anthropicApiKey,
    });

    // Status — needs_review when any layout has confidence below 0.7.
    const lowConf = profile.layouts.filter((l) => l.archetype_confidence < 0.7).length;
    const status = lowConf > 0 ? 'needs_review' : 'ready';

    const { error: updErr } = await admin
      .from('pptx_template_profiles')
      .update({
        profile_json: profile,
        status,
        error: null,
        profiler_version: profile.profiler_version,
        profiled_at: new Date().toISOString(),
      })
      .eq('id', profileId);

    if (updErr) {
      await _failProfile(profileId, `persist failed: ${updErr.message}`);
      return json({ profile_id: profileId, status: 'failed' }, 500);
    }

    return json({
      profile_id: profileId,
      status,
      layout_count: profile.layouts.length,
      low_confidence_count: lowConf,
    });
  } catch (err) {
    const msg = (err as Error).message ?? String(err);
    await _failProfile(profileId, msg.slice(0, 1000));
    return json({ profile_id: profileId, status: 'failed', error: msg.slice(0, 500) }, 500);
  }
});

async function _failProfile(profileId: string, error: string) {
  await admin
    .from('pptx_template_profiles')
    .update({ status: 'failed', error: error.slice(0, 1000) })
    .eq('id', profileId);
}
