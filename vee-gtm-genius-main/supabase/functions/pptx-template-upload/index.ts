// ─────────────────────────────────────────────────────────────────────
// PPTX template upload.
//
// Accepts a multipart form with the new .pptx bytes + metadata, parses
// the template's layout index out of the OOXML, writes the bytes to the
// `pptx-templates` storage bucket, and inserts a `pptx_template_versions`
// row with the parsed metadata.
//
// Two flows:
//   1. New template:   { action: 'create', name, description, file }
//                      → inserts `pptx_templates` row + v1 version.
//   2. New version:    { action: 'new_version', template_id, file }
//                      → inserts vN+1 for an existing template.
//
// Auth: caller supplies Clerk `user_id` in the form. RLS policies gate
// which orgs the caller can touch; the Clerk id feeds
// `set_current_clerk_user_id(user_id)` which the RLS helpers read.
//
// Org scoping: derived from the `organization_id` field on the form.
// The RLS INSERT policy rejects if the caller isn't an admin for that
// org, so we don't re-check here — trust the policy.
//
// Thumbnails: scaffolded as `thumbnail_status: 'pending'`. The (no-op)
// `pptx-template-thumbnails` function is where that flips to `done`
// once an external rendering vendor is wired in v1.1.
// ─────────────────────────────────────────────────────────────────────

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

import { parsePptx } from '../_shared/pptx/parse.ts';
import { generateLayoutHints } from './generateLayoutHints.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(supabaseUrl, supabaseServiceRoleKey);

const MAX_BYTES = 52_428_800; // 50 MB — matches bucket file_size_limit.
const PPTX_MIME =
  'application/vnd.openxmlformats-officedocument.presentationml.presentation';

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
    const form = await req.formData();

    const user_id = String(form.get('user_id') ?? '').trim();
    if (!user_id) return json({ error: 'Unauthorized: missing user_id' }, 401);

    // Feed the Clerk id into the RLS helper before any org-scoped query.
    try {
      await admin.rpc('set_current_clerk_user_id', { user_id });
    } catch (_) {
      // non-fatal — the subsequent RLS-protected call will reject if needed.
    }

    const action = String(form.get('action') ?? '').trim();
    const organization_id = String(form.get('organization_id') ?? '').trim();
    if (!organization_id) return json({ error: 'Missing organization_id' }, 400);

    const file = form.get('file');
    if (!(file instanceof File)) return json({ error: 'Missing file' }, 400);
    if (file.size > MAX_BYTES) return json({ error: `File exceeds ${MAX_BYTES} bytes` }, 413);
    // Browsers sometimes send empty `type` for renamed files; validate by
    // extension as a fallback.
    if (file.type && file.type !== PPTX_MIME && !file.name.toLowerCase().endsWith('.pptx')) {
      return json({ error: 'Only .pptx files accepted' }, 415);
    }

    const bytes = new Uint8Array(await file.arrayBuffer());

    // Parse upfront — if the template is malformed, surface that before
    // we write anything. Blank templates (zero layouts) are acceptable;
    // the parser synthesises a default layout so the generation flow works.
    let parsed;
    try {
      parsed = parsePptx(bytes);
    } catch (err) {
      return json({ error: `Template parse failed: ${(err as Error).message}` }, 422);
    }

    // Resolve target template row.
    let template_id: string;
    if (action === 'create') {
      const name = String(form.get('name') ?? '').trim();
      const description = String(form.get('description') ?? '').trim() || null;
      if (!name) return json({ error: 'Missing name' }, 400);

      const { data: tpl, error: tplErr } = await admin
        .from('pptx_templates')
        .insert({
          organization_id,
          name,
          description,
          created_by: user_id,
        })
        .select('id')
        .single();
      if (tplErr || !tpl) return json({ error: tplErr?.message ?? 'insert failed' }, 403);
      template_id = tpl.id;
    } else if (action === 'new_version') {
      template_id = String(form.get('template_id') ?? '').trim();
      if (!template_id) return json({ error: 'Missing template_id' }, 400);
      // Verify the template exists and the caller is scoped to its org.
      // RLS enforces this on select.
      const { data: tpl, error: tplErr } = await admin
        .from('pptx_templates')
        .select('id, organization_id')
        .eq('id', template_id)
        .single();
      if (tplErr || !tpl) return json({ error: 'Template not found' }, 404);
      if (tpl.organization_id !== organization_id) {
        return json({ error: 'organization_id mismatch' }, 400);
      }
    } else {
      return json({ error: 'Invalid action' }, 400);
    }

    // Atomically compute next version number.
    const { data: nextVer, error: nextErr } = await admin.rpc(
      'next_pptx_template_version',
      { p_template_id: template_id },
    );
    if (nextErr || typeof nextVer !== 'number') {
      return json({ error: nextErr?.message ?? 'version calc failed' }, 500);
    }

    const storage_path = `${organization_id}/${template_id}/v${nextVer}.pptx`;
    const { error: uploadErr } = await admin.storage
      .from('pptx-templates')
      .upload(storage_path, bytes, {
        contentType: PPTX_MIME,
        upsert: true,
      });
    if (uploadErr) return json({ error: `storage upload failed: ${uploadErr.message}` }, 500);

    const { data: version, error: versionErr } = await admin
      .from('pptx_template_versions')
      .insert({
        template_id,
        version_number: nextVer,
        storage_path,
        file_size_bytes: bytes.length,
        parsed_metadata: parsed,
        uploaded_by: user_id,
      })
      .select('id')
      .single();
    if (versionErr || !version) {
      // Best-effort cleanup: the orphaned storage object can be reaped
      // later; we don't fail the whole upload on cleanup errors.
      await admin.storage.from('pptx-templates').remove([storage_path]).catch(() => {});
      return json({ error: versionErr?.message ?? 'version insert failed' }, 500);
    }

    // ── Auto-populate per-layout hints (best-effort) ────────────────
    // Single Lovable-gateway call returns display_label + usage_hint
    // for every layout, so the user sees the template fully annotated
    // on first open instead of having to fill 17 cards by hand. The
    // user can still override any of these via the detail sheet.
    // Failures here are logged but do NOT fail the upload — the
    // template is fully usable without hints (the planner just gets
    // a less informative layout index).
    try {
      const hints = await generateLayoutHints(parsed.layouts);
      if (hints.length > 0) {
        const { error: hintsErr } = await admin
          .from('pptx_layout_hints')
          .insert(
            hints.map((h) => ({
              template_version_id: version.id,
              layout_id: h.layout_id,
              display_label: h.display_label,
              usage_hint: h.usage_hint,
            })),
          );
        if (hintsErr) {
          console.error('[pptx-template-upload] hints insert failed:', hintsErr.message);
        }
      }
    } catch (err) {
      console.error('[pptx-template-upload] hint generation threw:', err);
    }

    // ── Trigger template profiling (best-effort, fire-and-forget) ──
    // The Python profiler service performs deep analysis: dynamic text
    // probing via soffice, Claude vision classification, gap detection.
    // Results land in `pptx_template_profiles`. If the profiler is down
    // or unconfigured the template is still fully usable via the v1
    // pipeline — profiling is a v2 enhancement.
    try {
      const templateName = action === 'create'
        ? String(form.get('name') ?? '').trim()
        : '';
      await fetch(`${supabaseUrl}/functions/v1/pptx-profile-trigger`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${supabaseServiceRoleKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          template_version_id: version.id,
          template_name: templateName,
        }),
      }).catch(() => {});
    } catch (err) {
      console.error('[pptx-template-upload] profile trigger threw:', err);
    }

    return json({
      template_id,
      version_id: version.id,
      version_number: nextVer,
      // Hand the storage path back so the client's optimistic cache seed
      // can populate it directly. Without this the seed had to leave it
      // empty until the post-upload refetch landed, which made
      // "Download original" race-fail with "Object not found" on the
      // first click after upload.
      storage_path,
      parsed_metadata: parsed,
    });
  } catch (err) {
    return json({ error: (err as Error).message }, 500);
  }
});
