import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.52.0";

// ── star-scheduler ────────────────────────────────────────────────────────────
// Invoked by pg_cron every minute. Finds STAR definitions whose next_run_at
// has elapsed, fires star-executor for each, then advances next_run_at to the
// next matching occurrence of the cron expression.
//
// Cron expression format: 5-field unix cron (minute hour day month weekday)
//   Supports: * (wildcard)  */n (step)  n-m (range)  a,b (list)

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// ── Cron field matcher ────────────────────────────────────────────────────────

function matchesCronField(field: string, value: number, min: number, max: number): boolean {
  if (field === "*") return true;
  for (const part of field.split(",")) {
    if (part.includes("/")) {
      const [rangeStr, stepStr] = part.split("/");
      const step = parseInt(stepStr, 10);
      const start = rangeStr === "*" ? min : parseInt(rangeStr, 10);
      for (let v = start; v <= max; v += step) if (v === value) return true;
    } else if (part.includes("-")) {
      const [from, to] = part.split("-").map(Number);
      if (value >= from && value <= to) return true;
    } else {
      if (parseInt(part, 10) === value) return true;
    }
  }
  return false;
}

function isCronDueAt(expr: string, date: Date): boolean {
  const [minute, hour, dom, month, dow] = expr.trim().split(/\s+/);
  if (!minute) return false; // invalid expression
  return (
    matchesCronField(minute, date.getUTCMinutes(), 0, 59) &&
    matchesCronField(hour,   date.getUTCHours(),   0, 23) &&
    matchesCronField(dom,    date.getUTCDate(),     1, 31) &&
    matchesCronField(month,  date.getUTCMonth() + 1, 1, 12) &&
    matchesCronField(dow,    date.getUTCDay(),      0, 6)
  );
}

// Scan forward minute-by-minute from `after` to find the next matching time.
// Searches up to 366 days to handle rare expressions (e.g. Feb 29).
function nextCronDate(expr: string, after: Date): Date | null {
  const candidate = new Date(after);
  candidate.setUTCSeconds(0, 0);
  candidate.setUTCMinutes(candidate.getUTCMinutes() + 1); // start from next minute

  const limit = new Date(candidate.getTime() + 366 * 24 * 60 * 60 * 1000);
  while (candidate <= limit) {
    if (isCronDueAt(expr, candidate)) return new Date(candidate);
    candidate.setUTCMinutes(candidate.getUTCMinutes() + 1);
  }
  return null;
}

// ── Main handler ──────────────────────────────────────────────────────────────

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const now = new Date();

    // 1. Find all enabled schedule-triggered stars that are due
    const { data: dueStars, error: fetchErr } = await supabase
      .from("star_definitions")
      .select("id, name, trigger_config, next_run_at")
      .eq("trigger_type", "schedule")
      .eq("enabled", true)
      .lte("next_run_at", now.toISOString())
      .not("next_run_at", "is", null);

    if (fetchErr) throw fetchErr;

    if (!dueStars?.length) {
      return new Response(JSON.stringify({ fired: 0, message: "No stars due" }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const fired: string[] = [];
    const errors: Array<{ starId: string; error: string }> = [];

    await Promise.allSettled(
      dueStars.map(async (star) => {
        try {
          // 2. Verify the cron expression actually matches the current minute.
          // Defense-in-depth: even if next_run_at was incorrectly primed (e.g.
          // by a legacy db trigger or a race), we only fire when the cron
          // expression legitimately matches NOW. Otherwise we just advance
          // next_run_at to the next matching occurrence and skip firing —
          // this guarantees agents never run "just because they were saved."
          const config = (star.trigger_config ?? {}) as Record<string, unknown>;
          const cronExpr = (config.cron as string | undefined) ?? (config.schedule as string | undefined);

          if (!cronExpr) {
            // No valid cron expression — clear next_run_at to stop further firing
            await supabase
              .from("star_definitions")
              .update({ next_run_at: null })
              .eq("id", star.id);
            return;
          }

          if (!isCronDueAt(cronExpr, now)) {
            // Cron expression doesn't match current minute — advance without firing.
            const nextRun = nextCronDate(cronExpr, now);
            await supabase
              .from("star_definitions")
              .update({ next_run_at: nextRun ? nextRun.toISOString() : null })
              .eq("id", star.id);
            return;
          }

          // 3. Invoke star-executor for this star
          const execRes = await fetch(`${supabaseUrl}/functions/v1/star-executor`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${supabaseKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ star_id: star.id }),
          });

          if (!execRes.ok) {
            const errText = await execRes.text();
            throw new Error(`star-executor responded ${execRes.status}: ${errText}`);
          }

          fired.push(star.id);
          console.log(`Fired star ${star.id} (${star.name})`);

          // 4. Advance next_run_at to the next matching cron occurrence
          const nextRun = nextCronDate(cronExpr, now);
          await supabase
            .from("star_definitions")
            .update({ next_run_at: nextRun ? nextRun.toISOString() : null })
            .eq("id", star.id);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error(`Failed to fire star ${star.id}:`, msg);
          errors.push({ starId: star.id, error: msg });
        }
      }),
    );

    return new Response(
      JSON.stringify({ fired: fired.length, firedIds: fired, errors }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );

  } catch (err) {
    console.error("star-scheduler error:", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
