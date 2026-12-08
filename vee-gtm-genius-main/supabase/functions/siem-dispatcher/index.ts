// ─────────────────────────────────────────────────────────────────────────
// RBAC Phase K — SIEM dispatcher
//
// Cron-invoked worker that drains `siem_export_outbox` and POSTs each
// row to the configured endpoint with an HMAC-SHA256 signature.
//
// Contract with the customer endpoint:
//   - Request: POST {endpoint_url}, body is the formatted event JSON
//     (format determined by config.format).
//   - Headers:
//       Content-Type: application/json
//       X-Vee-Signature: v1=<hex hmac-sha256 of "{ts}.{body}">
//       X-Vee-Timestamp: <ISO-8601 ts>
//       X-Vee-Event-Type: audit
//       X-Vee-Delivery-Id: <outbox row id>
//   - Success = 2xx.
//   - Any other status (or timeout / network error) counts as failure
//     and the row is retried via exponential backoff (see migration).
//
// Scheduling:
//   This function is designed to be invoked by a Supabase scheduled
//   function / pg_cron every 30–60s. Each invocation claims up to 50
//   rows (SKIP LOCKED), POSTs them, and acks/nacks each. Concurrent
//   invocations are safe.
//
// No auth header is required from the caller because this is meant to
// be cron-only. If you want to hand-trigger it, go through the function
// invoke with your service-role key, or wire a scheduled invocation in
// the Supabase dashboard.
// ─────────────────────────────────────────────────────────────────────────
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(supabaseUrl, supabaseServiceRoleKey);

// Lightweight in-memory cache of (endpoint_url, format) per config id
// inside a single invocation. Secrets are fetched fresh per POST to
// keep the edge-fn memory clean.
type ConfigLite = { endpoint_url: string; format: 'splunk_hec' | 'generic_json' | 'datadog' };

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function formatPayload(fmt: ConfigLite['format'], payload: Record<string, unknown>) {
  switch (fmt) {
    case 'splunk_hec':
      return { event: payload, sourcetype: 'vee:audit' };
    case 'datadog':
      return {
        ddsource: 'vee',
        service: 'vee-audit',
        message: JSON.stringify(payload),
        ...payload,
      };
    case 'generic_json':
    default:
      return payload;
  }
}

async function deliverOne(row: {
  id: string;
  config_id: string;
  payload: Record<string, unknown>;
  claim_token: string;
}): Promise<{ ok: boolean; error?: string }> {
  const { data: cfg, error: cfgErr } = await admin
    .from('siem_export_configs')
    .select('endpoint_url, format, is_active')
    .eq('id', row.config_id)
    .maybeSingle();
  if (cfgErr || !cfg) {
    return { ok: false, error: cfgErr?.message ?? 'config missing' };
  }
  if (!cfg.is_active) {
    // Config paused — mark delivered to drain the backlog cleanly.
    // (The operator paused it deliberately; no need to pile up retries.)
    return { ok: true };
  }

  const { data: secret, error: secretErr } = await admin.rpc('get_siem_config_secret', {
    p_id: row.config_id,
  });
  if (secretErr || !secret) {
    return { ok: false, error: secretErr?.message ?? 'no signing secret' };
  }

  const body = JSON.stringify(formatPayload(cfg.format, row.payload));
  const ts = new Date().toISOString();
  const signature = await hmacSha256Hex(secret as string, `${ts}.${body}`);

  try {
    const res = await fetch(cfg.endpoint_url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Vee-Signature': `v1=${signature}`,
        'X-Vee-Timestamp': ts,
        'X-Vee-Event-Type': 'audit',
        'X-Vee-Delivery-Id': row.id,
      },
      body,
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return { ok: false, error: `HTTP ${res.status}: ${text.slice(0, 300)}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: (err as Error).message ?? 'network error' };
  }
}

serve(async (_req) => {
  try {
    const batchLimit = Number(Deno.env.get('SIEM_BATCH_LIMIT') ?? '50');
    const { data: claimed, error: claimErr } = await admin.rpc('claim_siem_outbox_batch', {
      p_limit: batchLimit,
    });
    if (claimErr) {
      console.error('[siem-dispatcher] claim failed:', claimErr);
      return new Response(JSON.stringify({ error: claimErr.message }), { status: 500 });
    }

    const rows = (claimed ?? []) as Array<{
      id: string;
      config_id: string;
      organization_id: string;
      audit_log_id: string;
      payload: Record<string, unknown>;
      attempts: number;
      claim_token: string;
    }>;

    if (rows.length === 0) {
      return new Response(JSON.stringify({ claimed: 0 }), { status: 200 });
    }

    let delivered = 0;
    let failed = 0;

    // Dispatch in parallel but bounded to 10 concurrent fetches to
    // avoid hammering a slow endpoint.
    const CONCURRENCY = 10;
    for (let i = 0; i < rows.length; i += CONCURRENCY) {
      const chunk = rows.slice(i, i + CONCURRENCY);
      const results = await Promise.all(chunk.map(async (row) => {
        const r = await deliverOne(row);
        if (r.ok) {
          await admin.rpc('ack_siem_outbox', { p_id: row.id, p_token: row.claim_token });
          return { ok: true };
        } else {
          await admin.rpc('nack_siem_outbox', {
            p_id: row.id,
            p_token: row.claim_token,
            p_error: r.error ?? 'unknown',
          });
          return { ok: false };
        }
      }));
      for (const r of results) (r.ok ? delivered++ : failed++);
    }

    return new Response(
      JSON.stringify({ claimed: rows.length, delivered, failed }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    console.error('[siem-dispatcher] error:', err);
    return new Response(
      JSON.stringify({ error: (err as Error).message ?? 'Unexpected error' }),
      { status: 500 },
    );
  }
});
