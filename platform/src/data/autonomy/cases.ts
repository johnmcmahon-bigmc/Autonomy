/**
 * Caseworker cases (PRD-04) and resident conversations (PRD-03).
 * Cross-references executions so a caseworker sees the same trace
 * as the operator, plus the resident-facing conversation.
 */

export interface CaseNote {
  id: string;
  author: string;
  role: string;
  at: string;
  body: string;
}

export interface CaseworkerCase {
  id: string;
  serviceId: string;
  executionId: string;
  residentName: string;
  address: string;
  status: 'new' | 'in_progress' | 'awaiting_resident' | 'closed';
  priority: 'p1' | 'p2' | 'p3';
  openedAt: string;
  slaDueAt: string;
  summary: string;
  nextAction: string;
  notes: CaseNote[];
  contextChips: { label: string; detail: string }[];
}

export interface ResidentTurn {
  id: string;
  from: 'resident' | 'agent';
  at: string;
  text: string;
  attachments?: { label: string; kind: 'photo' | 'doc' }[];
  quickReplies?: string[];
}

export interface ResidentConversation {
  id: string;
  executionId: string;
  serviceLabel: string;   // "Camden Housing"
  residentName: string;
  status: 'active' | 'awaiting_council' | 'closed';
  caseReference?: string;
  turns: ResidentTurn[];
}

const NOW = Date.parse('2026-07-13T09:00:00Z');
const iso = (m: number) => new Date(NOW + m * 60_000).toISOString();

export const CASES: CaseworkerCase[] = [
  {
    id: 'case-vs-01',
    serviceId: 'victim-support',
    executionId: 'exe-vs-01',
    residentName: 'A. R. (victim)',
    address: 'Case VS-2025-02415',
    status: 'awaiting_resident',
    priority: 'p1',
    openedAt: iso(-38),
    slaDueAt: iso(24 * 60 - 38),
    summary:
      'Victim asked for an update after the plea hearing. Safe contact could not be confirmed — suspect may share the household. Reply held for Witness Care Officer review.',
    nextAction: 'Witness Care Officer to confirm a safe contact route, then send the update.',
    contextChips: [
      { label: 'Victims’ Code', detail: 'Right to information (Right 6)' },
      { label: 'Safe contact', detail: 'Unconfirmed — held for review' },
      { label: 'Assigned', detail: 'S. Ahmed (WCO)' },
      { label: 'Case stage', detail: 'Post-plea, awaiting trial date' },
    ],
    notes: [
      { id: 'n1', author: 'Vee agent', role: 'Autonomy', at: iso(-38),
        body: 'Identity confirmed. Safe-contact gate blocked reply — routed to Witness Care Officer.' },
      { id: 'n2', author: 'S. Ahmed', role: 'Witness Care Officer', at: iso(-15),
        body: 'Reviewing preferred contact method with the victim before we send the hearing outcome.' },
    ],
  },
  {
    id: 'case-vs-04',
    serviceId: 'victim-support',
    executionId: 'exe-vs-04',
    residentName: 'J. P. (victim)',
    address: 'Case VS-2025-02290',
    status: 'in_progress',
    priority: 'p2',
    openedAt: iso(-6 * 60),
    slaDueAt: iso(24 * 60 - 6 * 60),
    summary:
      'Victim anxious about attending Crown Court on 22 Jul. Special measures (screen + separate entrance) requested and confirmed. Familiarisation visit offered.',
    nextAction: 'Confirm familiarisation visit date and send the “what to expect” guide.',
    contextChips: [
      { label: 'Hearing', detail: '22 Jul · Crown Court' },
      { label: 'Special measures', detail: 'Screen + separate entrance' },
      { label: 'Victims’ Code', detail: 'Right to information (Right 6)' },
    ],
    notes: [
      { id: 'n1', author: 'Vee agent', role: 'Autonomy', at: iso(-6 * 60),
        body: 'Retrieved hearing details, requested special measures and sent the “what to expect” guide.' },
    ],
  },
  {
    id: 'case-1001',
    serviceId: 'housing',
    executionId: 'exe-1001',
    residentName: 'A. Okafor',
    address: '12 Rowan House, Camden Town',
    status: 'awaiting_resident',
    priority: 'p1',
    openedAt: iso(-42),
    slaDueAt: iso(24 * 60 - 42),
    summary:
      'Damp on bathroom ceiling, spreading. Resident has asthma (declared). Photos attached. Awaiting duty manager approval.',
    nextAction: 'Duty manager approval → dispatch inspector within 24h.',
    contextChips: [
      { label: 'Vulnerability', detail: 'Asthma declared' },
      { label: "Awaab's Law", detail: '24h clock — 22h 18m remaining' },
      { label: 'Tenancy', detail: 'Secure tenant since 2018' },
      { label: 'Prior reports', detail: '1 (2024 — resolved)' },
    ],
    notes: [
      { id: 'n1', author: 'Vee agent', role: 'Autonomy', at: iso(-42),
        body: 'Intake completed. Vulnerability flag raised — routed for duty manager approval.' },
      { id: 'n2', author: 'L. Hayes', role: 'D&M Specialist', at: iso(-20),
        body: 'Reviewed photos — visible black mould on plaster. Recommend priority inspection.' },
    ],
  },
  {
    id: 'case-1004',
    serviceId: 'housing',
    executionId: 'exe-1004',
    residentName: 'J. Doherty',
    address: '7 Bramley House, Somers Town',
    status: 'in_progress',
    priority: 'p1',
    openedAt: iso(-180),
    slaDueAt: iso(24 * 60 - 180),
    summary: 'Damp in child\'s bedroom. Child has asthma. Specialist inspection booked for 15 Jul.',
    nextAction: 'Confirm inspection, follow up with repair scope.',
    contextChips: [
      { label: 'Vulnerability', detail: 'Child with asthma' },
      { label: "Awaab's Law", detail: '24h clock met — inspection booked' },
      { label: 'Assigned', detail: 'L. Hayes' },
    ],
    notes: [
      { id: 'n1', author: 'Vee agent', role: 'Autonomy', at: iso(-180),
        body: 'Escalated to specialist queue with full transcript + photos.' },
      { id: 'n2', author: 'L. Hayes', role: 'D&M Specialist', at: iso(-120),
        body: 'Contacted resident. Inspection booked 15 Jul 10:00.' },
    ],
  },
];

export function casesForService(serviceId: string): CaseworkerCase[] {
  return CASES.filter((c) => c.serviceId === serviceId);
}
export function getCase(id: string | undefined): CaseworkerCase | undefined {
  return id ? CASES.find((c) => c.id === id) : undefined;
}

export const CONVERSATIONS: ResidentConversation[] = [
  {
    id: 'conv-vs-01',
    executionId: 'exe-vs-01',
    serviceLabel: 'Victim Support',
    residentName: 'A. R.',
    status: 'awaiting_council',
    caseReference: 'VS-2025-02415',
    turns: [
      { id: 't1', from: 'resident', at: iso(-40),
        text: 'Hi, can you tell me what happened at the hearing yesterday? I didn\'t want to be there in person.' },
      { id: 't2', from: 'agent', at: iso(-40),
        text: 'Of course — I can help with that. So I can keep you safe, can I first check the best way to reach you? Is it okay to send details to this number?' },
      { id: 't3', from: 'resident', at: iso(-39),
        text: 'Not really — he sometimes sees my phone. Can you not put anything about the case in a message?',
        quickReplies: ['Call me instead', 'Use my email', 'Speak to my officer'] },
      { id: 't4', from: 'agent', at: iso(-39),
        text: 'Thank you for telling me — that\'s really important. I won\'t send any case details by message. I\'m passing this to your Witness Care Officer, Samira, so she can agree a safe way to share the update with you. She\'ll be in touch shortly.' },
      { id: 't5', from: 'resident', at: iso(-38), text: 'Okay, thank you.' },
    ],
  },
  {
    id: 'conv-1001',
    executionId: 'exe-1001',
    serviceLabel: 'Camden Housing',
    residentName: 'A. Okafor',
    status: 'awaiting_council',
    caseReference: 'CN-88421',
    turns: [
      { id: 't1', from: 'resident', at: iso(-45),
        text: 'Hi, there is black mould spreading on my bathroom ceiling. I have asthma and it\'s getting worse.' },
      { id: 't2', from: 'agent', at: iso(-45),
        text: 'I\'m sorry to hear that. I can help you report this. Can you confirm the address is 12 Rowan House, Camden Town?' },
      { id: 't3', from: 'resident', at: iso(-44), text: 'Yes, that\'s right.' },
      { id: 't4', from: 'agent', at: iso(-44),
        text: 'Thank you. Because you\'ve told me you have asthma, this is treated under Awaab\'s Law — we\'ll respond within 24 hours. Can you send a photo of the affected area?' },
      { id: 't5', from: 'resident', at: iso(-43),
        text: 'Here you go.',
        attachments: [{ label: 'bathroom-ceiling.jpg', kind: 'photo' }] },
      { id: 't6', from: 'agent', at: iso(-42),
        text: 'Got it, thank you. I\'ve opened case CN-88421. Because you\'ve declared asthma, a duty manager is reviewing this now to arrange an inspector visit within 24 hours. You\'ll get an SMS confirmation shortly.' },
      { id: 't7', from: 'resident', at: iso(-30),
        text: 'How long until someone comes out?',
        quickReplies: ['Check status', 'Speak to a person', 'Add more info'] },
      { id: 't8', from: 'agent', at: iso(-30),
        text: 'The 24-hour clock started at 08:18 — we have 22 hours remaining. Our duty manager is reviewing your case now. Would you like me to text you when it\'s been approved?' },
    ],
  },
];

export function getConversation(id: string | undefined): ResidentConversation | undefined {
  return id ? CONVERSATIONS.find((c) => c.id === id) : undefined;
}
