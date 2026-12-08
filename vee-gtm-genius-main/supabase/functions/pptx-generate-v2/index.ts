// ─────────────────────────────────────────────────────────────────────
// PPTX generate v2 — Plan / Map / Inject orchestrator.
//
// Pipeline:
//   1. Validate request (Zod).
//   2. Load template bytes + parsed_metadata + template_profile.
//   3. If no profile is ready, fall back to v1 (`pptx-generate`).
//   4. Assemble ContentBrief from prompt + inputs.
//   5. Plan: planNarrative(brief, profile) → NarrativePlan.
//   6. Map:  mapToManifest(plan, profile) → SlideManifest.
//   7. Validate manifest deterministically → if invalid, retry Map once
//      with the validation errors as a correction hint.
//   8. Adapter: manifestToDeckPlan(manifest) → DeckPlan.
//   9. Inject: buildDeck(...) → .pptx bytes (TS, unchanged).
//  10. Post-inject validation (leftover placeholders, ZIP shape).
//  11. Upload + sign URL.
//  12. Persist `pptx_generations` row with v2 metadata (narrative_plan,
//      slide_manifest, plan/map token counts, pipeline_version='v2').
//  13. Return `{ assetUrl, storagePath, slideCount, deckPlan,
//                manifest, narrativePlan, meta }`.
//
// The v1 endpoint stays untouched and continues serving existing flows.
// V2 is opt-in via the `pipelineVersion: 'v2'` flag in the request.
// ─────────────────────────────────────────────────────────────────────

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { z } from 'https://esm.sh/zod@3.22.4';

import { buildDeck, manifestToDeckPlan } from '../_shared/pptx/populate.ts';
import { planNarrative } from '../_shared/pptx/plan.ts';
import { mapToManifest } from '../_shared/pptx/map.ts';
import { validateManifest, errorsToFeedback } from '../_shared/pptx/validate.ts';
import { assembleContentBrief } from '../_shared/pptx/content-brief.ts';
import {
  ParsedMetadataSchema,
  type PptxImageInput,
} from '../_shared/pptx/schema.ts';
import {
  TemplateProfileSchema,
  type SlideManifest,
  type TemplateProfile,
} from '../_shared/pptx/profile-schema.ts';
import { assertPptxShape } from '../_shared/pptx/zip.ts';
import { buildDownloadFilename } from '../_shared/pptx/filename.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(supabaseUrl, supabaseServiceRoleKey);

const DEFAULT_SIGNED_URL_TTL = 60 * 60 * 24 * 7; // 7 days

// ── Request schema ───────────────────────────────────────────────────
const ImageInputSchema = z.object({
  url: z.string().url(),
  caption: z.string().optional(),
  preferredPlacement: z.string().optional(),
});

const RequestSchema = z.object({
  templateVersionId: z.string().uuid(),
  prompt: z.string().min(1),
  audience: z.string().optional(),
  tone: z.string().optional(),
  slideRange: z.object({
    min: z.number().int().min(1).max(40),
    max: z.number().int().min(1).max(40),
  }).refine((r) => r.min <= r.max, { message: 'slideRange.min must be <= slideRange.max' }),
  inputs: z.record(z.string(), z.unknown()).default({}),
  images: z.array(ImageInputSchema).max(10).default([]),
  starExecutionId: z.string().uuid().optional(),
  orgId: z.string().uuid(),
  signedUrlExpirySeconds: z.number().int().min(60).max(604800).optional(),
  // v2-specific
  deckType: z.string().optional(),
  sourceNodes: z.array(z.string()).optional(),
  brandFooter: z.string().optional(),
  mustInclude: z.array(z.string()).optional(),
  mustAvoid: z.array(z.string()).optional(),
  // Output naming — `starName` populates the {{star.name}} variable; the
  // pattern can use {{star.name}}, {{week}} (ISO week, "W18"), {{date}}
  // (DDMMYYYY), {{iso_date}} (YYYY-MM-DD). When omitted, default applies.
  starName: z.string().optional(),
  filenamePattern: z.string().optional(),
  // Allow callers to force v2 even when no profile is ready (will return 422)
  requireProfile: z.boolean().default(false),
  // Accepted for backwards compatibility with existing client code; the
  // visual QA loop has been removed (it required Fly.io rendering).
  // Setting this has no effect — kept here so existing requests don't 422.
  enableQA: z.boolean().default(false).optional(),
});

type RequestBody = z.infer<typeof RequestSchema>;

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
  let request: RequestBody | null = null;

  try {
    const body = await req.json();
    const parsed = RequestSchema.safeParse(body);
    if (!parsed.success) {
      return json({ error: 'Invalid request', details: parsed.error.errors }, 400);
    }
    request = parsed.data;

    // ── 1. Load template version ────────────────────────────────────
    const { data: version, error: vErr } = await admin
      .from('pptx_template_versions')
      .select('id, template_id, storage_path, parsed_metadata')
      .eq('id', request.templateVersionId)
      .single();
    if (vErr || !version) {
      return failPre(request, 'template_version_not_found', vErr?.message, 404);
    }

    const { data: tpl } = await admin
      .from('pptx_templates')
      .select('organization_id')
      .eq('id', version.template_id)
      .single();
    if (!tpl || tpl.organization_id !== request.orgId) {
      return failPre(request, 'org_mismatch', 'template org does not match request', 403);
    }

    const metadata = ParsedMetadataSchema.parse(version.parsed_metadata);

    // ── 2. Load template profile (optional) ─────────────────────────
    const { data: profileRow } = await admin
      .from('pptx_template_profiles')
      .select('profile_json, status')
      .eq('template_version_id', request.templateVersionId)
      .maybeSingle();

    const profileReady = profileRow?.status === 'ready' || profileRow?.status === 'needs_review';
    if (!profileReady) {
      // Fall back to v1 unless caller insists on a profile.
      if (request.requireProfile) {
        return failPre(
          request,
          'profile_not_ready',
          `template profile status: ${profileRow?.status ?? 'missing'}`,
          422,
        );
      }
      return await fallbackToV1(request);
    }

    const profileParse = TemplateProfileSchema.safeParse(profileRow.profile_json);
    if (!profileParse.success) {
      // Profile JSON is malformed — fall back to v1.
      console.error('[pptx-generate-v2] profile parse failed', profileParse.error.errors);
      if (request.requireProfile) {
        return failPre(request, 'profile_invalid', 'profile_json failed schema validation', 422);
      }
      return await fallbackToV1(request);
    }
    const profile: TemplateProfile = profileParse.data;

    // ── 3. Download template bytes ──────────────────────────────────
    const { data: templateBlob, error: dlErr } = await admin.storage
      .from('pptx-templates')
      .download(version.storage_path);
    if (dlErr || !templateBlob) {
      return failPre(request, 'template_download_failed', dlErr?.message, 500);
    }
    const templateBytes = new Uint8Array(await templateBlob.arrayBuffer());

    // Pre-create generation row (so failures get an audit record).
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
        pipeline_version: 'v2',
        deck_type: request.deckType ?? null,
        source_node_ids: request.sourceNodes ?? null,
        status: 'failed',
        error: 'in_progress',
      })
      .select('id')
      .single();
    generationId = genRow?.id ?? null;

    // ── 4. Assemble ContentBrief ────────────────────────────────────
    const brief = assembleContentBrief({
      templateId: request.templateVersionId,
      prompt: request.prompt,
      audience: request.audience,
      tone: request.tone,
      slideRange: request.slideRange,
      deckType: request.deckType,
      inputs: request.inputs,
      sourceNodes: request.sourceNodes,
      brandFooter: request.brandFooter,
      mustInclude: request.mustInclude,
      mustAvoid: request.mustAvoid,
    });

    // ── 5. Plan ─────────────────────────────────────────────────────
    const planResult = await planNarrative(brief, profile);

    // ── 6. Map (with one validation-driven retry) ───────────────────
    let mapResult = await mapToManifest(planResult.plan, profile);
    let manifest = mapResult.manifest;
    let validation = validateManifest(manifest, profile);

    if (!validation.valid) {
      // Convert the validation errors to QA-style defect feedback for the retry.
      const feedback = validation.errors.map((e) => ({
        slide_position: e.slide_position,
        severity: 'blocker',
        type: 'manifest_validation_error',
        evidence: e.message,
        fix_hint: e.message,
        affected_placeholder: e.placeholder_idx,
      }));
      const retry = await mapToManifest(planResult.plan, profile, feedback);
      mapResult = { manifest: retry.manifest, tokensIn: mapResult.tokensIn + retry.tokensIn, tokensOut: mapResult.tokensOut + retry.tokensOut };
      manifest = retry.manifest;
      validation = validateManifest(manifest, profile);
    }

    if (!validation.valid) {
      return failWith(
        generationId,
        request,
        'manifest_validation_failed_after_retry',
        errorsToFeedback(validation.errors).slice(0, 1000),
        422,
        started,
        planResult,
        mapResult,
        manifest,
      );
    }

    // ── 7. Adapt + Inject ──────────────────────────────────────────
    let deckPlan = manifestToDeckPlan(manifest);
    let build = await buildDeck({
      templateBytes,
      metadata,
      deckPlan,
      images: request.images as PptxImageInput[],
    });

    // ── 8. Post-inject gates (only on first build) ──────────────────
    if (build.slideCount < request.slideRange.min || build.slideCount > request.slideRange.max) {
      return failWith(
        generationId,
        request,
        'slide_count_out_of_range',
        `generated ${build.slideCount}, range [${request.slideRange.min}, ${request.slideRange.max}]`,
        422,
        started,
        planResult,
        mapResult,
        manifest,
      );
    }
    if (build.leftoverPlaceholderHits.length > 0) {
      return failWith(
        generationId,
        request,
        'leftover_placeholders',
        `found: ${build.leftoverPlaceholderHits.slice(0, 5).join(', ')}`,
        422,
        started,
        planResult,
        mapResult,
        manifest,
      );
    }

    try {
      const { unpack } = await import('../_shared/pptx/zip.ts');
      assertPptxShape(unpack(build.bytes));
    } catch (err) {
      return failWith(
        generationId,
        request,
        'invalid_output_shape',
        (err as Error).message,
        500,
        started,
        planResult,
        mapResult,
        manifest,
      );
    }

    // QA loop removed in the Fly.io drop — the visual render→inspect→retry
    // cycle required LibreOffice rendering. Token totals stay simple
    // (no QA tokens) and audit columns are stamped 'skipped'.
    const totalMapTokensIn = mapResult.tokensIn;
    const totalMapTokensOut = mapResult.tokensOut;

    // ── 9. Upload + sign ────────────────────────────────────────────
    // Storage path stays as a UUID for uniqueness; the human-readable
    // filename is delivered via Content-Disposition on the signed URL.
    const outputKey = `${request.orgId}/${request.starExecutionId ?? generationId ?? crypto.randomUUID()}.pptx`;
    const downloadFilename = buildDownloadFilename(request.filenamePattern, request.starName);
    const { error: upErr } = await admin.storage
      .from('pptx-outputs')
      .upload(outputKey, build.bytes, {
        contentType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        upsert: true,
      });
    if (upErr) {
      return failWith(generationId, request, 'output_upload_failed', upErr.message, 500, started, planResult, mapResult, manifest);
    }

    const ttl = request.signedUrlExpirySeconds ?? DEFAULT_SIGNED_URL_TTL;
    const { data: signed, error: signErr } = await admin.storage
      .from('pptx-outputs')
      .createSignedUrl(outputKey, ttl, { download: downloadFilename });
    if (signErr || !signed?.signedUrl) {
      return failWith(generationId, request, 'sign_url_failed', signErr?.message, 500, started, planResult, mapResult, manifest);
    }

    // ── 10. Finalise audit row ──────────────────────────────────────
    const totalTokensIn = planResult.tokensIn + totalMapTokensIn;
    const totalTokensOut = planResult.tokensOut + totalMapTokensOut;

    if (generationId) {
      await admin
        .from('pptx_generations')
        .update({
          deck_plan: deckPlan,
          narrative_plan: planResult.plan,
          slide_manifest: manifest,
          content_brief: brief,
          output_storage_path: outputKey,
          slide_count: build.slideCount,
          generation_ms: Date.now() - started,
          plan_tokens_in: planResult.tokensIn,
          plan_tokens_out: planResult.tokensOut,
          map_tokens_in: totalMapTokensIn,
          map_tokens_out: totalMapTokensOut,
          anthropic_tokens_in: totalTokensIn,
          anthropic_tokens_out: totalTokensOut,
          qa_iterations: 0,
          qa_defect_report: null,
          qa_status: 'skipped',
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
      deckPlan,
      narrativePlan: planResult.plan,
      manifest,
      validationWarnings: validation.warnings,
      qa: { status: 'skipped', iterations: 0 },
      meta: {
        pipelineVersion: 'v2',
        planTokensIn: planResult.tokensIn,
        planTokensOut: planResult.tokensOut,
        mapTokensIn: totalMapTokensIn,
        mapTokensOut: totalMapTokensOut,
        tokensIn: totalTokensIn,
        tokensOut: totalTokensOut,
        generationMs: Date.now() - started,
      },
    });
  } catch (err) {
    return failWith(generationId, request, 'unhandled_error', (err as Error).message, 500, started, null, null, null);
  }
});

// ── helpers ──────────────────────────────────────────────────────────

async function fallbackToV1(request: RequestBody): Promise<Response> {
  // Forward the request to pptx-generate (v1). The v1 endpoint accepts
  // a strict subset of our request schema, so we just project.
  const v1Body = {
    templateVersionId: request.templateVersionId,
    prompt: request.prompt,
    audience: request.audience,
    tone: request.tone,
    slideRange: request.slideRange,
    inputs: request.inputs,
    images: request.images,
    starExecutionId: request.starExecutionId,
    orgId: request.orgId,
    signedUrlExpirySeconds: request.signedUrlExpirySeconds,
  };
  const resp = await fetch(`${supabaseUrl}/functions/v1/pptx-generate`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${supabaseServiceRoleKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(v1Body),
  });
  const respBody = await resp.json().catch(() => ({}));
  return json({
    ...respBody,
    meta: { ...(respBody.meta ?? {}), pipelineVersion: 'v1_fallback' },
  }, resp.status);
}

async function failWith(
  generationId: string | null,
  request: RequestBody | null,
  code: string,
  detail: string | undefined,
  status: number,
  started: number,
  planResult: { plan: unknown; tokensIn: number; tokensOut: number } | null,
  mapResult: { manifest: unknown; tokensIn: number; tokensOut: number } | null,
  manifest: unknown,
): Promise<Response> {
  if (generationId) {
    await admin
      .from('pptx_generations')
      .update({
        narrative_plan: planResult?.plan ?? null,
        slide_manifest: manifest ?? null,
        plan_tokens_in: planResult?.tokensIn ?? null,
        plan_tokens_out: planResult?.tokensOut ?? null,
        map_tokens_in: mapResult?.tokensIn ?? null,
        map_tokens_out: mapResult?.tokensOut ?? null,
        anthropic_tokens_in: (planResult?.tokensIn ?? 0) + (mapResult?.tokensIn ?? 0),
        anthropic_tokens_out: (planResult?.tokensOut ?? 0) + (mapResult?.tokensOut ?? 0),
        generation_ms: Date.now() - started,
        status: 'failed',
        error: `${code}: ${detail ?? ''}`.slice(0, 1000),
      })
      .eq('id', generationId);
  } else if (request) {
    await admin.from('pptx_generations').insert({
      organization_id: request.orgId,
      star_execution_id: request.starExecutionId ?? null,
      template_version_id: request.templateVersionId,
      prompt: request.prompt,
      input_payload: { error_path: 'pre_row' },
      pipeline_version: 'v2',
      status: 'failed',
      error: `${code}: ${detail ?? ''}`.slice(0, 1000),
    }).catch(() => {});
  }
  return new Response(JSON.stringify({ error: code, detail }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function failPre(
  _request: RequestBody | null,
  code: string,
  detail: string | undefined,
  status: number,
): Response {
  return new Response(JSON.stringify({ error: code, detail }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
