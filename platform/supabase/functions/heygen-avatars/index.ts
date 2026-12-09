import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24h

type Avatar = { id: string; name: string; thumbnailUrl: string };

async function fetchAvatarsFromHeyGen(apiKey: string): Promise<Avatar[]> {
  const response = await fetch('https://api.heygen.com/v2/avatars', {
    method: 'GET',
    headers: { 'X-Api-Key': apiKey, 'Content-Type': 'application/json' },
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`HeyGen API error: ${response.status} ${response.statusText} - ${text}`);
  }
  const data = await response.json();
  return (data.data?.avatars ?? []).map((avatar: any) => ({
    id: avatar.avatar_id,
    name: avatar.avatar_name,
    thumbnailUrl: avatar.preview_image_url || avatar.avatar_image,
  }));
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const heygenApiKey = Deno.env.get('HEYGEN_API_KEY');
    if (!heygenApiKey) throw new Error('HeyGen API key not configured');

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const supabase = supabaseUrl && serviceKey ? createClient(supabaseUrl, serviceKey) : null;

    let body: any = {};
    try { body = await req.json(); } catch { /* no body */ }
    const url = new URL(req.url);
    const launchId = body.launchId || url.searchParams.get('launch_id') || undefined;
    let organizationId = body.organizationId || url.searchParams.get('organization_id') || undefined;
    const unfiltered = Boolean(body.unfiltered || url.searchParams.get('unfiltered'));
    const limit = Number(body.limit ?? url.searchParams.get('limit') ?? 0) || 0;
    const search = String(body.search ?? url.searchParams.get('search') ?? '').trim().toLowerCase();
    const force = Boolean(body.refresh || url.searchParams.get('refresh'));

    // ── 1. Get avatars from cache (or fetch + populate cache) ──────────
    let avatars: Avatar[] = [];
    let cacheStatus: 'hit' | 'miss' | 'stale' | 'disabled' = 'disabled';

    if (supabase && !force) {
      const { data: cacheRow } = await supabase
        .from('heygen_avatar_cache')
        .select('avatars, cached_at')
        .eq('id', 1)
        .maybeSingle();
      if (cacheRow?.avatars && cacheRow.cached_at) {
        const ageMs = Date.now() - new Date(cacheRow.cached_at as string).getTime();
        if (ageMs < CACHE_TTL_MS) {
          avatars = cacheRow.avatars as Avatar[];
          cacheStatus = 'hit';
        } else {
          cacheStatus = 'stale';
        }
      } else {
        cacheStatus = 'miss';
      }
    }

    if (avatars.length === 0) {
      avatars = await fetchAvatarsFromHeyGen(heygenApiKey);
      if (supabase) {
        await supabase
          .from('heygen_avatar_cache')
          .upsert({ id: 1, avatars, cached_at: new Date().toISOString() });
      }
    }
    console.log(`[heygen-avatars] cache: ${cacheStatus}, total: ${avatars.length}, limit: ${limit}, search: "${search}"`);

    // ── 2. Skip per-org filtering if requested ─────────────────────────
    let filtered = avatars;
    if (!unfiltered && supabase) {
      try {
        // Resolve organization from launch if provided
        if (!organizationId && launchId) {
          const { data: launchRow } = await supabase.from('launches').select('product_id').eq('id', launchId).maybeSingle();
          if (launchRow?.product_id) {
            const { data: productRow } = await supabase.from('products').select('portfolio_id').eq('id', launchRow.product_id).maybeSingle();
            if (productRow?.portfolio_id) {
              const { data: portfolioRow } = await supabase.from('portfolios').select('team_id').eq('id', productRow.portfolio_id).maybeSingle();
              if (portfolioRow?.team_id) {
                const { data: teamRow } = await supabase.from('teams').select('organization_id').eq('id', portfolioRow.team_id).maybeSingle();
                organizationId = teamRow?.organization_id || organizationId;
              }
            }
          }
        }

        // Apply allowlist
        if (organizationId) {
          const { data: settings } = await supabase
            .from('heygen_org_settings')
            .select('allowed_avatar_ids')
            .eq('organization_id', organizationId)
            .maybeSingle();
          const allow = settings?.allowed_avatar_ids as string[] | null | undefined;
          if (allow && allow.length > 0) {
            filtered = avatars.filter((a) => allow.includes(a.id));
          }
        }
      } catch (e) {
        console.warn('Avatar org filtering skipped due to error:', e);
      }
    }

    // ── 3. Search filter (case-insensitive name match) ─────────────────
    if (search) {
      filtered = filtered.filter((a) => a.name.toLowerCase().includes(search));
    }

    // ── 4. Limit slice ─────────────────────────────────────────────────
    const total = filtered.length;
    if (limit > 0 && filtered.length > limit) {
      filtered = filtered.slice(0, limit);
    }

    return new Response(
      JSON.stringify({ avatars: filtered, total, cache: cacheStatus }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (error: any) {
    console.error('Error fetching HeyGen avatars:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
