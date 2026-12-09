// ─────────────────────────────────────────────────────────────────────────────
// icp-fit-engine-recompute
//
// Recomputes the rolled-up scores for an ICP Fit Engine and bumps last_refreshed.
//
// What it recomputes:
//   • overall_score   = sum of dimension current_score across the latest model
//   • confidence_score = weighted avg of section confidence by impact_on_fit_score
//   • completeness_score = avg of section completeness
//   • health_score    = avg(confidence, completeness, marketFit)
//   • signals/sources counters from the live tables
//   • last_refreshed  = now()
//
// Inputs:  { product_id: string }
// Returns: { engine: <denormalised JSONB matching ICPFitEngine type> }
//
// Auth: requires a Bearer JWT; the recompute itself runs via service role so it
// can touch every child row, but we still verify the caller is a workspace
// member before doing anything.
// ─────────────────────────────────────────────────────────────────────────────

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return json({ error: 'Unauthorized' }, 401);
    }

    const authClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authErr } = await authClient.auth.getUser();
    if (authErr || !user) return json({ error: 'Unauthorized' }, 401);

    const body = await req.json().catch(() => ({}));
    const productId = body?.product_id;
    if (!productId || typeof productId !== 'string') {
      return json({ error: 'product_id is required' }, 400);
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

    // Workspace check: caller must be on a team that owns this product.
    const { data: prod, error: prodErr } = await admin
      .from('products')
      .select('id, portfolio_id, portfolios(team_id, team_members(user_id))')
      .eq('id', productId)
      .maybeSingle();
    if (prodErr || !prod) return json({ error: 'Product not found' }, 404);

    const memberIds = ((prod as any).portfolios?.team_members ?? []).map((m: any) => m.user_id);
    if (!memberIds.includes(user.id)) return json({ error: 'Forbidden' }, 403);

    // Find the latest engine for the product.
    const { data: engine } = await admin
      .from('icp_fit_engines')
      .select('id')
      .eq('product_id', productId)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!engine?.id) return json({ error: 'No ICP Fit Engine exists for this product' }, 404);

    const icpId = engine.id;

    // Pull live aggregates.
    const [{ data: sections }, { data: model }, { data: sources }, { data: items }, { data: agents }] =
      await Promise.all([
        admin.from('icp_sections').select('confidence, completeness, impact_on_fit_score').eq('icp_id', icpId),
        admin.from('icp_scoring_models').select('id, version').eq('icp_id', icpId).order('last_recalculated', { ascending: false }).limit(1).maybeSingle(),
        admin.from('icp_evidence_sources').select('id, record_count').eq('icp_id', icpId),
        admin.from('icp_evidence_items').select('id').eq('icp_id', icpId),
        admin.from('icp_powered_agents').select('id').eq('icp_id', icpId).eq('status', 'active'),
      ]);

    let overallScore = 0;
    if (model?.id) {
      const { data: dims } = await admin
        .from('icp_scoring_dimensions')
        .select('current_score')
        .eq('scoring_model_id', model.id);
      overallScore = (dims ?? []).reduce((acc, d: any) => acc + Number(d.current_score ?? 0), 0);
      // Round to 2dp.
      overallScore = Math.round(overallScore * 100) / 100;
    }

    // Weighted-by-impact confidence; falls back to plain mean if all impacts are 0.
    const totalImpact = (sections ?? []).reduce((acc, s: any) => acc + Number(s.impact_on_fit_score ?? 0), 0);
    const confidence = (sections ?? []).length === 0
      ? 0
      : totalImpact > 0
        ? (sections as any[]).reduce((acc, s) => acc + Number(s.confidence) * Number(s.impact_on_fit_score), 0) / totalImpact
        : (sections as any[]).reduce((acc, s) => acc + Number(s.confidence), 0) / (sections as any[]).length;

    const completeness = (sections ?? []).length === 0
      ? 0
      : (sections as any[]).reduce((acc, s) => acc + Number(s.completeness), 0) / (sections as any[]).length;

    const marketFit = clamp01(overallScore / 100);
    const health = clamp01((confidence + completeness + marketFit) / 3);

    const sourcesActive = (sources ?? []).length;
    const signalsTracked = (sources ?? []).reduce((acc, s: any) => acc + Number(s.record_count ?? 0), 0)
      + (items ?? []).length;
    const agentsPowered = (agents ?? []).length;

    // Update both the engine and the scoring model.
    const updates: Record<string, unknown> = {
      confidence_score: round3(confidence),
      completeness_score: round3(completeness),
      market_fit_score: round3(marketFit),
      health_score: round3(health),
      sources_active: sourcesActive,
      signals_tracked: signalsTracked,
      agents_powered: agentsPowered,
      last_refreshed: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    await admin.from('icp_fit_engines').update(updates).eq('id', icpId);

    if (model?.id) {
      await admin
        .from('icp_scoring_models')
        .update({ overall_score: overallScore, last_recalculated: new Date().toISOString() })
        .eq('id', model.id);
    }

    // Return the fresh snapshot via the RPC (it gates by the user's clerk id;
    // we run it on the auth client so RLS still applies).
    const { data: snapshot, error: snapErr } = await authClient.rpc('get_icp_fit_engine_for_product', {
      p_product_id: productId,
    });
    if (snapErr) {
      console.error('Snapshot fetch after recompute failed:', snapErr);
      return json({ engine: null, error: snapErr.message }, 500);
    }

    return json({ engine: snapshot });
  } catch (err) {
    console.error('icp-fit-engine-recompute error:', err);
    return json({ error: (err as Error).message ?? 'Internal error' }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function clamp01(n: number) {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function round3(n: number) {
  return Math.round(n * 1000) / 1000;
}
