// ─────────────────────────────────────────────────────────────────────────
// RBAC Phase K — manage SIEM export configurations
//
// Actions (dispatched via `action` in the body):
//
//   { action: 'list',   organization_id }
//   { action: 'upsert', organization_id, id?, label, endpoint_url,
//                       format, signing_secret?, event_filter, is_active }
//   { action: 'delete', id }
//   { action: 'test',   id }
//
// Enforcement: all actions require `workspace:admin:manage` via the
// SECURITY DEFINER RPCs in the Phase K migration. The RPCs raise on
// permission failure; this function surfaces the raise as a 403.
//
// `test` sends a synthetic "siem_export.test_event" payload to the
// configured endpoint using the same HMAC-signed POST shape the
// dispatcher uses. It's the fastest feedback loop for a new config
// without waiting for real audit traffic.
// ─────────────────────────────────────────────────────────────────────────
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { enforceRateLimit } from '../_shared/rate_limit.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const admin = createClient(supabaseUrl, supabaseServiceRoleKey);

type SiemFormat = 'splunk_hec' | 'generic_json' | 'datadog';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function isForbidden(msg: string | undefined | null): boolean {
  return !!msg && /forbidden/i.test(msg);
}

async function requireCaller(body: Record<string, unknown>): Promise<string | Response> {
  const user_id = typeof body?.user_id === 'string' ? (body.user_id as string).trim() : '';
  if (!user_id) return json({ error: 'Unauthorized: missing user_id' }, 401);
  try { await admin.rpc('set_current_clerk_user_id', { user_id }); } catch (_) {}
  return user_id;
}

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

function formatPayload(fmt: SiemFormat, payload: Record<string, unknown>) {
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

async function sendTest(cfg: {
  id: string;
  endpoint_url: string;
  format: SiemFormat;
  signing_secret: string;
}): Promise<{ ok: boolean; status?: number; error?: string }> {
  const payload = formatPayload(cfg.format, {
    action: 'siem_export.test_event',
    resource_type: 'siem_export_config',
    resource_id: cfg.id,
    metadata: { note: 'synthetic test event from Vee SIEM config UI' },
    created_at: new Date().toISOString(),
  });
  const body = JSON.stringify(payload);
  const ts = new Date().toISOString();
  const signature = await hmacSha256Hex(cfg.signing_secret, `${ts}.${body}`);

  try {
    const res = await fetch(cfg.endpoint_url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Vee-Signature': `v1=${signature}`,
        'X-Vee-Timestamp': ts,
        'X-Vee-Event-Type': 'test',
      },
      body,
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return { ok: false, status: res.status, error: text.slice(0, 500) || `HTTP ${res.status}` };
    }
    return { ok: true, status: res.status };
  } catch (err) {
    return { ok: false, error: (err as Error).message ?? 'network error' };
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => ({}));
    const callerOrRes = await requireCaller(body);
    if (typeof callerOrRes !== 'string') return callerOrRes;
    const caller = callerOrRes;

    const action = body?.action as string | undefined;
    if (!action) return json({ error: 'Missing action' }, 400);

    switch (action) {
      case 'list': {
        const organization_id = body?.organization_id as string | undefined;
        if (!organization_id) return json({ error: 'Missing organization_id' }, 400);
        const { data, error } = await admin.rpc('list_siem_configs', {
          p_user_id: caller,
          p_organization_id: organization_id,
        });
        if (error) return json({ error: error.message }, isForbidden(error.message) ? 403 : 500);
        return json({ configs: data ?? [] });
      }

      case 'upsert': {
        const organization_id = body?.organization_id as string | undefined;
        const id = (body?.id as string | undefined) ?? null;
        const label = String(body?.label ?? '').trim();
        const endpoint_url = String(body?.endpoint_url ?? '').trim();
        const format = (body?.format as SiemFormat) ?? 'generic_json';
        const signing_secret = body?.signing_secret as string | undefined;
        const event_filter = Array.isArray(body?.event_filter) ? body.event_filter as string[] : null;
        const is_active = body?.is_active !== false;

        if (!organization_id) return json({ error: 'Missing organization_id' }, 400);
        if (!label) return json({ error: 'label required' }, 400);
        if (!/^https?:\/\//.test(endpoint_url)) return json({ error: 'endpoint_url must be http(s)' }, 400);
        if (!['splunk_hec', 'generic_json', 'datadog'].includes(format)) {
          return json({ error: 'Invalid format' }, 400);
        }
        if (!id && (!signing_secret || signing_secret.length < 16)) {
          return json({ error: 'signing_secret must be at least 16 chars on create' }, 400);
        }

        const { data, error } = await admin.rpc('upsert_siem_config', {
          p_user_id: caller,
          p_id: id,
          p_organization_id: organization_id,
          p_label: label,
          p_endpoint_url: endpoint_url,
          p_format: format,
          p_signing_secret: signing_secret ?? null,
          p_event_filter: event_filter,
          p_is_active: is_active,
        });
        if (error) return json({ error: error.message }, isForbidden(error.message) ? 403 : 500);
        return json({ id: data });
      }

      case 'delete': {
        const id = body?.id as string | undefined;
        if (!id) return json({ error: 'Missing id' }, 400);
        const { data, error } = await admin.rpc('delete_siem_config', {
          p_user_id: caller,
          p_id: id,
        });
        if (error) return json({ error: error.message }, isForbidden(error.message) ? 403 : 500);
        return json({ deleted: !!data });
      }

      case 'test': {
        // RBAC Phase E — stop a loop here from DoS'ing a customer endpoint.
        const limited = await enforceRateLimit(admin, { subject: caller, key: 'siem.test' });
        if (limited) return limited;
        const id = body?.id as string | undefined;
        if (!id) return json({ error: 'Missing id' }, 400);

        // Fetch the config (service-role; bypasses RLS). Then verify the
        // caller has workspace:admin:manage on its org.
        const { data: cfgRow, error: cfgErr } = await admin
          .from('siem_export_configs')
          .select('id, organization_id, endpoint_url, format, signing_secret')
          .eq('id', id)
          .maybeSingle();
        if (cfgErr) return json({ error: cfgErr.message }, 500);
        if (!cfgRow) return json({ error: 'config not found' }, 404);

        const { data: allowed, error: permErr } = await admin.rpc('has_permission', {
          p_user_id: caller,
          p_permission_key: 'workspace:admin:manage',
          p_organization_id: cfgRow.organization_id,
        });
        if (permErr) return json({ error: permErr.message }, 500);
        if (!allowed) return json({ error: 'forbidden' }, 403);

        const result = await sendTest(cfgRow as any);
        // Log the test attempt — visible in the customer's own audit log.
        await admin.rpc('log_audit_event', {
          p_action: 'siem_export.test_event',
          p_resource_type: 'siem_export_config',
          p_resource_id: id,
          p_metadata: {
            organization_id: cfgRow.organization_id,
            ok: result.ok,
            status: result.status ?? null,
            error: result.error ?? null,
          },
        }).catch(() => { /* non-fatal */ });
        return json(result);
      }

      default:
        return json({ error: `Unknown action: ${action}` }, 400);
    }
  } catch (err) {
    console.error('[manage-siem-exports] error:', err);
    return json({ error: (err as Error).message ?? 'Unexpected error' }, 500);
  }
});
