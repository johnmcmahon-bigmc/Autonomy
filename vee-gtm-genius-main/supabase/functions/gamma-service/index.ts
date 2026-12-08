import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.52.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const GAMMA_API_BASE = "https://api.gamma.app/v1";
const DEFAULT_TEMPLATE_ID = "professional-dark"; // "Professional Dark" to match Vee aesthetic
const POLL_INTERVAL_MS = 3000;
const POLL_MAX_ATTEMPTS = 20; // 60 seconds total

/**
 * Poll Gamma GET /v1/gammas/{id} until status is 'completed' or we time out.
 */
async function pollGammaUntilReady(
  gammaId: string,
  apiKey: string,
): Promise<{ url: string; thumbnailUrl: string } | null> {
  for (let attempt = 0; attempt < POLL_MAX_ATTEMPTS; attempt++) {
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));

    const res = await fetch(`${GAMMA_API_BASE}/gammas/${gammaId}`, {
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    });

    if (!res.ok) {
      console.error(`Gamma poll error (${res.status}):`, await res.text());
      return null;
    }

    const data = await res.json();
    if (data.status === "completed" || data.url) {
      return {
        url: data.url ?? data.sharing_link ?? "",
        thumbnailUrl: data.thumbnail_url ?? data.cover_url ?? "",
      };
    }

    if (data.status === "failed") {
      console.error("Gamma generation failed:", data);
      return null;
    }
  }

  console.warn("Gamma polling timed out after", POLL_MAX_ATTEMPTS, "attempts");
  return null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify JWT authentication
    const _authHeader = req.headers.get('Authorization');
    if (!_authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const _authClient = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', { global: { headers: { Authorization: _authHeader! } } });
    const { data: { user: _user }, error: _authErr } = await _authClient.auth.getUser();
    if (_authErr || !_user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const {
      product_id,
      star_id,
      title,
      source_content,
      template_id,
      organization_id,
      notify_user_id,
    } = await req.json();

    if (!product_id || !source_content || !title) {
      return new Response(
        JSON.stringify({ error: "product_id, title, and source_content are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // 1. Retrieve Gamma API key from integrations
    const { data: integration, error: intErr } = await supabase
      .from("integrations")
      .select("access_token")
      .eq("product_id", product_id)
      .eq("integration_type", "gamma")
      .maybeSingle();

    if (intErr || !integration?.access_token) {
      return new Response(
        JSON.stringify({ error: "Gamma integration not configured. Add your Gamma API key in Settings > Integrations." }),
        { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const gammaApiKey = integration.access_token;
    const resolvedTemplateId = template_id ?? DEFAULT_TEMPLATE_ID;

    // 2. Call Gamma POST /v1/create-from-content
    const createRes = await fetch(`${GAMMA_API_BASE}/create-from-content`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${gammaApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        title,
        source_content,
        template_id: resolvedTemplateId,
        generate: true,
      }),
    });

    if (!createRes.ok) {
      const errText = await createRes.text();
      console.error(`Gamma create error (${createRes.status}):`, errText);
      return new Response(
        JSON.stringify({ error: `Gamma API error: ${createRes.status}`, details: errText }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const createData = await createRes.json();
    const gammaId: string = createData.id ?? createData.gamma_id;

    if (!gammaId) {
      return new Response(
        JSON.stringify({ error: "Gamma did not return a presentation ID", raw: createData }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // 3. Poll for completion
    const result = await pollGammaUntilReady(gammaId, gammaApiKey);

    const gammaUrl = result?.url ?? createData.url ?? null;
    const thumbnailUrl = result?.thumbnailUrl ?? createData.thumbnail_url ?? null;

    // 4. Archive to enablement_assets as type 'presentation'
    const { data: asset, error: assetErr } = await supabase
      .from("enablement_assets")
      .insert({
        organization_id,
        title,
        file_type: "presentation",
        file_url: gammaUrl,
        gamma_id: gammaId,
        gamma_url: gammaUrl,
        thumbnail_url: thumbnailUrl,
        source_star_id: star_id ?? null,
        is_active: true,
        view_count: 0,
        download_count: 0,
        metadata: {
          template_id: resolvedTemplateId,
          generated_at: new Date().toISOString(),
          source: "gamma_star_agent",
        },
        tags: ["gamma", "ai-generated", "presentation"],
      })
      .select("id")
      .single();

    if (assetErr) {
      console.error("Failed to archive Gamma asset:", assetErr);
      // Non-fatal — still return the Gamma URL
    }

    // 5. Send Slack/Teams notification if requested
    if (notify_user_id && gammaUrl) {
      try {
        await supabase.functions.invoke("slack-messaging", {
          body: {
            operation: "send_dm",
            product_id,
            slack_user_id: notify_user_id,
            message: `🎯 *Strategic deck ready:* "${title}"\nVee has generated a board-ready presentation via Gamma.\n<${gammaUrl}|View Presentation →>`,
          },
        });
      } catch (notifyErr) {
        console.warn("Slack notification failed (non-fatal):", notifyErr);
      }
    }

    return new Response(
      JSON.stringify({
        gamma_id: gammaId,
        gamma_url: gammaUrl,
        thumbnail_url: thumbnailUrl,
        asset_id: asset?.id ?? null,
        status: gammaUrl ? "completed" : "generating",
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("gamma-service error:", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
