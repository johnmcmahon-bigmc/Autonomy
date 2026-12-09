/**
 * Attention queue — the single prioritised list of items that need a
 * human. Powers CMD-002 on the Command Centre and the exception queue in
 * every Service Control Room. Deterministic mock data.
 */

export type AttentionKind =
  | 'approval'
  | 'incident'
  | 'sla_risk'
  | 'blocked_release'
  | 'policy_gate_fail'
  | 'connector_impact';

export type AttentionSeverity = 'critical' | 'high' | 'medium' | 'low';

export interface AttentionItem {
  id: string;
  kind: AttentionKind;
  severity: AttentionSeverity;
  title: string;
  detail: string;
  serviceId: string;
  serviceName: string;
  raisedAt: string;   // ISO
  dueAt?: string;     // ISO
  targetRoute: string;
  actionLabel: string;
}

const NOW = Date.parse('2026-07-13T09:00:00Z');
const iso = (offsetMinutes: number) => new Date(NOW + offsetMinutes * 60_000).toISOString();

export const ATTENTION: AttentionItem[] = [
  {
    id: 'att-vs-01',
    kind: 'approval',
    severity: 'critical',
    title: 'Safe contact unconfirmed — reply held for review',
    detail: 'A. R. · case VS-2025-02415 · suspect may share household',
    serviceId: 'victim-support',
    serviceName: 'Victims of Crime Support',
    raisedAt: iso(-38),
    dueAt: iso(24 * 60 - 38),
    targetRoute: '/public-services/victim-support/executions/exe-vs-01',
    actionLabel: 'Review safe contact',
  },
  {
    id: 'att-vs-02',
    kind: 'policy_gate_fail',
    severity: 'high',
    title: 'VPS integrity gate flagged ambiguous content',
    detail: 'Statement needs Victim Liaison review before it is lodged',
    serviceId: 'victim-support',
    serviceName: 'Victims of Crime Support',
    raisedAt: iso(-70),
    targetRoute: '/public-services/victim-support/executions/exe-vs-02',
    actionLabel: 'Review statement',
  },
  {
    id: 'att-vs-03',
    kind: 'sla_risk',
    severity: 'medium',
    title: 'Victims’ Code update approaching 1-working-day target',
    detail: 'exe-vs-01 · plea hearing outcome not yet communicated',
    serviceId: 'victim-support',
    serviceName: 'Victims of Crime Support',
    raisedAt: iso(-120),
    dueAt: iso(24 * 60 - 120),
    targetRoute: '/public-services/victim-support/executions/exe-vs-01',
    actionLabel: 'Open case',
  },
  {
    id: 'att-01',
    kind: 'approval',
    severity: 'critical',
    title: 'Vulnerable resident — dispatch approval required',
    detail: 'A. Okafor · asthma declared · damp & mould report',
    serviceId: 'housing',
    serviceName: 'Housing',
    raisedAt: iso(-42),
    dueAt: iso(24 * 60 - 42),
    targetRoute: '/public-services/housing/executions/exe-1001',
    actionLabel: 'Review & approve',
  },
  {
    id: 'att-02',
    kind: 'connector_impact',
    severity: 'high',
    title: 'NEC Housing intermittent 502',
    detail: '3 executions retrying · 12-min error window',
    serviceId: 'housing',
    serviceName: 'Housing',
    raisedAt: iso(-95),
    targetRoute: '/public-services/housing/executions/exe-1003',
    actionLabel: 'Inspect',
  },
  {
    id: 'att-03',
    kind: 'blocked_release',
    severity: 'high',
    title: 'Release v1.5 blocked by regression',
    detail: 'Scenario "declared vulnerability + no photos" fails on new prompt',
    serviceId: 'housing',
    serviceName: 'Housing',
    raisedAt: iso(-6 * 60),
    targetRoute: '/public-services/housing/deploy',
    actionLabel: 'Open release',
  },
  {
    id: 'att-04',
    kind: 'sla_risk',
    severity: 'medium',
    title: 'D&M 24h clock at 62% for 1 case',
    detail: 'exe-1004 · specialist inspection booked · on track',
    serviceId: 'housing',
    serviceName: 'Housing',
    raisedAt: iso(-180),
    dueAt: iso(24 * 60 - 180),
    targetRoute: '/public-services/housing/executions/exe-1004',
    actionLabel: 'Open case',
  },
  {
    id: 'att-05',
    kind: 'policy_gate_fail',
    severity: 'medium',
    title: 'Consent gate failed once in the last hour',
    detail: 'Resident declined case creation — routed to guidance only',
    serviceId: 'housing',
    serviceName: 'Housing',
    raisedAt: iso(-30),
    targetRoute: '/public-services/housing',
    actionLabel: 'Investigate',
  },
  {
    id: 'att-06',
    kind: 'approval',
    severity: 'medium',
    title: 'Council tax hardship — human review',
    detail: 'Threshold exceeded on discretionary award',
    serviceId: 'benefits',
    serviceName: 'Revenues & Benefits',
    raisedAt: iso(-90),
    targetRoute: '/public-services/benefits',
    actionLabel: 'Review',
  },
  {
    id: 'att-07',
    kind: 'incident',
    severity: 'low',
    title: 'Waste route optimiser slow',
    detail: 'p95 latency 3.2s (target 2s) · self-healing',
    serviceId: 'waste',
    serviceName: 'Waste',
    raisedAt: iso(-15),
    targetRoute: '/public-services/waste',
    actionLabel: 'Open',
  },
  {
    id: 'att-08',
    kind: 'blocked_release',
    severity: 'low',
    title: 'ASC domain pack awaiting DPIA sign-off',
    detail: 'Cannot advance to pilot until DPO approves',
    serviceId: 'adult-social-care',
    serviceName: 'Adult Social Care',
    raisedAt: iso(-24 * 60),
    targetRoute: '/public-services/adult-social-care',
    actionLabel: 'Open',
  },
];

export const SEVERITY_RANK: Record<AttentionSeverity, number> = {
  critical: 0, high: 1, medium: 2, low: 3,
};

export function attentionForService(serviceId: string): AttentionItem[] {
  return ATTENTION.filter((a) => a.serviceId === serviceId)
    .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
}

export function attentionSorted(): AttentionItem[] {
  return [...ATTENTION].sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
}
