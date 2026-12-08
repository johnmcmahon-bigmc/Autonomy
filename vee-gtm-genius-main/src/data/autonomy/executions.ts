/**
 * Damp & mould executions — deterministic dataset that drives the Service
 * Control Room live queue (PRD-02) and the execution detail page.
 *
 * One procedure (`proc-damp-mould`), a mix of statuses that give the UI
 * something interesting to render: running, waiting for a human decision,
 * blocked on a connector, escalated, and completed with an outcome.
 */

export type ExecutionStatus =
  | 'running'
  | 'awaiting_approval'
  | 'awaiting_connector'
  | 'escalated'
  | 'completed'
  | 'failed';

export interface ExecutionTraceStep {
  id: string;
  kind: 'intent' | 'capture' | 'policy_gate' | 'connector' | 'decision' | 'notify' | 'outcome';
  label: string;
  detail: string;
  startedAt: string;   // ISO
  durationMs: number;
  status: 'ok' | 'pending' | 'blocked' | 'failed';
}

export interface EvidenceRef {
  id: string;
  label: string;
  kind: 'source' | 'policy' | 'connector_call' | 'approval' | 'output';
  summary: string;
}

export interface Execution {
  id: string;
  serviceId: string;
  procedureId: string;
  procedureVersion: string;
  status: ExecutionStatus;
  intent: string;
  address: string;
  residentName: string;
  vulnerability: 'none' | 'declared' | 'suspected';
  channel: 'web' | 'whatsapp' | 'sms' | 'phone';
  startedAt: string;   // ISO
  slaDueAt: string;    // ISO
  awaitingReason?: string;
  assignedTo?: string;
  outcome?: 'resolved' | 'no_action' | 'escalated_to_repairs' | 'awaiting_visit';
  trace: ExecutionTraceStep[];
  evidence: EvidenceRef[];
}

const NOW = Date.parse('2026-07-13T09:00:00Z');
const iso = (offsetMinutes: number) => new Date(NOW + offsetMinutes * 60_000).toISOString();

function baseTrace(
  base: string,
  overrides: Partial<Record<string, Partial<ExecutionTraceStep>>> = {},
): ExecutionTraceStep[] {
  const template: ExecutionTraceStep[] = [
    {
      id: 's1',
      kind: 'intent',
      label: 'Intent recognised',
      detail: 'Damp & mould report — matched from resident utterance',
      startedAt: base,
      durationMs: 340,
      status: 'ok',
    },
    {
      id: 's2',
      kind: 'capture',
      label: 'Capture — property & symptoms',
      detail: 'UPRN, affected room, severity, visible mould, photos',
      startedAt: base,
      durationMs: 92_000,
      status: 'ok',
    },
    {
      id: 's3',
      kind: 'policy_gate',
      label: "Policy gate — Awaab's Law timescales",
      detail: 'Emergency: 24h · Significant: 5 working days',
      startedAt: base,
      durationMs: 210,
      status: 'ok',
    },
    {
      id: 's4',
      kind: 'connector',
      label: 'NEC Housing — create case',
      detail: 'Create HazardCase, link to Tenancy',
      startedAt: base,
      durationMs: 1_400,
      status: 'ok',
    },
    {
      id: 's5',
      kind: 'decision',
      label: 'Vulnerability check',
      detail: 'No declared vulnerability — no safeguarding referral',
      startedAt: base,
      durationMs: 90,
      status: 'ok',
    },
    {
      id: 's6',
      kind: 'notify',
      label: 'GOV.UK Notify — confirmation',
      detail: 'Confirmation SMS with case reference',
      startedAt: base,
      durationMs: 620,
      status: 'ok',
    },
    {
      id: 's7',
      kind: 'outcome',
      label: 'Outcome recorded',
      detail: 'Awaiting inspection visit',
      startedAt: base,
      durationMs: 30,
      status: 'ok',
    },
  ];
  return template.map((s) => ({ ...s, ...(overrides[s.id] ?? {}) }));
}

const baseEvidence: EvidenceRef[] = [
  { id: 'e1', label: 'Resident transcript', kind: 'source', summary: 'Web chat, 4 turns' },
  { id: 'e2', label: 'Photos (2)', kind: 'source', summary: 'Bathroom ceiling, wall corner' },
  { id: 'e3', label: "Awaab's Law policy v3", kind: 'policy', summary: 'Timescales for damp & mould' },
  { id: 'e4', label: 'NEC Housing · CreateHazardCase', kind: 'connector_call', summary: 'HTTP 201 · case CN-88421' },
  { id: 'e5', label: 'Confirmation SMS', kind: 'output', summary: 'Delivered · Notify id 3f2a' },
];

export const EXECUTIONS: Execution[] = [
  {
    id: 'exe-1001',
    serviceId: 'housing',
    procedureId: 'proc-damp-mould',
    procedureVersion: 'v1.4',
    status: 'awaiting_approval',
    intent: 'Report damp & mould',
    address: '12 Rowan House, Camden Town',
    residentName: 'A. Okafor',
    vulnerability: 'declared',
    channel: 'whatsapp',
    startedAt: iso(-42),
    slaDueAt: iso(24 * 60 - 42),
    awaitingReason: 'Vulnerability declared — requires human approval before dispatch',
    assignedTo: 'Duty Manager · Housing',
    trace: baseTrace(iso(-42), {
      s5: {
        status: 'blocked',
        label: 'Vulnerability check',
        detail: 'Asthma declared — routing for duty-manager approval',
      },
      s6: { status: 'pending', label: 'GOV.UK Notify — confirmation', detail: 'Held pending approval' },
      s7: { status: 'pending', label: 'Outcome recorded', detail: 'Awaiting decision' },
    }),
    evidence: baseEvidence.slice(0, 4),
  },
  {
    id: 'exe-1002',
    serviceId: 'housing',
    procedureId: 'proc-damp-mould',
    procedureVersion: 'v1.4',
    status: 'running',
    intent: 'Report damp & mould',
    address: '4b Ashdown Court, Kentish Town',
    residentName: 'S. Marlowe',
    vulnerability: 'none',
    channel: 'web',
    startedAt: iso(-6),
    slaDueAt: iso(5 * 24 * 60 - 6),
    trace: baseTrace(iso(-6), {
      s4: { status: 'pending', label: 'NEC Housing — create case', detail: 'In flight' },
      s5: { status: 'pending' },
      s6: { status: 'pending' },
      s7: { status: 'pending' },
    }),
    evidence: baseEvidence.slice(0, 3),
  },
  {
    id: 'exe-1003',
    serviceId: 'housing',
    procedureId: 'proc-damp-mould',
    procedureVersion: 'v1.4',
    status: 'awaiting_connector',
    intent: 'Report damp & mould',
    address: '31 Prince of Wales Rd',
    residentName: 'M. Iqbal',
    vulnerability: 'none',
    channel: 'phone',
    startedAt: iso(-95),
    slaDueAt: iso(5 * 24 * 60 - 95),
    awaitingReason: 'NEC Housing connector returned 502 — retrying',
    trace: baseTrace(iso(-95), {
      s4: {
        status: 'blocked',
        label: 'NEC Housing — create case',
        detail: 'HTTP 502 · retry 2 of 3',
      },
      s5: { status: 'pending' }, s6: { status: 'pending' }, s7: { status: 'pending' },
    }),
    evidence: baseEvidence.slice(0, 3),
  },
  {
    id: 'exe-1004',
    serviceId: 'housing',
    procedureId: 'proc-damp-mould',
    procedureVersion: 'v1.4',
    status: 'escalated',
    intent: 'Report damp & mould (child asthma)',
    address: '7 Bramley House, Somers Town',
    residentName: 'J. Doherty',
    vulnerability: 'declared',
    channel: 'web',
    startedAt: iso(-180),
    slaDueAt: iso(24 * 60 - 180),
    awaitingReason: 'Escalated to damp & mould specialist queue',
    assignedTo: 'D&M Specialist · L. Hayes',
    trace: baseTrace(iso(-180), {
      s5: {
        status: 'ok',
        label: 'Vulnerability check',
        detail: "Child with asthma — Awaab's Law significant risk",
      },
      s6: {
        status: 'ok',
        label: 'Escalation — specialist queue',
        detail: 'Handed off to L. Hayes with full context',
      },
      s7: { status: 'ok', label: 'Outcome recorded', detail: 'Specialist inspection booked · 15 Jul' },
    }),
    evidence: baseEvidence,
    outcome: 'escalated_to_repairs',
  },
  {
    id: 'exe-1005',
    serviceId: 'housing',
    procedureId: 'proc-damp-mould',
    procedureVersion: 'v1.4',
    status: 'completed',
    intent: 'Report damp & mould',
    address: '18 Chalcot Sq',
    residentName: 'R. Nakamura',
    vulnerability: 'none',
    channel: 'whatsapp',
    startedAt: iso(-4 * 60),
    slaDueAt: iso(5 * 24 * 60 - 4 * 60),
    trace: baseTrace(iso(-4 * 60)),
    evidence: baseEvidence,
    outcome: 'awaiting_visit',
  },
];

// ── Victims of Crime Support (Ministry of Justice) ───────────────────────────
// Trace steps reuse the generic kinds; locations are case references rather
// than home addresses, in keeping with the safe-contact policy.

interface VStep { id: string; kind: ExecutionTraceStep['kind']; label: string; detail: string; status: ExecutionTraceStep['status']; }
function victimTrace(base: string, steps: VStep[]): ExecutionTraceStep[] {
  return steps.map((s) => ({ ...s, startedAt: base, durationMs: 400 }));
}

const VICTIM_EXECUTIONS: Execution[] = [
  {
    id: 'exe-vs-01',
    serviceId: 'victim-support',
    procedureId: 'proc-victim-case-update',
    procedureVersion: 'v1.2',
    status: 'awaiting_approval',
    intent: 'Ask for a case update',
    address: 'Case VS-2025-02415',
    residentName: 'A. R. (victim)',
    vulnerability: 'declared',
    channel: 'whatsapp',
    startedAt: iso(-38),
    slaDueAt: iso(24 * 60 - 38),
    awaitingReason: 'Safe-contact cannot be confirmed — Witness Care Officer review before any reply',
    assignedTo: 'Witness Care Officer · S. Ahmed',
    trace: victimTrace(iso(-38), [
      { id: 's1', kind: 'intent',      label: 'Intent recognised',        detail: 'Case update request — matched from victim message', status: 'ok' },
      { id: 's2', kind: 'capture',     label: 'Confirm identity',         detail: 'Case reference VS-2025-02415 verified',            status: 'ok' },
      { id: 's3', kind: 'policy_gate', label: 'Safe-contact gate',        detail: 'Suspect may share household — contact route unconfirmed', status: 'blocked' },
      { id: 's4', kind: 'connector',   label: 'Common Platform lookup',   detail: 'Held pending safe-contact confirmation',           status: 'pending' },
      { id: 's5', kind: 'notify',      label: 'Explain + confirm prefs',  detail: 'Held pending approval',                            status: 'pending' },
      { id: 's6', kind: 'outcome',     label: 'Outcome recorded',         detail: 'Awaiting Witness Care Officer',                    status: 'pending' },
    ]),
    evidence: [
      { id: 'e1', label: 'Victim transcript', kind: 'source', summary: 'WhatsApp, 3 turns' },
      { id: 'e2', label: 'Identity confirmation', kind: 'source', summary: 'Case reference matched' },
      { id: 'e3', label: 'Victims’ Code — Right to information', kind: 'policy', summary: 'VC 2020 Right 6' },
      { id: 'e4', label: 'Safe-contact standard', kind: 'policy', summary: 'Contact route unconfirmed' },
    ],
  },
  {
    id: 'exe-vs-02',
    serviceId: 'victim-support',
    procedureId: 'proc-victim-statement',
    procedureVersion: 'v1.0',
    status: 'running',
    intent: 'Make a Victim Personal Statement',
    address: 'Case VS-2025-02388',
    residentName: 'T. B. (victim)',
    vulnerability: 'none',
    channel: 'web',
    startedAt: iso(-9),
    slaDueAt: iso(48 * 60 - 9),
    trace: victimTrace(iso(-9), [
      { id: 's1', kind: 'intent',      label: 'Intent recognised',       detail: 'Victim Personal Statement — new',       status: 'ok' },
      { id: 's2', kind: 'capture',     label: 'Explain what a VPS is',   detail: 'Purpose and scope explained',           status: 'ok' },
      { id: 's3', kind: 'capture',     label: 'Capture in own words',    detail: 'Statement being captured, unedited',    status: 'pending' },
      { id: 's4', kind: 'policy_gate', label: 'VPS integrity gate',      detail: 'Pending capture',                       status: 'pending' },
      { id: 's5', kind: 'connector',   label: 'Lodge against case',      detail: 'Pending',                               status: 'pending' },
      { id: 's6', kind: 'outcome',     label: 'VPS recorded',            detail: 'Pending',                               status: 'pending' },
    ]),
    evidence: [
      { id: 'e1', label: 'Victim transcript', kind: 'source', summary: 'Web chat, in progress' },
      { id: 'e2', label: 'VPS integrity policy', kind: 'policy', summary: 'Own words only' },
    ],
  },
  {
    id: 'exe-vs-03',
    serviceId: 'victim-support',
    procedureId: 'proc-recovery-support',
    procedureVersion: 'v1.0',
    status: 'escalated',
    intent: 'Support after a crime',
    address: 'Case VS-2025-02401',
    residentName: 'M. K. (victim)',
    vulnerability: 'suspected',
    channel: 'phone',
    startedAt: iso(-150),
    slaDueAt: iso(24 * 60 - 150),
    awaitingReason: 'Immediate risk indicated — escalated to safeguarding',
    assignedTo: 'Safeguarding lead',
    trace: victimTrace(iso(-150), [
      { id: 's1', kind: 'intent',      label: 'Intent recognised',    detail: 'Support request',                        status: 'ok' },
      { id: 's2', kind: 'capture',     label: 'Needs & risk check',   detail: 'Gentle triage — indicators of risk',     status: 'ok' },
      { id: 's3', kind: 'policy_gate', label: 'Safeguarding gate',    detail: 'Immediate risk — escalate first',        status: 'ok' },
      { id: 's4', kind: 'decision',    label: 'Escalation',           detail: 'Routed to safeguarding lead with context', status: 'ok' },
      { id: 's5', kind: 'outcome',     label: 'Outcome recorded',     detail: 'Safeguarding engaged',                   status: 'ok' },
    ]),
    evidence: [
      { id: 'e1', label: 'Victim transcript', kind: 'source', summary: 'Phone, transcribed' },
      { id: 'e2', label: 'Safeguarding policy', kind: 'policy', summary: 'Immediate risk first' },
      { id: 'e3', label: 'Escalation handoff', kind: 'output', summary: 'Safeguarding lead notified' },
    ],
    outcome: 'escalated_to_repairs',
  },
  {
    id: 'exe-vs-04',
    serviceId: 'victim-support',
    procedureId: 'proc-court-preparation',
    procedureVersion: 'v1.1',
    status: 'completed',
    intent: 'Prepare for court',
    address: 'Case VS-2025-02290',
    residentName: 'J. P. (victim)',
    vulnerability: 'none',
    channel: 'web',
    startedAt: iso(-6 * 60),
    slaDueAt: iso(24 * 60 - 6 * 60),
    trace: victimTrace(iso(-6 * 60), [
      { id: 's1', kind: 'intent',      label: 'Intent recognised',      detail: 'Court preparation request',              status: 'ok' },
      { id: 's2', kind: 'connector',   label: 'Retrieve hearing',       detail: 'Hearing 22 Jul · Crown Court',           status: 'ok' },
      { id: 's3', kind: 'decision',    label: 'Special measures check', detail: 'Screen + separate entrance requested',   status: 'ok' },
      { id: 's4', kind: 'policy_gate', label: 'Special measures gate',  detail: 'Eligible — request routed',              status: 'ok' },
      { id: 's5', kind: 'connector',   label: 'Request measures',       detail: 'Witness Management System',              status: 'ok' },
      { id: 's6', kind: 'notify',      label: 'Explain the day',        detail: '“What to expect” guide + familiarisation', status: 'ok' },
      { id: 's7', kind: 'outcome',     label: 'Prepared',               detail: 'Special measures confirmed',             status: 'ok' },
    ]),
    evidence: [
      { id: 'e1', label: 'Victim transcript', kind: 'source', summary: 'Web chat, 6 turns' },
      { id: 'e2', label: 'Hearing details', kind: 'connector_call', summary: 'Common Platform · hearing 22 Jul' },
      { id: 'e3', label: 'Special measures request', kind: 'output', summary: 'Screen + separate entrance' },
    ],
    outcome: 'awaiting_visit',
  },
];

EXECUTIONS.push(...VICTIM_EXECUTIONS);

export function executionsForService(serviceId: string): Execution[] {
  return EXECUTIONS.filter((e) => e.serviceId === serviceId);
}

export function getExecution(id: string | undefined): Execution | undefined {
  if (!id) return undefined;
  return EXECUTIONS.find((e) => e.id === id);
}
