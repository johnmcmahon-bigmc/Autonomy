import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.52.0";

// ── star-executor-resume ─────────────────────────────────────────────────────
// Called by heygen-webhook (and future async callbacks) when a long-running
// node completes. Looks up the suspended execution, injects the result into
// node_executions, clears the awaiting_async_node flag, then re-invokes
// star-executor to continue processing from the next DAG level.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const {
      execution_id,
      node_id,
      output,       // The completed async result (video URL, asset URL, etc.)
      rejection_reason, // Optional: set when re-running after HITL rejection
    } = body as {
      execution_id: string;
      node_id: string;
      output: Record<string, unknown>;
      rejection_reason?: string;
    };

    if (!execution_id || !node_id) {
      return new Response(JSON.stringify({ error: "execution_id and node_id are required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // ── 1. Look up the execution to get the star_id ───────────────────────
    const { data: exec, error: execErr } = await supabase
      .from("star_executions")
      .select("star_id, status, awaiting_async_node")
      .eq("id", execution_id)
      .single();

    if (execErr || !exec) {
      return new Response(JSON.stringify({ error: "Execution not found" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Guard: only resume executions that are awaiting_async or awaiting_approval
    const resumable = ["awaiting_async", "awaiting_approval", "running"];
    if (!resumable.includes(exec.status as string)) {
      return new Response(
        JSON.stringify({ message: `Execution status '${exec.status}' is not resumable — skipping.` }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // ── 2. Mark the async node as completed with its result ───────────────
    // We use UPDATE (not UPSERT) because the row was created when the node
    // suspended (status='awaiting_async'), so it always exists here. UPSERT
    // here was silently failing — its INSERT path violates the NOT NULL on
    // node_type (we don't know it without an extra query), and Postgres
    // rejects the INSERT before the ON CONFLICT UPDATE clause runs. Result:
    // the row stayed with whatever heygen-poll-resume's last progress write
    // had set, and the assetUrl never made it into output_snapshot.
    const { error: nodeUpdateErr } = await supabase
      .from("node_executions")
      .update({
        status: "completed",
        output_snapshot: { status: "completed", ...output },
        completed_at: new Date().toISOString(),
      })
      .eq("execution_id", execution_id)
      .eq("node_id", node_id);
    if (nodeUpdateErr) {
      console.error(`[star-executor-resume] failed to update node ${node_id}:`, nodeUpdateErr);
      return new Response(
        JSON.stringify({ error: "Failed to update node status", details: nodeUpdateErr.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // ── 3. Atomically claim the resume — only one resumer wins ───────────
    // Two paths can call into here for the same node: heygen-poll-resume
    // (the polling chain) and heygen-webhook (if the dashboard webhook is
    // configured). If both fire, we must NOT invoke star-executor twice —
    // duplicate downstream side-effects (Teams delivery, etc.).
    // For awaiting_async we claim the transition by requiring
    // awaiting_async_node to still match THIS node — if it's null, another
    // resumer already won. For awaiting_approval/running the unconditional
    // update is preserved (HITL has only one caller).
    if (exec.status === "awaiting_async") {
      const { data: claimedRows } = await supabase
        .from("star_executions")
        .update({
          awaiting_async_node: null,
          status: "running",
        })
        .eq("id", execution_id)
        .eq("awaiting_async_node", node_id)
        .select("id");

      if (!claimedRows || claimedRows.length === 0) {
        console.log(`[star-executor-resume] another resumer already claimed execution ${execution_id} node ${node_id} — skipping star-executor invocation`);
        return new Response(
          JSON.stringify({
            success: true,
            idempotent: true,
            message: "Another resumer already claimed this node",
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    } else {
      await supabase
        .from("star_executions")
        .update({
          awaiting_async_node: null,
          status: "running",
        })
        .eq("id", execution_id);
    }

    // ── 4. Re-invoke star-executor from the node that just completed ──────
    // The executor will use the idempotency cache to skip already-completed
    // nodes and continue from the next DAG level after resume_from_node.
    const resumeRes = await fetch(`${supabaseUrl}/functions/v1/star-executor`, {
      method: "POST",
      headers: {
        // Use service role as auth for internal resume calls
        Authorization: `Bearer ${supabaseKey}`,
        "Content-Type": "application/json",
        "x-supabase-client-platform": "resume",
      },
      body: JSON.stringify({
        star_id: exec.star_id,
        execution_id,
        resume_from_node: node_id,
        rejection_reason: rejection_reason ?? null,
      }),
    });

    if (!resumeRes.ok) {
      const errText = await resumeRes.text();
      console.error("star-executor resume call failed:", errText);
      return new Response(JSON.stringify({ error: "Failed to resume executor", details: errText }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const result = await resumeRes.json();
    return new Response(JSON.stringify({ success: true, ...result }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (err) {
    console.error("star-executor-resume error:", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
