/**
 * heygen-poll-resume — polls HeyGen video status and resumes the STAR DAG
 *
 * HeyGen's v2 API does NOT support per-request callback_url. Webhooks only
 * work if the user manually configures a callback URL in the HeyGen dashboard.
 * This function acts as a reliable fallback: the star-executor fires it after
 * submitting a video, and it polls HeyGen until the video completes (or fails),
 * then calls star-executor-resume to continue the DAG.
 *
 * Each invocation waits `delay_ms` (default 30s), checks the status, and if
 * still processing, fires another invocation of itself (attempt + 1). This
 * chains up to `max_attempts` (default 20 = ~10 minutes of polling).
 *
 * Two invocation modes:
 *
 * 1. **Normal chain** — full body { execution_id, node_id, video_id, attempt }.
 *    Used by star-executor and self-chained polls.
 *
 * 2. **Self-recovery** — body { execution_id } only. Used to manually unstick
 *    a flow whose poll chain died (e.g. transient network blip on a fire-and-
 *    forget fetch). Looks up the awaiting_async HeyGen node from the DB,
 *    extracts video_id from input_snapshot, and resumes polling at attempt 1.
 *
 * The chain uses EdgeRuntime.waitUntil() to keep the next-poll fetch alive
 * past the response — without it, Deno Deploy may kill the orphan promise
 * when the isolate is recycled, breaking the chain mid-way.
 */
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// EdgeRuntime is provided by Supabase Edge Runtime. It's not in Deno's stdlib
// types, so we declare it loosely.
declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined;
function keepAlive(p: Promise<unknown>): void {
  if (typeof EdgeRuntime !== "undefined" && EdgeRuntime.waitUntil) {
    EdgeRuntime.waitUntil(p);
  } else {
    // Fallback: void await — best effort. Local dev / non-Supabase runtimes.
    p.catch((err) => console.error("[heygen-poll-resume] keepAlive promise rejected:", err));
  }
}

// Call star-executor-resume and surface the response so we can detect
// silent failures (the previous implementation only logged the status,
// causing flows to get stuck without an obvious failure trail).
async function callResume(
  supabaseUrl: string,
  supabaseKey: string,
  execution_id: string,
  node_id: string,
  output: Record<string, unknown>,
): Promise<{ ok: boolean; status: number; body: string }> {
  try {
    const res = await fetch(`${supabaseUrl}/functions/v1/star-executor-resume`, {
      method: "POST",
      headers: { Authorization: `Bearer ${supabaseKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ execution_id, node_id, output }),
    });
    const body = await res.text();
    console.log(`[heygen-poll-resume] resume response: ${res.status} ${body.slice(0, 200)}`);
    return { ok: res.ok, status: res.status, body };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[heygen-poll-resume] resume fetch threw: ${msg}`);
    return { ok: false, status: 0, body: msg };
  }
}

// On resume failure, fire one self-recovery retry. Bounded by
// resume_retry_count so a persistent failure can't loop forever.
function scheduleRetryIfPossible(
  supabaseUrl: string,
  supabaseKey: string,
  execution_id: string,
  resume_retry_count: number,
): void {
  if (resume_retry_count >= 1) {
    console.error(
      `[heygen-poll-resume] resume retry budget exhausted for execution ${execution_id} ` +
      `(retry_count=${resume_retry_count}). Manual recovery required.`,
    );
    return;
  }
  console.error(
    `[heygen-poll-resume] resume failed for execution ${execution_id} — scheduling self-recovery retry`,
  );
  const retry = fetch(`${supabaseUrl}/functions/v1/heygen-poll-resume`, {
    method: "POST",
    headers: { Authorization: `Bearer ${supabaseKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ execution_id, resume_retry_count: resume_retry_count + 1 }),
  })
    .then((r) => r.text().then((b) => console.log(`[heygen-poll-resume] retry self-recovery fired: HTTP ${r.status} ${b.slice(0, 200)}`)))
    .catch((err) => console.error("[heygen-poll-resume] FAILED to fire retry self-recovery:", err));
  keepAlive(retry);
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const heygenApiKey = Deno.env.get("HEYGEN_API_KEY") ?? "";
  const supabase = createClient(supabaseUrl, supabaseKey);

  try {
    const body = await req.json();
    let {
      execution_id,
      node_id,
      video_id,
      attempt = 1,
      max_attempts = 60,
      delay_ms = 30_000,
      resume_retry_count = 0,
    } = body as {
      execution_id: string;
      node_id?: string;
      video_id?: string;
      attempt?: number;
      max_attempts?: number;
      delay_ms?: number;
      resume_retry_count?: number;
    };

    if (!execution_id) {
      return new Response(
        JSON.stringify({ error: "execution_id is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Self-recovery mode: only execution_id provided. Look up the
    // awaiting_async HeyGen node and its video_id from the DB.
    if (!node_id || !video_id) {
      console.log(`[heygen-poll-resume] self-recovery: looking up node + video for execution ${execution_id}`);
      const { data: nodeRow, error: nodeErr } = await supabase
        .from("node_executions")
        .select("node_id, input_snapshot")
        .eq("execution_id", execution_id)
        .eq("status", "awaiting_async")
        .eq("node_type", "assetNode")
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (nodeErr || !nodeRow) {
        return new Response(
          JSON.stringify({
            error: "No awaiting_async assetNode found for this execution",
            details: nodeErr?.message,
          }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      node_id = nodeRow.node_id;
      const inSnap = nodeRow.input_snapshot as Record<string, unknown> | null;
      video_id = (inSnap?.heygen_video_id as string | undefined)
        ?? ((inSnap?.nodeConfig as Record<string, unknown> | undefined)?.heygen_video_id as string | undefined);
      if (!video_id) {
        return new Response(
          JSON.stringify({
            error: "Found awaiting_async node but no heygen_video_id in input_snapshot",
            node_id,
          }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      console.log(`[heygen-poll-resume] self-recovery: found node_id=${node_id}, video_id=${video_id}`);
      // For recovery polls we go FAST — assume the video is already done
      // (that's usually why we're recovering). Skip the delay on attempt 1.
      delay_ms = 0;
    }

    console.log(`[heygen-poll-resume] attempt ${attempt}/${max_attempts} for video ${video_id} (execution: ${execution_id})`);

    // Wait before checking (gives HeyGen time to render)
    const actualDelay = Math.min(delay_ms, 55_000); // cap at 55s to stay within function timeout
    if (actualDelay > 0) {
      await new Promise((resolve) => setTimeout(resolve, actualDelay));
    }

    // Check HeyGen video status
    const statusRes = await fetch(
      `https://api.heygen.com/v1/video_status.get?video_id=${video_id}`,
      { headers: { "X-Api-Key": heygenApiKey } },
    );
    const statusData = await statusRes.json();
    const videoStatus = statusData?.data?.status;
    const videoUrl = statusData?.data?.video_url ?? null;
    const thumbnailUrl = statusData?.data?.thumbnail_url ?? null;
    const videoError = statusData?.data?.error ?? null;

    console.log(`[heygen-poll-resume] video ${video_id} status: ${videoStatus}, video_url: ${videoUrl ? "present" : "null"}`);

    // Persist poll progress to the node_executions row so the UI can show
    // "Polling HeyGen — attempt N/M" instead of a static "Suspended".
    // CRITICAL: only write progress when the video is NOT in a final state.
    // star-executor-resume is the sole writer of the final {status,assetUrl,…}
    // snapshot — writing a polling-shape JSON here on the completion attempt
    // races with that write and, if the resume call fails downstream, leaves
    // the row stuck with a "completed but no assetUrl" snapshot.
    const isTerminalAttempt = attempt >= max_attempts;
    const isFinalStatus = videoStatus === "completed" || videoStatus === "failed";
    if (!isFinalStatus) {
      await supabase
        .from("node_executions")
        .update({
          output_snapshot: {
            polling: !isTerminalAttempt,
            attempt,
            max_attempts,
            video_status: videoStatus,
            video_id,
            last_polled_at: new Date().toISOString(),
            ...(isTerminalAttempt
              ? { timeout: true, recovery_hint: "POST /functions/v1/heygen-poll-resume {execution_id} to retry" }
              : {}),
          },
        })
        .eq("execution_id", execution_id)
        .eq("node_id", node_id);
    }

    if (videoStatus === "completed") {
      // Video is ready — resume the DAG
      console.log(`[heygen-poll-resume] video completed, triggering star-executor-resume`);
      const resumeOutput = {
        status: "completed",
        assetType: "video",
        assetUrl: videoUrl,
        thumbnail_url: thumbnailUrl,
        heygen_video_id: video_id,
      };
      const resumed = await callResume(supabaseUrl, supabaseKey, execution_id, node_id, resumeOutput);
      if (!resumed.ok) {
        scheduleRetryIfPossible(supabaseUrl, supabaseKey, execution_id, resume_retry_count);
        return new Response(
          JSON.stringify({
            status: "resume_failed",
            attempt,
            video_url: videoUrl,
            resume_status: resumed.status,
            resume_body: resumed.body.slice(0, 500),
            retry_scheduled: resume_retry_count < 1,
          }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({ status: "resumed", video_url: videoUrl, attempt }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (videoStatus === "failed") {
      console.error(`[heygen-poll-resume] video FAILED: ${videoError}`);
      const resumeOutput = {
        status: "failed",
        assetType: "video",
        assetUrl: null,
        heygen_video_id: video_id,
        error: videoError,
      };
      const resumed = await callResume(supabaseUrl, supabaseKey, execution_id, node_id, resumeOutput);
      if (!resumed.ok) {
        scheduleRetryIfPossible(supabaseUrl, supabaseKey, execution_id, resume_retry_count);
        return new Response(
          JSON.stringify({
            status: "resume_failed",
            attempt,
            error: videoError,
            resume_status: resumed.status,
            resume_body: resumed.body.slice(0, 500),
            retry_scheduled: resume_retry_count < 1,
          }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({ status: "failed", error: videoError, attempt }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Still processing — schedule the next poll
    if (attempt < max_attempts) {
      console.log(`[heygen-poll-resume] still processing, scheduling attempt ${attempt + 1}`);
      // Use EdgeRuntime.waitUntil to keep the next-poll fetch alive past
      // this function's response. Without it, Deno Deploy may kill the
      // orphan promise when the isolate recycles, breaking the chain.
      const nextPoll = fetch(`${supabaseUrl}/functions/v1/heygen-poll-resume`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${supabaseKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          execution_id,
          node_id,
          video_id,
          attempt: attempt + 1,
          max_attempts,
          delay_ms: 30_000, // restore default delay for chained polls
        }),
      })
        .then((r) => r.text().then((b) => console.log(`[heygen-poll-resume] next poll fired (attempt ${attempt + 1}): HTTP ${r.status} ${b.slice(0, 200)}`)))
        .catch((err) => console.error("[heygen-poll-resume] FAILED to schedule next poll:", err));
      keepAlive(nextPoll);

      return new Response(
        JSON.stringify({ status: "polling", video_status: videoStatus, attempt, next_attempt: attempt + 1 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Max attempts reached. The video may still complete after we give
    // up — log the recovery path so admins/devs can pick it up via the
    // self-recovery endpoint without re-running the whole flow (which
    // would burn another HeyGen credit).
    console.warn(
      `[heygen-poll-resume] timeout: max_attempts=${max_attempts} reached for video ${video_id} ` +
      `(execution ${execution_id}, last status: ${videoStatus}). ` +
      `To recover: POST /functions/v1/heygen-poll-resume {"execution_id":"${execution_id}"}`,
    );
    return new Response(
      JSON.stringify({
        status: "timeout",
        attempt,
        video_status: videoStatus,
        recovery_hint: `POST /functions/v1/heygen-poll-resume with body {"execution_id":"${execution_id}"} to retry`,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("[heygen-poll-resume] error:", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
