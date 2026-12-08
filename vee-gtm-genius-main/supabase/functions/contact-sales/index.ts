// ─────────────────────────────────────────────────────────────────────────
// contact-sales
//
// Receives Ultra (and any future sales-led) lead enquiries from the pricing
// page and Adjust-plan drawer, then fans out to Vee's own sales channels:
//
//   - Email (via SendGrid, if SENDGRID_API_KEY + CONTACT_SALES_TO_EMAIL set)
//   - Slack (via Incoming Webhook, if SALES_SLACK_WEBHOOK_URL set)
//
// Both fan-outs are optional and best-effort — if neither is configured we
// still 200 so dev environments don't bounce real users back with errors.
// The lead is also persisted to public.sales_enquiries for follow-up.
//
// Body:
//   {
//     plan: 'ultra' | string,
//     name: string,
//     work_email: string,
//     company: string,
//     team_size?: string,
//     use_case?: string,
//     source?: string         // e.g. 'pricing_page' | 'adjust_plan'
//   }
//
// Returns: { ok: true }
// ─────────────────────────────────────────────────────────────────────────
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const sendgridApiKey = Deno.env.get('SENDGRID_API_KEY');
const contactSalesToEmail = Deno.env.get('CONTACT_SALES_TO_EMAIL');
const contactSalesFromEmail = Deno.env.get('CONTACT_SALES_FROM_EMAIL');
const salesSlackWebhookUrl = Deno.env.get('SALES_SLACK_WEBHOOK_URL');

const admin = createClient(supabaseUrl, supabaseServiceRoleKey);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

interface Lead {
  plan: string;
  name: string;
  work_email: string;
  company: string;
  team_size: string | null;
  use_case: string | null;
  source: string | null;
}

function emailHtml(lead: Lead): string {
  const row = (label: string, value: string | null) =>
    value ? `<tr><td style="padding:6px 12px 6px 0;color:#676597;font-size:12px;text-transform:uppercase;letter-spacing:0.04em;">${label}</td><td style="padding:6px 0;font-size:14px;color:#10141A;">${escapeHtml(value)}</td></tr>` : '';
  return `
    <div style="font-family:-apple-system,Segoe UI,sans-serif;max-width:560px;">
      <h2 style="font-size:18px;color:#10141A;margin:0 0 12px;">New Vee ${escapeHtml(lead.plan).toUpperCase()} enquiry</h2>
      <table style="border-collapse:collapse;">
        ${row('Name', lead.name)}
        ${row('Email', lead.work_email)}
        ${row('Company', lead.company)}
        ${row('Team size', lead.team_size)}
        ${row('Use case', lead.use_case)}
        ${row('Source', lead.source)}
      </table>
    </div>
  `;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

async function sendEmail(lead: Lead): Promise<void> {
  if (!sendgridApiKey || !contactSalesToEmail || !contactSalesFromEmail) return;
  const payload = {
    personalizations: [{ to: [{ email: contactSalesToEmail }] }],
    from: { email: contactSalesFromEmail, name: 'Vee Sales' },
    reply_to: { email: lead.work_email, name: lead.name },
    subject: `New Vee ${lead.plan.toUpperCase()} enquiry — ${lead.company}`,
    content: [{ type: 'text/html', value: emailHtml(lead) }],
  };
  const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${sendgridApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const text = await res.text();
    console.error('[contact-sales] sendgrid failed:', res.status, text);
  }
}

async function postToSlack(lead: Lead): Promise<void> {
  if (!salesSlackWebhookUrl) return;
  const blocks = [
    {
      type: 'header',
      text: { type: 'plain_text', text: `New Vee ${lead.plan.toUpperCase()} enquiry` },
    },
    {
      type: 'section',
      fields: [
        { type: 'mrkdwn', text: `*Name*\n${lead.name}` },
        { type: 'mrkdwn', text: `*Company*\n${lead.company}` },
        { type: 'mrkdwn', text: `*Email*\n${lead.work_email}` },
        ...(lead.team_size ? [{ type: 'mrkdwn', text: `*Team size*\n${lead.team_size}` }] : []),
        ...(lead.source ? [{ type: 'mrkdwn', text: `*Source*\n${lead.source}` }] : []),
      ],
    },
    ...(lead.use_case
      ? [{ type: 'section', text: { type: 'mrkdwn', text: `*Use case*\n${lead.use_case}` } }]
      : []),
  ];
  const res = await fetch(salesSlackWebhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ blocks, text: `New Vee ${lead.plan.toUpperCase()} enquiry from ${lead.company}` }),
  });
  if (!res.ok) {
    const text = await res.text();
    console.error('[contact-sales] slack webhook failed:', res.status, text);
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const body = await req.json();
    const lead: Lead = {
      plan: String(body?.plan ?? 'ultra').slice(0, 32),
      name: String(body?.name ?? '').trim().slice(0, 200),
      work_email: String(body?.work_email ?? '').trim().slice(0, 320),
      company: String(body?.company ?? '').trim().slice(0, 200),
      team_size: body?.team_size ? String(body.team_size).trim().slice(0, 100) : null,
      use_case: body?.use_case ? String(body.use_case).trim().slice(0, 2000) : null,
      source: body?.source ? String(body.source).trim().slice(0, 64) : null,
    };

    if (!lead.name || !lead.work_email || !lead.company) {
      return json({ error: 'missing_required_fields' }, 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.work_email)) {
      return json({ error: 'invalid_email' }, 400);
    }

    // Persist first — even if email/slack fail we still have the lead.
    const { error: insertErr } = await admin.from('sales_enquiries').insert({
      plan: lead.plan,
      name: lead.name,
      work_email: lead.work_email,
      company: lead.company,
      team_size: lead.team_size,
      use_case: lead.use_case,
      source: lead.source,
    });
    if (insertErr) {
      // Table may not exist yet in some envs — don't block the user; just log.
      console.error('[contact-sales] insert failed:', insertErr);
    }

    // Best-effort fan-out.
    await Promise.all([sendEmail(lead), postToSlack(lead)]);

    return json({ ok: true });
  } catch (err) {
    console.error('[contact-sales] error:', err);
    const message = err instanceof Error ? err.message : 'unknown';
    return json({ error: message }, 500);
  }
});
