// ─────────────────────────────────────────────────────────────────────
// PPTX generate — the main pipeline.
//
// Stages (every stage writes/updates a `pptx_generations` row so admins
// can see exactly where a failed run broke):
//
//   1. Validate request (Zod).
//   2. Load template bytes + parsed metadata from the version row.
//   3. Load layout hints.
//   4. Plan with Claude (planDeck).
//   5. Populate (buildDeck) — clones the selected layouts as slides,
//      rewrites placeholders, embeds images, regenerates index files.
//   6. Gate: leftover-placeholder scan, slide-count range, ZIP shape.
//   7. Upload bytes to `pptx-outputs` bucket.
//   8. Sign a URL (default 7-day TTL).
//   9. Return `{ assetUrl, storagePath, slideCount, deckPlan, meta }`.
//
// Any stage that throws writes a `status='failed'` row and returns an
// appropriate status code.
// ─────────────────────────────────────────────────────────────────────

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

import { buildDeck } from '../_shared/pptx/populate.ts';
import { planDeck, TokenBudgetExceededError } from '../_shared/pptx/anthropic.ts';
import {
  PptxGenerateRequestSchema,
  ParsedMetadataSchema,
  type PptxGenerateRequest,
} from '../_shared/pptx/schema.ts';
import { assertPptxShape } from '../_shared/pptx/zip.ts';
import { buildDownloadFilename } from '../_shared/pptx/filename.ts';

// Deprecation signal — v1 stays callable but advertises its successor on
// every response. Clients (the AssetNodeModal + STAR executor) already
// flip to v2 by default; this header is for any direct integrations that
// haven't migrated yet. RFC 8594 + RFC 9745.
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Deprecation': 'true',
  'Link': '</functions/v1/pptx-generate-v2>; rel="successor-version"',
  'Warning': '299 - "pptx-generate (v1) is deprecated; switch to pptx-generate-v2"',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(supabaseUrl, supabaseServiceRoleKey);

const DEFAULT_SIGNED_URL_TTL = 60 * 60 * 24 * 7; // 7 days

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const started = Date.now();
  let generationId: string | null = null;
  let request: PptxGenerateRequest | null = null;

  try {
    const body = await req.json();
    const parsed = PptxGenerateRequestSchema.safeParse(body);
    if (!parsed.success) {
      return json({
        error: 'Invalid request',
        details: parsed.error.errors,
      }, 400);
    }
    request = parsed.data;

    // ── 1. Load template version ────────────────────────────────────
    const { data: version, error: vErr } = await admin
      .from('pptx_template_versions')
      .select('id, template_id, storage_path, parsed_metadata')
      .eq('id', request.templateVersionId)
      .single();
    if (vErr || !version) {
      return fail(request, 'template_version_not_found', vErr?.message, 404, started);
    }

    // Cross-check org: the version is scoped to the template, which is
    // scoped to an org; make sure the request's `orgId` matches so we
    // never render a template belonging to a different tenant.
    const { data: tpl } = await admin
      .from('pptx_templates')
      .select('organization_id')
      .eq('id', version.template_id)
      .single();
    if (!tpl || tpl.organization_id !== request.orgId) {
      return fail(request, 'org_mismatch', 'template org does not match request', 403, started);
    }

    const metadata = ParsedMetadataSchema.parse(version.parsed_metadata);

    // ── 2. Download template bytes ─────────────────────────────────
    const { data: templateBlob, error: dlErr } = await admin.storage
      .from('pptx-templates')
      .download(version.storage_path);
    if (dlErr || !templateBlob) {
      return fail(request, 'template_download_failed', dlErr?.message, 500, started);
    }
    const templateBytes = new Uint8Array(await templateBlob.arrayBuffer());

    // ── 3. Load layout hints ───────────────────────────────────────
    const { data: hints } = await admin
      .from('pptx_layout_hints')
      .select('layout_id, display_label, usage_hint')
      .eq('template_version_id', request.templateVersionId);
    const layoutHints = hints ?? [];

    // Pre-create generation row so intermediate failures get a record.
    const { data: genRow } = await admin
      .from('pptx_generations')
      .insert({
        organization_id: request.orgId,
        star_execution_id: request.starExecutionId ?? null,
        template_version_id: request.templateVersionId,
        prompt: request.prompt,
        input_payload: {
          audience: request.audience,
          tone: request.tone,
          slideRange: request.slideRange,
          inputs: request.inputs,
          imageCount: request.images.length,
        },
        status: 'failed', // flipped to 'success' on completion; guarantees audit row
        error: 'in_progress',
      })
      .select('id')
      .single();
    generationId = genRow?.id ?? null;

    // ── 4. Plan ────────────────────────────────────────────────────
    const planResult = await planDeck({
      prompt: request.prompt,
      audience: request.audience,
      tone: request.tone,
      slideRange: request.slideRange,
      inputs: request.inputs,
      images: request.images,
      metadata,
      layoutHints,
    });

    // ── 5. Populate ────────────────────────────────────────────────
    const build = await buildDeck({
      templateBytes,
      metadata,
      deckPlan: planResult.plan,
      images: request.images,
    });

    // ── 6. Validation gates ────────────────────────────────────────
    if (build.slideCount < request.slideRange.min || build.slideCount > request.slideRange.max) {
      return failWithRow(
        generationId,
        request,
        'slide_count_out_of_range',
        `generated ${build.slideCount}, range [${request.slideRange.min}, ${request.slideRange.max}]`,
        422,
        started,
        planResult,
      );
    }
    if (build.leftoverPlaceholderHits.length > 0) {
      return failWithRow(
        generationId,
        request,
        'leftover_placeholders',
        `found: ${build.leftoverPlaceholderHits.slice(0, 5).join(', ')}`,
        422,
        started,
        planResult,
      );
    }

    // Post-pack shape check before uploading.
    try {
      // Re-unpack in memory — cheap sanity that the output is a valid ZIP
      // with the required parts. Avoids serving bad decks downstream.
      const { unpack } = await import('../_shared/pptx/zip.ts');
      assertPptxShape(unpack(build.bytes));
    } catch (err) {
      return failWithRow(
        generationId,
        request,
        'invalid_output_shape',
        (err as Error).message,
        500,
        started,
        planResult,
      );
    }

    // ── 7. Upload ──────────────────────────────────────────────────
    const outputKey = `${request.orgId}/${request.starExecutionId ?? generationId ?? crypto.randomUUID()}.pptx`;
    const downloadFilename = buildDownloadFilename(request.filenamePattern, request.starName);
    const { error: upErr } = await admin.storage
      .from('pptx-outputs')
      .upload(outputKey, build.bytes, {
        contentType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        upsert: true,
      });
    if (upErr) {
      return failWithRow(generationId, request, 'output_upload_failed', upErr.message, 500, started, planResult);
    }

    // ── 8. Sign URL ────────────────────────────────────────────────
    const ttl = request.signedUrlExpirySeconds ?? DEFAULT_SIGNED_URL_TTL;
    const { data: signed, error: signErr } = await admin.storage
      .from('pptx-outputs')
      .createSignedUrl(outputKey, ttl, { download: downloadFilename });
    if (signErr || !signed?.signedUrl) {
      return failWithRow(generationId, request, 'sign_url_failed', signErr?.message, 500, started, planResult);
    }

    // ── 9. Finalise audit row ──────────────────────────────────────
    if (generationId) {
      await admin
        .from('pptx_generations')
        .update({
          deck_plan: planResult.plan,
          output_storage_path: outputKey,
          slide_count: build.slideCount,
          generation_ms: Date.now() - started,
          anthropic_tokens_in: planResult.tokensIn,
          anthropic_tokens_out: planResult.tokensOut,
          status: 'success',
          error: null,
        })
        .eq('id', generationId);
    }

    return json({
      assetUrl: signed.signedUrl,
      storagePath: outputKey,
      filename: downloadFilename,
      slideCount: build.slideCount,
      deckPlan: planResult.plan,
      meta: {
        tokensIn: planResult.tokensIn,
        tokensOut: planResult.tokensOut,
        generationMs: Date.now() - started,
      },
    });
  } catch (err) {
    const status = err instanceof TokenBudgetExceededError ? 413 : 500;
    const code = err instanceof TokenBudgetExceededError ? 'token_budget_exceeded' : 'unhandled_error';
    return failWithRow(generationId, request, code, (err as Error).message, status, started, null);
  }
});

// ── helpers ──────────────────────────────────────────────────────────

async function failWithRow(
  generationId: string | null,
  request: PptxGenerateRequest | null,
  code: string,
  detail: string | undefined,
  status: number,
  started: number,
  planResult: { plan: unknown; tokensIn: number; tokensOut: number } | null,
): Promise<Response> {
  if (generationId) {
    await admin
      .from('pptx_generations')
      .update({
        deck_plan: planResult?.plan ?? null,
        generation_ms: Date.now() - started,
        anthropic_tokens_in: planResult?.tokensIn ?? null,
        anthropic_tokens_out: planResult?.tokensOut ?? null,
        status: 'failed',
        error: `${code}: ${detail ?? ''}`.slice(0, 1000),
      })
      .eq('id', generationId);
  } else if (request) {
    // No pre-created row — write a fresh audit record so the failure
    // still shows up in the admin table.
    await admin.from('pptx_generations').insert({
      organization_id: request.orgId,
      star_execution_id: request.starExecutionId ?? null,
      template_version_id: request.templateVersionId,
      prompt: request.prompt,
      input_payload: { error_path: 'pre_row' },
      status: 'failed',
      error: `${code}: ${detail ?? ''}`.slice(0, 1000),
    }).catch(() => {});
  }
  return new Response(JSON.stringify({ error: code, detail }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function fail(
  request: PptxGenerateRequest | null,
  code: string,
  detail: string | undefined,
  status: number,
  started: number,
): Response {
  // Variant for failures before the generation row exists.
  void request;
  void started;
  return new Response(JSON.stringify({ error: code, detail }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
