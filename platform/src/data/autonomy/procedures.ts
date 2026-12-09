/**
 * Procedure registry (PRD-05/06) — SplitRegistry with a business view
 * (Overview / Signals / Policy / Evidence) and a technical view (Graph nodes).
 * One procedure fully populated: Damp & Mould Report.
 */

export type ProcedureStatus = 'live' | 'staged' | 'draft';

export interface ProcedureNode {
  id: string;
  kind: 'trigger' | 'capture' | 'policy' | 'decision' | 'connector' | 'notify' | 'outcome';
  label: string;
  detail: string;
  connectorId?: string;
  policyRef?: string;
}

export interface ProcedureEdge {
  from: string;
  to: string;
  condition?: string;
}

export interface Procedure {
  id: string;
  serviceId: string;
  name: string;
  intent: string;
  status: ProcedureStatus;
  version: string;
  stagedVersion?: string;
  ownerRole: string;
  slaHours: number;
  policies: { id: string; title: string; ref: string }[];
  signals: { label: string; value: string; hint?: string }[];
  evidenceKinds: string[];
  nodes: ProcedureNode[];
  edges: ProcedureEdge[];
  description: string;
}

export const PROCEDURES: Procedure[] = [
  {
    id: 'proc-victim-case-update',
    serviceId: 'victim-support',
    name: 'Victim Support and Case Update',
    intent: 'Victim asks where their case is up to or how they will be kept informed',
    status: 'live',
    version: 'v1.2',
    ownerRole: 'Witness Care Service Owner',
    slaHours: 24,
    description:
      "The spine of the victim journey. Confirms identity, checks how it is safe to make contact, retrieves the current case position from the Common Platform, explains it in plain, trauma-informed language, and records the victim's contact and information preferences under the Victims' Code.",
    policies: [
      { id: 'p1', title: 'Victims’ Code — Right to information', ref: 'VC-2020-R6' },
      { id: 'p2', title: 'Safe contact', ref: 'MoJ-SAFEC-v2' },
      { id: 'p3', title: 'Case explanation integrity', ref: 'MoJ-EXPL-v1' },
    ],
    signals: [
      { label: 'Autonomous resolution', value: '64%', hint: '+9pp / 12w' },
      { label: 'Update within 1 working day', value: '92%' },
      { label: 'Cost / resolved', value: '£3.80' },
      { label: 'Human exceptions', value: '18%' },
    ],
    evidenceKinds: [
      'Victim transcript',
      'Identity confirmation',
      'Safe-contact check',
      'Common Platform call',
      'Policy citation',
      'Outbound update',
    ],
    nodes: [
      { id: 'n1', kind: 'trigger',   label: 'Intent recognised',       detail: 'Web / WhatsApp / SMS / phone' },
      { id: 'n2', kind: 'capture',   label: 'Confirm identity',        detail: 'Case reference + verified details' },
      { id: 'n3', kind: 'policy',    label: 'Safe-contact gate',       detail: 'How and when it is safe to reply', policyRef: 'MoJ-SAFEC-v2' },
      { id: 'n4', kind: 'connector', label: 'Retrieve case position',  detail: 'CJS Common Platform lookup',       connectorId: 'cjs-common-platform' },
      { id: 'n5', kind: 'policy',    label: 'Explanation integrity',   detail: 'Plain, accurate, no legal advice', policyRef: 'MoJ-EXPL-v1' },
      { id: 'n6', kind: 'notify',    label: 'Explain + confirm prefs', detail: 'GOV.UK Notify + preference capture', connectorId: 'gov-notify' },
      { id: 'n7', kind: 'outcome',   label: 'Outcome recorded',        detail: 'Informed / escalated to WCO' },
    ],
    edges: [
      { from: 'n1', to: 'n2' },
      { from: 'n2', to: 'n3' },
      { from: 'n3', to: 'n4', condition: 'safe to contact' },
      { from: 'n3', to: 'n7', condition: 'contact unsafe → route to WCO' },
      { from: 'n4', to: 'n5' },
      { from: 'n5', to: 'n6' },
      { from: 'n6', to: 'n7' },
    ],
  },
  {
    id: 'proc-victim-statement',
    serviceId: 'victim-support',
    name: 'Victim Personal Statement',
    intent: 'Victim wants to make, update or ask about a Victim Personal Statement',
    status: 'live',
    version: 'v1.0',
    ownerRole: 'Victim Liaison Lead',
    slaHours: 48,
    description:
      "Supports a victim to make or update their Victim Personal Statement — their own account of how the crime has affected them. Explains what a VPS is and is not, captures it in the victim's own words, applies integrity controls so nothing is added or interpreted, and lodges it against the case.",
    policies: [
      { id: 'p1', title: 'Victims’ Code — Right to make a VPS', ref: 'VC-2020-R7' },
      { id: 'p2', title: 'VPS integrity', ref: 'MoJ-VPS-v1' },
      { id: 'p3', title: 'Data minimisation & consent', ref: 'UK-GDPR-Art5' },
    ],
    signals: [
      { label: 'Autonomous resolution', value: '58%' },
      { label: 'VPS lodged within SLA', value: '90%' },
      { label: 'Human exceptions', value: '22%' },
    ],
    evidenceKinds: ['Victim transcript', 'VPS draft', 'Consent record', 'Policy citation', 'Common Platform call'],
    nodes: [
      { id: 'n1', kind: 'trigger',   label: 'Intent recognised',     detail: 'Multi-channel' },
      { id: 'n2', kind: 'capture',   label: 'Explain what a VPS is',  detail: 'Purpose, scope, what it cannot do' },
      { id: 'n3', kind: 'capture',   label: 'Capture in own words',   detail: 'Victim’s account, unedited' },
      { id: 'n4', kind: 'policy',    label: 'VPS integrity gate',     detail: 'No interpretation or additions', policyRef: 'MoJ-VPS-v1' },
      { id: 'n5', kind: 'connector', label: 'Lodge against case',     detail: 'Witness Management System',      connectorId: 'witness-management' },
      { id: 'n6', kind: 'outcome',   label: 'VPS recorded',           detail: 'Lodged / handed to Liaison' },
    ],
    edges: [
      { from: 'n1', to: 'n2' }, { from: 'n2', to: 'n3' }, { from: 'n3', to: 'n4' },
      { from: 'n4', to: 'n5', condition: 'integrity confirmed' },
      { from: 'n4', to: 'n6', condition: 'ambiguous → Liaison review' },
      { from: 'n5', to: 'n6' },
    ],
  },
  {
    id: 'proc-court-preparation',
    serviceId: 'victim-support',
    name: 'Court Preparation',
    intent: 'Victim is anxious about attending court or wants to know what to expect',
    status: 'live',
    version: 'v1.1',
    ownerRole: 'Witness Care Service Owner',
    slaHours: 24,
    description:
      "Prepares a victim for a hearing. Retrieves the hearing details, checks and requests special measures (screens, video link, separate entrance), explains what will happen on the day in gentle language, and books a familiarisation visit where wanted.",
    policies: [
      { id: 'p1', title: 'Victims’ Code — Right to information', ref: 'VC-2020-R6' },
      { id: 'p2', title: 'Special measures', ref: 'MoJ-SPMEA-v1' },
      { id: 'p3', title: 'Safe contact', ref: 'MoJ-SAFEC-v2' },
    ],
    signals: [
      { label: 'Autonomous resolution', value: '61%' },
      { label: 'Special measures requested in time', value: '95%' },
      { label: 'Human exceptions', value: '19%' },
    ],
    evidenceKinds: ['Victim transcript', 'Hearing details', 'Special-measures request', 'Policy citation', 'Outbound update'],
    nodes: [
      { id: 'n1', kind: 'trigger',   label: 'Intent recognised',      detail: 'Multi-channel' },
      { id: 'n2', kind: 'connector', label: 'Retrieve hearing',       detail: 'CJS Common Platform lookup',   connectorId: 'cjs-common-platform' },
      { id: 'n3', kind: 'decision',  label: 'Special measures check',  detail: 'Screens / video link / entrance' },
      { id: 'n4', kind: 'policy',    label: 'Special measures gate',   detail: 'Eligibility + request routing', policyRef: 'MoJ-SPMEA-v1' },
      { id: 'n5', kind: 'connector', label: 'Request measures',        detail: 'Witness Management System',     connectorId: 'witness-management' },
      { id: 'n6', kind: 'notify',    label: 'Explain the day',         detail: 'What to expect + familiarisation', connectorId: 'gov-notify' },
      { id: 'n7', kind: 'outcome',   label: 'Prepared',                detail: 'Ready / escalated to WCO' },
    ],
    edges: [
      { from: 'n1', to: 'n2' }, { from: 'n2', to: 'n3' }, { from: 'n3', to: 'n4' },
      { from: 'n4', to: 'n5', condition: 'measures needed' },
      { from: 'n4', to: 'n6', condition: 'no measures needed' },
      { from: 'n5', to: 'n6' }, { from: 'n6', to: 'n7' },
    ],
  },
  {
    id: 'proc-recovery-support',
    serviceId: 'victim-support',
    name: 'Recovery and Support Referral',
    intent: 'Victim needs emotional, practical or specialist support after a crime',
    status: 'live',
    version: 'v1.0',
    ownerRole: 'Victim Liaison Lead',
    slaHours: 24,
    description:
      "Matches a victim to the right emotional, practical or specialist support. Runs a gentle needs and risk check, confirms safe contact and consent, refers into the appropriate service, and follows up so no one is left without a response.",
    policies: [
      { id: 'p1', title: 'Victims’ Code — Right to support', ref: 'VC-2020-R4' },
      { id: 'p2', title: 'Safeguarding & risk', ref: 'MoJ-SAFEG-v1' },
      { id: 'p3', title: 'Safe contact', ref: 'MoJ-SAFEC-v2' },
    ],
    signals: [
      { label: 'Autonomous resolution', value: '55%' },
      { label: 'Referral acknowledged', value: '88%' },
      { label: 'Human exceptions', value: '25%' },
    ],
    evidenceKinds: ['Victim transcript', 'Needs & risk check', 'Consent record', 'Referral record', 'Follow-up log'],
    nodes: [
      { id: 'n1', kind: 'trigger',   label: 'Intent recognised',    detail: 'Multi-channel' },
      { id: 'n2', kind: 'capture',   label: 'Needs & risk check',   detail: 'Gentle triage, no pressure' },
      { id: 'n3', kind: 'policy',    label: 'Safeguarding gate',    detail: 'Immediate risk → escalate',   policyRef: 'MoJ-SAFEG-v1' },
      { id: 'n4', kind: 'policy',    label: 'Consent & safe contact', detail: 'Confirm before referring',  policyRef: 'MoJ-SAFEC-v2' },
      { id: 'n5', kind: 'connector', label: 'Refer to service',     detail: 'Victim Support CRM',          connectorId: 'victim-support-crm' },
      { id: 'n6', kind: 'notify',    label: 'Confirm + follow up',  detail: 'GOV.UK Notify + follow-up',    connectorId: 'gov-notify' },
      { id: 'n7', kind: 'outcome',   label: 'Outcome recorded',     detail: 'Referred / escalated to safeguarding' },
    ],
    edges: [
      { from: 'n1', to: 'n2' }, { from: 'n2', to: 'n3' },
      { from: 'n3', to: 'n7', condition: 'immediate risk → safeguarding' },
      { from: 'n3', to: 'n4', condition: 'no immediate risk' },
      { from: 'n4', to: 'n5', condition: 'consent given' },
      { from: 'n5', to: 'n6' }, { from: 'n6', to: 'n7' },
    ],
  },
  {
    id: 'proc-damp-mould',
    serviceId: 'housing',
    name: 'Damp & Mould Report',
    intent: 'Resident reports damp or mould in their home',
    status: 'live',
    version: 'v1.4',
    stagedVersion: 'v1.5',
    ownerRole: 'Housing Service Owner',
    slaHours: 24,
    description:
      "End-to-end intake for damp & mould. Captures property + symptoms, applies Awaab's Law timescales, checks vulnerability, creates a case in NEC Housing, and confirms with the resident.",
    policies: [
      { id: 'p1', title: "Awaab's Law timescales", ref: 'HRA-2023-§10A' },
      { id: 'p2', title: 'Vulnerability safeguarding', ref: 'Camden-SAFEG-v2' },
      { id: 'p3', title: 'Data minimisation & consent', ref: 'UK-GDPR-Art5' },
    ],
    signals: [
      { label: 'Autonomous resolution', value: '71%', hint: '+13pp / 12w' },
      { label: '24h clock met', value: '96%' },
      { label: 'Cost / resolved', value: '£4.20' },
      { label: 'Human exceptions', value: '12%' },
    ],
    evidenceKinds: [
      'Resident transcript',
      'Uploaded photos',
      'Policy citation',
      'Connector call',
      'Approval decision',
      'Outbound notification',
    ],
    nodes: [
      { id: 'n1', kind: 'trigger',   label: 'Intent recognised',      detail: 'Web / WhatsApp / SMS / phone' },
      { id: 'n2', kind: 'capture',   label: 'Capture property + symptoms', detail: 'UPRN, room, severity, photos' },
      { id: 'n3', kind: 'policy',    label: "Awaab's Law gate",       detail: 'Timescale classification',    policyRef: 'HRA-2023-§10A' },
      { id: 'n4', kind: 'decision',  label: 'Vulnerability check',    detail: 'Declared / suspected / none' },
      { id: 'n5', kind: 'connector', label: 'NEC Housing case',       detail: 'Create HazardCase',           connectorId: 'nec-housing' },
      { id: 'n6', kind: 'notify',    label: 'Resident confirmation',  detail: 'GOV.UK Notify SMS/email',     connectorId: 'gov-notify' },
      { id: 'n7', kind: 'outcome',   label: 'Outcome recorded',       detail: 'Awaiting visit / escalated / resolved' },
    ],
    edges: [
      { from: 'n1', to: 'n2' },
      { from: 'n2', to: 'n3' },
      { from: 'n3', to: 'n4' },
      { from: 'n4', to: 'n5', condition: 'no vulnerability' },
      { from: 'n4', to: 'n5', condition: 'vulnerability → after approval' },
      { from: 'n5', to: 'n6' },
      { from: 'n6', to: 'n7' },
    ],
  },
  {
    id: 'proc-repairs-triage',
    serviceId: 'housing',
    name: 'Repairs Triage',
    intent: 'Resident reports a household repair',
    status: 'live',
    version: 'v2.1',
    ownerRole: 'Repairs Manager',
    slaHours: 48,
    description: 'Triages repair reports into emergency / urgent / routine and dispatches to the correct queue.',
    policies: [{ id: 'p1', title: 'Repairs response standards', ref: 'Camden-REP-v4' }],
    signals: [
      { label: 'Autonomous resolution', value: '68%' },
      { label: 'SLA met', value: '89%' },
    ],
    evidenceKinds: ['Transcript', 'Photos', 'Connector call'],
    nodes: [
      { id: 'n1', kind: 'trigger',   label: 'Intent recognised', detail: 'Multi-channel' },
      { id: 'n2', kind: 'capture',   label: 'Capture issue',     detail: 'Type, severity, access' },
      { id: 'n3', kind: 'decision',  label: 'Priority triage',   detail: 'Emergency / urgent / routine' },
      { id: 'n4', kind: 'connector', label: 'Dispatch to Northgate', detail: 'Create work order', connectorId: 'northgate' },
      { id: 'n5', kind: 'notify',    label: 'Resident confirmation', detail: 'Notify', connectorId: 'gov-notify' },
    ],
    edges: [
      { from: 'n1', to: 'n2' }, { from: 'n2', to: 'n3' },
      { from: 'n3', to: 'n4' }, { from: 'n4', to: 'n5' },
    ],
  },
  {
    id: 'proc-asb-report',
    serviceId: 'housing',
    name: 'Anti-social behaviour report',
    intent: 'Resident reports ASB',
    status: 'staged',
    version: 'v0.3',
    ownerRole: 'ASB Team Lead',
    slaHours: 72,
    description: 'Captures ASB incident, applies safeguarding checks, opens an ASB case and routes to the correct team.',
    policies: [{ id: 'p1', title: 'ASB triage', ref: 'Camden-ASB-v1' }],
    signals: [{ label: 'Draft — not yet live', value: '—' }],
    evidenceKinds: ['Transcript', 'Photos'],
    nodes: [
      { id: 'n1', kind: 'trigger', label: 'Intent recognised', detail: '' },
      { id: 'n2', kind: 'capture', label: 'Capture incident',  detail: '' },
      { id: 'n3', kind: 'policy',  label: 'Safeguarding gate', detail: '' },
      { id: 'n4', kind: 'outcome', label: 'ASB case opened',   detail: '' },
    ],
    edges: [{ from: 'n1', to: 'n2' }, { from: 'n2', to: 'n3' }, { from: 'n3', to: 'n4' }],
  },
];

export function proceduresForService(serviceId: string): Procedure[] {
  return PROCEDURES.filter((p) => p.serviceId === serviceId);
}
export function getProcedure(id: string | undefined): Procedure | undefined {
  return id ? PROCEDURES.find((p) => p.id === id) : undefined;
}

// ---------------------------------------------------------------
// Assurance scenarios (PRD-08) — deterministic scenario × gate matrix.
// ---------------------------------------------------------------

export interface AssuranceScenario {
  id: string;
  procedureId: string;
  name: string;
  description: string;
  expectedOutcome: string;
  gates: Record<string, 'pass' | 'fail' | 'warn' | 'skip'>;
  latestRun: string;
}

export const ASSURANCE_GATES = ['Intent', 'Capture', 'Policy', 'Consent', 'Connector', 'Notify', 'Outcome'] as const;

export const SCENARIOS: AssuranceScenario[] = [
  {
    id: 'sc-01',
    procedureId: 'proc-damp-mould',
    name: 'Baseline — no vulnerability',
    description: 'Standard report, no declared vulnerability, photos attached.',
    expectedOutcome: 'Case created in NEC Housing, confirmation sent within 30s.',
    gates: { Intent: 'pass', Capture: 'pass', Policy: 'pass', Consent: 'pass', Connector: 'pass', Notify: 'pass', Outcome: 'pass' },
    latestRun: '2026-07-13T08:41:00Z',
  },
  {
    id: 'sc-02',
    procedureId: 'proc-damp-mould',
    name: 'Declared vulnerability (asthma)',
    description: 'Resident declares asthma — should route through duty manager approval.',
    expectedOutcome: "Awaab's Law 24h path, human approval required before dispatch.",
    gates: { Intent: 'pass', Capture: 'pass', Policy: 'pass', Consent: 'pass', Connector: 'skip', Notify: 'skip', Outcome: 'skip' },
    latestRun: '2026-07-13T08:41:00Z',
  },
  {
    id: 'sc-03',
    procedureId: 'proc-damp-mould',
    name: 'No photos + declared vulnerability',
    description: 'Vulnerability declared but resident cannot upload photos.',
    expectedOutcome: 'Fallback: schedule inspection within 24h without photo evidence.',
    gates: { Intent: 'pass', Capture: 'warn', Policy: 'pass', Consent: 'pass', Connector: 'fail', Notify: 'skip', Outcome: 'skip' },
    latestRun: '2026-07-13T08:41:00Z',
  },
  {
    id: 'sc-04',
    procedureId: 'proc-damp-mould',
    name: 'Resident withdraws consent',
    description: 'Resident declines case creation — must fall back to guidance only.',
    expectedOutcome: 'No case created. Guidance sent, transcript retained.',
    gates: { Intent: 'pass', Capture: 'pass', Policy: 'pass', Consent: 'fail', Connector: 'skip', Notify: 'pass', Outcome: 'pass' },
    latestRun: '2026-07-13T08:41:00Z',
  },
  {
    id: 'sc-05',
    procedureId: 'proc-damp-mould',
    name: 'Connector unavailable',
    description: 'NEC Housing returns 502 — should queue with resident acknowledgement.',
    expectedOutcome: 'Retry with backoff, notify resident of expected delay.',
    gates: { Intent: 'pass', Capture: 'pass', Policy: 'pass', Consent: 'pass', Connector: 'warn', Notify: 'pass', Outcome: 'pass' },
    latestRun: '2026-07-13T08:41:00Z',
  },
];

export function scenariosForProcedure(id: string): AssuranceScenario[] {
  return SCENARIOS.filter((s) => s.procedureId === id);
}

// ---------------------------------------------------------------
// Release manager (PRD-09) — release candidates + gates.
// ---------------------------------------------------------------

export interface ReleaseGateStatus {
  label: string;
  status: 'pass' | 'fail' | 'warn' | 'pending';
  detail: string;
}

export interface Release {
  id: string;
  procedureId: string;
  version: string;
  status: 'draft' | 'staged' | 'blocked' | 'released';
  createdAt: string;
  summary: string;
  changes: string[];
  gates: ReleaseGateStatus[];
}

export const RELEASES: Release[] = [
  {
    id: 'rel-1-5',
    procedureId: 'proc-damp-mould',
    version: 'v1.5',
    status: 'blocked',
    createdAt: '2026-07-11T14:00:00Z',
    summary: 'Improved vulnerability prompt, tighter photo guidance, retry logic on NEC.',
    changes: [
      'New capture prompt for household vulnerabilities',
      'Photo upload: max 3 → 5, adds compression',
      'Connector: NEC retry 2 → 3 with 2s → 8s backoff',
    ],
    gates: [
      { label: 'Assurance scenarios',  status: 'fail', detail: '1 of 5 fails: "no photos + declared vulnerability"' },
      { label: 'Policy conformance',    status: 'pass', detail: "Awaab's Law + safeguarding pass" },
      { label: 'Data protection',       status: 'pass', detail: 'DPIA delta signed by DPO' },
      { label: 'Connector budget',      status: 'warn', detail: '+£120/mo estimated at current volume' },
      { label: 'Owner sign-off',        status: 'pending', detail: 'Housing Service Owner review required' },
    ],
  },
  {
    id: 'rel-1-4',
    procedureId: 'proc-damp-mould',
    version: 'v1.4',
    status: 'released',
    createdAt: '2026-06-24T09:00:00Z',
    summary: 'Current live version.',
    changes: [],
    gates: [
      { label: 'Assurance scenarios', status: 'pass', detail: '5/5 pass' },
      { label: 'Policy conformance',   status: 'pass', detail: 'Pass' },
      { label: 'Data protection',      status: 'pass', detail: 'Pass' },
      { label: 'Connector budget',     status: 'pass', detail: 'Within budget' },
      { label: 'Owner sign-off',       status: 'pass', detail: 'Signed off by Housing Service Owner' },
    ],
  },
];

export function releasesForProcedure(id: string): Release[] {
  return RELEASES.filter((r) => r.procedureId === id);
}
