/**
 * Public Sector demo templates. Each template is a StarDefinition-compatible
 * object with a canvas_data payload that renders on the existing React Flow
 * canvas. No execution — visual/narrative only.
 *
 * PRD 18 — Phase 0 Demo Template Pack. Every routine follows the same
 * "conversation shape": a synchronous conversation lane (trigger → intent
 * router → capture → invoke) that hands off (dotted edge) to the asynchronous
 * operational lane (data → think → policy → system update → handback →
 * delivery → end), with a live-case escalation off the router's low-confidence
 * branch and the policy gate's deny branch.
 */

import type { StarDefinition } from '@/types/stars';

export type PublicSectorDomain =
  | 'housing'
  | 'benefits'
  | 'planning'
  | 'waste'
  | 'justice'
  | 'cross_sector';

export interface PublicSectorTemplate {
  id: string;
  domain: PublicSectorDomain;
  title: string;
  summary: string;
  star: StarDefinition;
}

const now = () => new Date().toISOString();
const CONV_ACCENT = '#0E7490';

export function stubStar(overrides: Partial<StarDefinition>): StarDefinition {
  return {
    id: overrides.id ?? `ps-${Math.random().toString(36).slice(2, 8)}`,
    organization_id: 'demo',
    product_id: null,
    name: overrides.name ?? 'Untitled Service Routine',
    description: overrides.description ?? '',
    direction: 'cross_functional',
    trigger_type: 'event',
    trigger_config: {},
    context_scope: [],
    action_chain: [],
    autonomy_level: 'notify',
    delivery_channels: ['govuk_notify'],
    enabled: false,
    canvas_data: overrides.canvas_data ?? { nodes: [], edges: [] },
    brand_voice_uk: true,
    created_by: null,
    created_at: now(),
    updated_at: now(),
    ...overrides,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Conversation-shape factory
// Produces a full "front door + governed DAG" canvas from a small config so
// every PRD-18 template shares the same visual language.
// ─────────────────────────────────────────────────────────────────────────────

interface ConvCanvasConfig {
  serviceArea: string;
  candidateProcedures: string[];
  captureLabel: string;
  captureFields: number;
  procedureName: string;
  procedureVersion?: string;
  procedureId: string;

  dataLabel: string;
  dataSource: string;
  dataObjects: string[];

  thinkLabel: string;

  policyName: string;
  policyId: string;
  policySeverity?: 'advisory' | 'blocking' | 'critical';

  updateLabel: string;
  updateChannel: string;
  updateObject: string;
  updateAction?: 'create' | 'update';

  handbackLabel: string;
  handbackType?: string;

  deliveryLabel: string;
  deliveryChannels: Array<'sms' | 'email' | 'letter'>;

  escalationLabel: string;
  escalationDestination: string;
  escalationSla?: string;

  triggerLabel?: string;
  triggerChannel?: string;
  endLabel?: string;
}

function makeConversationCanvas(c: ConvCanvasConfig) {
  return {
    nodes: [
      { id: 'conv-trigger', type: 'conversationTriggerNode', position: { x: 0, y: 40 },
        data: { label: c.triggerLabel ?? 'Resident message', channel: c.triggerChannel ?? 'web_chat', actor: 'Resident' } },
      { id: 'router', type: 'intentRouterNode', position: { x: 300, y: 40 },
        data: { label: `Route ${c.serviceArea.toLowerCase()} conversation`, serviceArea: c.serviceArea, confidenceThreshold: 0.82, candidateProcedures: c.candidateProcedures } },
      { id: 'capture', type: 'captureClarifyNode', position: { x: 600, y: 40 },
        data: { label: c.captureLabel, procedureId: c.procedureId, procedureName: c.procedureName, fields: Array.from({ length: c.captureFields }, (_, i) => i + 1) } },
      { id: 'invoke', type: 'procedureInvocationNode', position: { x: 900, y: 40 },
        data: { label: `Start ${c.procedureName}`, procedureId: c.procedureId, procedureName: c.procedureName, procedureVersion: c.procedureVersion ?? 'v1.0' } },

      { id: 'escalation', type: 'conversationEscalationNode', position: { x: 300, y: 320 },
        data: { label: c.escalationLabel, destination: c.escalationDestination, slaTarget: c.escalationSla ?? '4 hours' } },

      { id: 'ds', type: 'dataSourceNode', position: { x: 900, y: 340 },
        data: { label: c.dataLabel, source: c.dataSource, objects: c.dataObjects } },
      { id: 'think', type: 'thinkNode', position: { x: 1180, y: 340 },
        data: { label: c.thinkLabel, mode: 'structured' } },
      { id: 'policy', type: 'policyGateNode', position: { x: 1460, y: 340 },
        data: { label: c.policyName, policyId: c.policyId, policyName: c.policyName, severity: c.policySeverity ?? 'blocking', onViolation: 'human_review' } },
      { id: 'update', type: 'systemUpdateNode', position: { x: 1760, y: 200 },
        data: { label: c.updateLabel, channel: c.updateChannel, primaryObject: c.updateObject, logicalAction: c.updateAction ?? 'create' } },
      { id: 'handback', type: 'conversationHandbackNode', position: { x: 1760, y: 470 },
        data: { label: c.handbackLabel, handbackType: c.handbackType ?? 'Evidence request', recipient: 'Resident' } },
      { id: 'deliver', type: 'deliveryNode', position: { x: 2060, y: 320 },
        data: { label: c.deliveryLabel, channel: 'govuk_notify', veeDestinations: c.deliveryChannels } },
      { id: 'end', type: 'endNode', position: { x: 2340, y: 320 }, data: { label: c.endLabel ?? 'Case tracked' } },
    ],
    edges: [
      { id: 'c1', source: 'conv-trigger', sourceHandle: 'out', target: 'router' },
      { id: 'c2', source: 'router', sourceHandle: 'out', target: 'capture' },
      { id: 'c3', source: 'router', sourceHandle: 'fallback', target: 'escalation', label: 'low confidence' },
      { id: 'c4', source: 'capture', sourceHandle: 'out', target: 'invoke' },
      { id: 'c5', source: 'invoke', sourceHandle: 'out', target: 'ds', animated: true, style: { strokeDasharray: '6 4', stroke: CONV_ACCENT } },
      { id: 'c6', source: 'ds', target: 'think' },
      { id: 'c7', source: 'think', target: 'policy' },
      { id: 'c8', source: 'policy', sourceHandle: 'allow', target: 'update' },
      { id: 'c9', source: 'policy', sourceHandle: 'deny', target: 'escalation' },
      { id: 'c10', source: 'update', target: 'handback' },
      { id: 'c11', source: 'update', target: 'deliver' },
      { id: 'c12', source: 'handback', sourceHandle: 'out', target: 'deliver' },
      { id: 'c13', source: 'deliver', target: 'end' },
    ],
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Damp & Mould — hand-composed canonical example (kept from original).
// ─────────────────────────────────────────────────────────────────────────────
const dampMouldCanvas = {
  nodes: [
    { id: 'conv-trigger', type: 'conversationTriggerNode', position: { x: 0, y: 40 },
      data: { label: 'Resident message', channel: 'web_chat', actor: 'Resident' } },
    { id: 'router', type: 'intentRouterNode', position: { x: 300, y: 40 },
      data: { label: 'Route housing conversation', serviceArea: 'Housing', confidenceThreshold: 0.82, candidateProcedures: ['proc-damp-mould', 'proc-emergency-repair', 'proc-repair-status'] } },
    { id: 'capture', type: 'captureClarifyNode', position: { x: 600, y: 40 },
      data: { label: 'Collect damp & mould details', procedureId: 'proc-damp-mould', procedureName: 'Damp & Mould Report', fields: [1,2,3,4,5,6,7,8] } },
    { id: 'invoke', type: 'procedureInvocationNode', position: { x: 900, y: 40 },
      data: { label: 'Start Damp & Mould procedure', procedureId: 'proc-damp-mould', procedureName: 'Damp & Mould Report', procedureVersion: 'v1.4' } },
    { id: 'escalation', type: 'conversationEscalationNode', position: { x: 300, y: 320 },
      data: { label: 'Escalate → specialist', destination: 'Damp & mould specialist queue', slaTarget: '2 hours' } },
    { id: 'ds-nec', type: 'dataSourceNode', position: { x: 900, y: 340 },
      data: { label: 'Tenancy & repair history', source: 'nec_housing', objects: ['tenancy', 'property', 'work_order', 'vulnerability_flag'] } },
    { id: 'think', type: 'thinkNode', position: { x: 1180, y: 340 },
      data: { label: 'Triage: mould vs condensation', mode: 'structured' } },
    { id: 'policy', type: 'policyGateNode', position: { x: 1460, y: 340 },
      data: { label: 'Awaab’s Law timescales', policyId: 'pol-awaab', policyName: 'Awaab’s Law — damp & mould', severity: 'critical', onViolation: 'human_review' } },
    { id: 'update', type: 'systemUpdateNode', position: { x: 1760, y: 200 },
      data: { label: 'Raise hazard work order', channel: 'nec_housing', primaryObject: 'work_order', logicalAction: 'create' } },
    { id: 'handback', type: 'conversationHandbackNode', position: { x: 1760, y: 470 },
      data: { label: 'Ask resident for photos', handbackType: 'Evidence request', recipient: 'Resident' } },
    { id: 'deliver', type: 'deliveryNode', position: { x: 2060, y: 320 },
      data: { label: 'Update resident', channel: 'govuk_notify', veeDestinations: ['sms', 'email'] } },
    { id: 'end', type: 'endNode', position: { x: 2340, y: 320 }, data: { label: 'Case tracked' } },
  ],
  edges: [
    { id: 'c1', source: 'conv-trigger', sourceHandle: 'out', target: 'router' },
    { id: 'c2', source: 'router', sourceHandle: 'out', target: 'capture' },
    { id: 'c3', source: 'router', sourceHandle: 'fallback', target: 'escalation', label: 'low confidence' },
    { id: 'c4', source: 'capture', sourceHandle: 'out', target: 'invoke' },
    { id: 'c5', source: 'invoke', sourceHandle: 'out', target: 'ds-nec', animated: true, style: { strokeDasharray: '6 4', stroke: CONV_ACCENT } },
    { id: 'c6', source: 'ds-nec', target: 'think' },
    { id: 'c7', source: 'think', target: 'policy' },
    { id: 'c8', source: 'policy', sourceHandle: 'allow', target: 'update' },
    { id: 'c9', source: 'policy', sourceHandle: 'deny', target: 'escalation' },
    { id: 'c10', source: 'update', target: 'handback' },
    { id: 'c11', source: 'update', target: 'deliver' },
    { id: 'c12', source: 'handback', sourceHandle: 'out', target: 'deliver' },
    { id: 'c13', source: 'deliver', target: 'end' },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Housing Concierge (kept — the pre-conversation-shape example, useful as a
// counterpoint that shows the operational-only DAG).
// ─────────────────────────────────────────────────────────────────────────────
const housingCanvas = {
  nodes: [
    { id: 'trigger', type: 'triggerNode', position: { x: 0, y: 160 },
      data: { triggerType: 'event', label: 'Repair reported', sublabel: 'citizen_form' } },
    { id: 'ds-tenancy', type: 'dataSourceNode', position: { x: 260, y: 40 },
      data: { label: 'Tenancy record', source: 'nec_housing', objects: ['tenancy', 'property'] } },
    { id: 'ds-history', type: 'dataSourceNode', position: { x: 260, y: 280 },
      data: { label: 'Repair history', source: 'nec_housing', objects: ['work_order'] } },
    { id: 'think', type: 'thinkNode', position: { x: 540, y: 160 },
      data: { label: 'Triage & classify', mode: 'structured' } },
    { id: 'policy', type: 'policyGateNode', position: { x: 820, y: 160 },
      data: { label: 'Vulnerable-tenant check', policyId: 'pol-safeguarding-child', policyName: 'Safeguarding — child at risk' } },
    { id: 'update', type: 'systemUpdateNode', position: { x: 1100, y: 40 },
      data: { label: 'Raise work order', channel: 'nec_housing', primaryObject: 'work_order', logicalAction: 'create' } },
    { id: 'deliver', type: 'deliveryNode', position: { x: 1100, y: 280 },
      data: { label: 'Notify tenant', channel: 'govuk_notify', veeDestinations: ['sms', 'email'] } },
  ],
  edges: [
    { id: 'e1', source: 'trigger', target: 'ds-tenancy' },
    { id: 'e2', source: 'trigger', target: 'ds-history' },
    { id: 'e3', source: 'ds-tenancy', target: 'think' },
    { id: 'e4', source: 'ds-history', target: 'think' },
    { id: 'e5', source: 'think', target: 'policy' },
    { id: 'e6', source: 'policy', sourceHandle: 'allow', target: 'update' },
    { id: 'e7', source: 'update', target: 'deliver' },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Cross-sector minimal shapes.
// ─────────────────────────────────────────────────────────────────────────────

const generalEnquiryCanvas = {
  nodes: [
    { id: 'trigger', type: 'conversationTriggerNode', position: { x: 0, y: 120 },
      data: { label: 'Resident asks a question', channel: 'web_chat', actor: 'Resident' } },
    { id: 'router', type: 'intentRouterNode', position: { x: 300, y: 120 },
      data: { label: 'Classify enquiry', serviceArea: 'Cross-sector', confidenceThreshold: 0.75, candidateProcedures: ['proc-answer-only'] } },
    { id: 'response', type: 'conversationResponseNode', position: { x: 600, y: 120 },
      data: { label: 'Grounded answer', tone: 'Plain English, age 9', grounded: true } },
    { id: 'escalation', type: 'conversationEscalationNode', position: { x: 600, y: 340 },
      data: { label: 'Transfer to contact centre', destination: 'General enquiries queue', slaTarget: '1 business day' } },
    { id: 'end', type: 'endNode', position: { x: 900, y: 120 }, data: { label: 'Answered' } },
  ],
  edges: [
    { id: 'g1', source: 'trigger', sourceHandle: 'out', target: 'router' },
    { id: 'g2', source: 'router', sourceHandle: 'out', target: 'response' },
    { id: 'g3', source: 'router', sourceHandle: 'fallback', target: 'escalation', label: 'low confidence' },
    { id: 'g4', source: 'response', sourceHandle: 'out', target: 'end' },
  ],
};

const humanEscalationCanvas = {
  nodes: [
    { id: 'trigger', type: 'conversationTriggerNode', position: { x: 0, y: 120 },
      data: { label: 'Resident asks for a person', channel: 'web_chat', actor: 'Resident' } },
    { id: 'router', type: 'intentRouterNode', position: { x: 300, y: 120 },
      data: { label: 'Route to the right team', serviceArea: 'Cross-sector', confidenceThreshold: 0.7, candidateProcedures: [] } },
    { id: 'escalation', type: 'conversationEscalationNode', position: { x: 600, y: 120 },
      data: { label: 'Live handover to a human', destination: 'Duty officer', slaTarget: 'Immediate' } },
    { id: 'end', type: 'endNode', position: { x: 900, y: 120 }, data: { label: 'Handed over' } },
  ],
  edges: [
    { id: 'h1', source: 'trigger', sourceHandle: 'out', target: 'router' },
    { id: 'h2', source: 'router', sourceHandle: 'out', target: 'escalation' },
    { id: 'h3', source: 'router', sourceHandle: 'fallback', target: 'escalation' },
    { id: 'h4', source: 'escalation', sourceHandle: 'out', target: 'end' },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Registry
// ─────────────────────────────────────────────────────────────────────────────

export const PUBLIC_SECTOR_TEMPLATES: PublicSectorTemplate[] = [
  // ─── Housing ───────────────────────────────────────────────────────────────
  {
    id: 'damp-mould-awaab',
    domain: 'housing',
    title: 'Damp & Mould — Awaab pathway',
    summary: 'Conversational front door → intent routing → capture → governed procedure, with an Awaab’s-Law policy gate, evidence handback and live-case escalation.',
    star: stubStar({ id: 'damp-mould-awaab', name: 'Damp & Mould — Awaab Pathway',
      description: 'A resident reports mould in conversation. Vee routes the intent, captures the required details and consent, then hands off to a governed procedure that checks the tenancy, applies Awaab’s-Law timescales, raises a hazard work order, requests photo evidence and keeps the resident updated — escalating vulnerable or low-confidence cases to the specialist team.',
      canvas_data: dampMouldCanvas }),
  },
  {
    id: 'housing-concierge',
    domain: 'housing',
    title: 'Housing Concierge',
    summary: 'Repairs triage, contractor dispatch and tenant update — end to end, with a safeguarding gate.',
    star: stubStar({ id: 'housing-concierge', name: 'Housing Concierge',
      description: 'Triage a reported repair, check the tenant record, apply the safeguarding policy, dispatch a work order and notify the tenant on GOV.UK Notify.',
      canvas_data: housingCanvas }),
  },
  {
    id: 'housing-emergency-repair',
    domain: 'housing',
    title: 'Emergency repair',
    summary: 'Out-of-hours emergency (loss of heat, water, security) — 24-hour SLA, out-of-hours contractor dispatch and vulnerable-tenant escalation.',
    star: stubStar({ id: 'housing-emergency-repair', name: 'Emergency Repair',
      description: 'Resident reports a loss of heat, water, power or security. The router classifies as emergency and the procedure applies the 24-hour SLA policy, dispatches the out-of-hours contractor and confirms attendance.',
      canvas_data: makeConversationCanvas({
        serviceArea: 'Housing', candidateProcedures: ['proc-emergency-repair', 'proc-damp-mould'],
        captureLabel: 'Emergency triage questions', captureFields: 6,
        procedureName: 'Emergency Repair', procedureVersion: 'v2.1', procedureId: 'proc-emergency-repair',
        dataLabel: 'Tenancy + vulnerabilities', dataSource: 'nec_housing', dataObjects: ['tenancy', 'property', 'vulnerability_flag'],
        thinkLabel: 'Classify emergency category',
        policyName: '24-hour emergency SLA', policyId: 'pol-emergency-sla', policySeverity: 'critical',
        updateLabel: 'Dispatch OOH contractor', updateChannel: 'nec_housing', updateObject: 'work_order',
        handbackLabel: 'Confirm someone will be home', handbackType: 'Access confirmation',
        deliveryLabel: 'Confirm attendance window', deliveryChannels: ['sms'],
        escalationLabel: 'Escalate → duty manager', escalationDestination: 'OOH duty manager', escalationSla: '30 minutes',
        endLabel: 'Contractor en route',
      })}),
  },
  {
    id: 'housing-repair-status-chase',
    domain: 'housing',
    title: 'Repair status chase',
    summary: 'Resident asks “what’s happening with my repair?” — grounded answer from system data with a live escalation path.',
    star: stubStar({ id: 'housing-repair-status-chase', name: 'Repair Status Chase',
      description: 'Look up open work orders for the tenant, explain the current status in plain English, and offer to escalate if the SLA has slipped.',
      canvas_data: makeConversationCanvas({
        serviceArea: 'Housing', candidateProcedures: ['proc-repair-status'],
        captureLabel: 'Confirm address & job reference', captureFields: 2,
        procedureName: 'Repair Status', procedureVersion: 'v1.2', procedureId: 'proc-repair-status',
        dataLabel: 'Open work orders', dataSource: 'nec_housing', dataObjects: ['work_order', 'appointment'],
        thinkLabel: 'Summarise status vs SLA',
        policyName: 'SLA-slippage escalation', policyId: 'pol-sla-slip',
        updateLabel: 'Log status enquiry', updateChannel: 'nec_housing', updateObject: 'case_note', updateAction: 'create',
        handbackLabel: 'Offer to rebook appointment', handbackType: 'Appointment offer',
        deliveryLabel: 'Send status summary', deliveryChannels: ['sms', 'email'],
        escalationLabel: 'Escalate → repairs coordinator', escalationDestination: 'Repairs coordination team', escalationSla: '2 hours',
        endLabel: 'Answered',
      })}),
  },
  {
    id: 'housing-no-access-chase',
    domain: 'housing',
    title: 'No-access chase',
    summary: 'Contractor reports “no access” — Vee re-engages the resident, offers new slots and applies the no-access policy.',
    star: stubStar({ id: 'housing-no-access-chase', name: 'No-Access Chase',
      description: 'Triggered by a contractor no-access report. The procedure re-engages the tenant, offers alternative slots and, on repeated no-access, applies the tenancy no-access policy.',
      canvas_data: makeConversationCanvas({
        serviceArea: 'Housing', candidateProcedures: ['proc-no-access'],
        captureLabel: 'Reason & new availability', captureFields: 3,
        procedureName: 'No-Access Chase', procedureVersion: 'v1.1', procedureId: 'proc-no-access',
        dataLabel: 'Missed appointments', dataSource: 'nec_housing', dataObjects: ['work_order', 'appointment', 'contractor_note'],
        thinkLabel: 'Detect repeat no-access pattern',
        policyName: 'Tenancy — no-access after three attempts', policyId: 'pol-no-access',
        updateLabel: 'Rebook or flag tenancy', updateChannel: 'nec_housing', updateObject: 'appointment', updateAction: 'update',
        handbackLabel: 'Offer alternative slots', handbackType: 'Appointment offer',
        deliveryLabel: 'Confirm new appointment', deliveryChannels: ['sms', 'letter'],
        escalationLabel: 'Escalate → housing officer', escalationDestination: 'Neighbourhood housing officer',
        triggerLabel: 'Contractor no-access', triggerChannel: 'contractor',
        endLabel: 'Rebooked or flagged',
      })}),
  },
  {
    id: 'housing-complaint-risk',
    domain: 'housing',
    title: 'Complaint risk escalation',
    summary: 'Detect complaint language mid-conversation, apply the Housing Ombudsman Complaint Handling Code and escalate cleanly.',
    star: stubStar({ id: 'housing-complaint-risk', name: 'Complaint Risk Escalation',
      description: 'When resident language crosses the complaint threshold, apply the Housing Ombudsman Complaint Handling Code and route to the complaints team with full context.',
      canvas_data: makeConversationCanvas({
        serviceArea: 'Housing', candidateProcedures: ['proc-complaint-triage'],
        captureLabel: 'Confirm complaint & desired outcome', captureFields: 4,
        procedureName: 'Complaint Triage', procedureVersion: 'v1.0', procedureId: 'proc-complaint-triage',
        dataLabel: 'Case history & prior contacts', dataSource: 'civica_cx_housing', dataObjects: ['case', 'contact', 'work_order'],
        thinkLabel: 'Detect Stage 1 vs Stage 2',
        policyName: 'Ombudsman Complaint Handling Code', policyId: 'pol-ombudsman-chc', policySeverity: 'critical',
        updateLabel: 'Log Stage 1 complaint', updateChannel: 'civica_cx_housing', updateObject: 'complaint',
        handbackLabel: 'Confirm complaint scope', handbackType: 'Confirmation',
        deliveryLabel: 'Acknowledge within 5 working days', deliveryChannels: ['email', 'letter'],
        escalationLabel: 'Escalate → complaints team', escalationDestination: 'Complaints team', escalationSla: '10 working days',
        endLabel: 'Complaint logged',
      })}),
  },
  {
    id: 'housing-void-inspection',
    domain: 'housing',
    title: 'Void inspection',
    summary: 'Empty-property intake — schedule inspection, apply void turnaround policy, notify next tenant queue.',
    star: stubStar({ id: 'housing-void-inspection', name: 'Void Inspection',
      description: 'Triggered when a property is marked void. Schedule the inspection, apply the void turnaround policy and keep the allocations team informed.',
      canvas_data: makeConversationCanvas({
        serviceArea: 'Housing', candidateProcedures: ['proc-void-inspection'],
        captureLabel: 'Property condition & keys', captureFields: 5,
        procedureName: 'Void Inspection', procedureVersion: 'v1.0', procedureId: 'proc-void-inspection',
        dataLabel: 'Void property record', dataSource: 'nec_housing', dataObjects: ['property', 'void_case', 'asset'],
        thinkLabel: 'Estimate works & turnaround',
        policyName: 'Void turnaround target — 28 days', policyId: 'pol-void-turnaround',
        updateLabel: 'Schedule inspection', updateChannel: 'nec_housing', updateObject: 'inspection',
        handbackLabel: 'Confirm keys with housing officer', handbackType: 'Confirmation',
        deliveryLabel: 'Notify allocations team', deliveryChannels: ['email'],
        escalationLabel: 'Escalate → asset manager', escalationDestination: 'Asset management',
        triggerLabel: 'Property marked void', triggerChannel: 'nec_housing',
        endLabel: 'Inspection scheduled',
      })}),
  },

  // ─── Revenues & Benefits ──────────────────────────────────────────────────
  {
    id: 'revs-direct-debit-setup',
    domain: 'benefits',
    title: 'Council Tax — direct debit setup',
    summary: 'Resident sets up a Council Tax direct debit through conversation, subject to authentication and payment-mandate policy gates.',
    star: stubStar({ id: 'revs-direct-debit-setup', name: 'Council Tax Direct Debit Setup',
      description: 'Authenticated resident sets up or amends a Council Tax direct debit. The procedure enforces the payment-mandate and data-minimisation policies before writing to the revenues system and confirming on GOV.UK Notify.',
      canvas_data: makeConversationCanvas({
        serviceArea: 'Revenues & Benefits', candidateProcedures: ['proc-ct-direct-debit'],
        captureLabel: 'Account, sort code & date', captureFields: 4,
        procedureName: 'Direct Debit Setup', procedureVersion: 'v1.0', procedureId: 'proc-ct-direct-debit',
        dataLabel: 'Council Tax account', dataSource: 'capita_academy', dataObjects: ['ct_account', 'billing_cycle'],
        thinkLabel: 'Validate account & instalment plan',
        policyName: 'BACS direct debit mandate', policyId: 'pol-bacs-dd', policySeverity: 'critical',
        updateLabel: 'Create DD mandate', updateChannel: 'capita_academy', updateObject: 'payment_mandate',
        handbackLabel: 'Confirm identity (step-up auth)', handbackType: 'Authentication',
        deliveryLabel: 'Send DD confirmation letter', deliveryChannels: ['letter', 'email'],
        escalationLabel: 'Escalate → revenues officer', escalationDestination: 'Revenues team',
        endLabel: 'Direct debit active',
      })}),
  },
  {
    id: 'revs-change-of-circumstances',
    domain: 'benefits',
    title: 'Change of circumstances',
    summary: 'Household change (income, occupancy, work) — recalculate entitlement, apply statutory and data-minimisation policies, caseworker approval.',
    star: stubStar({ id: 'revs-change-of-circumstances', name: 'Change of Circumstances',
      description: 'Pick up a change reported through the conversation, recalculate the award, apply statutory and data-minimisation policies, and secure caseworker approval before the adjustment is posted.',
      canvas_data: makeConversationCanvas({
        serviceArea: 'Revenues & Benefits', candidateProcedures: ['proc-change-of-circumstances'],
        captureLabel: 'Describe the change & evidence', captureFields: 6,
        procedureName: 'Change of Circumstances', procedureVersion: 'v1.3', procedureId: 'proc-change-of-circumstances',
        dataLabel: 'Claim & household record', dataSource: 'capita_academy', dataObjects: ['claim', 'household', 'income'],
        thinkLabel: 'Recalculate entitlement',
        policyName: 'UC Regs 2013 reg 21 — payment cycle', policyId: 'pol-ucr-change-notify', policySeverity: 'critical',
        updateLabel: 'Adjust award', updateChannel: 'capita_academy', updateObject: 'claim', updateAction: 'update',
        handbackLabel: 'Request supporting documents', handbackType: 'Evidence request',
        deliveryLabel: 'Notify claimant of new award', deliveryChannels: ['letter', 'sms'],
        escalationLabel: 'Escalate → benefits caseworker', escalationDestination: 'Benefits caseworker',
        endLabel: 'Award updated',
      })}),
  },
  {
    id: 'revs-ctax-support-evidence',
    domain: 'benefits',
    title: 'Council Tax Support — evidence request',
    summary: 'Chase outstanding CTS evidence with plain-English reminders and a policy-gated final decision.',
    star: stubStar({ id: 'revs-ctax-support-evidence', name: 'CTS — Evidence Request',
      description: 'Chase outstanding Council Tax Support evidence with clear reminders, capture uploads, and apply the CTS scheme policy before the caseworker decision.',
      canvas_data: makeConversationCanvas({
        serviceArea: 'Revenues & Benefits', candidateProcedures: ['proc-cts-evidence'],
        captureLabel: 'Upload missing documents', captureFields: 3,
        procedureName: 'CTS Evidence Request', procedureVersion: 'v1.0', procedureId: 'proc-cts-evidence',
        dataLabel: 'CTS claim & outstanding items', dataSource: 'northgate_revs_bens', dataObjects: ['cts_claim', 'evidence_item'],
        thinkLabel: 'Check completeness against scheme',
        policyName: 'Local CTS scheme rules', policyId: 'pol-cts-scheme',
        updateLabel: 'Attach evidence to case', updateChannel: 'northgate_revs_bens', updateObject: 'evidence_item',
        handbackLabel: 'Ask for remaining items', handbackType: 'Evidence request',
        deliveryLabel: 'Send reminder or decision', deliveryChannels: ['letter', 'email'],
        escalationLabel: 'Escalate → welfare team', escalationDestination: 'Welfare team',
        triggerLabel: 'Evidence deadline approaching', triggerChannel: 'schedule',
        endLabel: 'Case updated',
      })}),
  },

  // ─── Planning ─────────────────────────────────────────────────────────────
  {
    id: 'planning-intake',
    domain: 'planning',
    title: 'Planning application intake',
    summary: 'Validate a submission, capture missing details, apply local-plan constraints and route to statutory consultees.',
    star: stubStar({ id: 'planning-intake', name: 'Planning — Application Intake',
      description: 'Applicant submits a planning application through conversation. Vee validates the submission, applies local-plan and validation policies and routes to the right statutory consultees.',
      canvas_data: makeConversationCanvas({
        serviceArea: 'Planning', candidateProcedures: ['proc-planning-intake'],
        captureLabel: 'Site, proposal, plans', captureFields: 7,
        procedureName: 'Planning Intake', procedureVersion: 'v1.2', procedureId: 'proc-planning-intake',
        dataLabel: 'Site history & constraints', dataSource: 'idox_uniform', dataObjects: ['application', 'site', 'constraint'],
        thinkLabel: 'Validate & classify',
        policyName: 'Validation checklist — local plan', policyId: 'pol-local-plan-validation',
        updateLabel: 'Register application', updateChannel: 'idox_uniform', updateObject: 'application', updateAction: 'update',
        handbackLabel: 'Ask for missing drawings', handbackType: 'Evidence request',
        deliveryLabel: 'Acknowledge applicant', deliveryChannels: ['email'],
        escalationLabel: 'Escalate → validation officer', escalationDestination: 'Planning validation team',
        endLabel: 'Application registered',
      })}),
  },
  {
    id: 'planning-missing-document',
    domain: 'planning',
    title: 'Missing document chase',
    summary: 'Application stalled on missing docs — Vee identifies gaps, asks the applicant precisely for what’s outstanding.',
    star: stubStar({ id: 'planning-missing-document', name: 'Missing Document Chase',
      description: 'When a planning application is stalled on validation, Vee identifies the exact missing documents and asks the applicant precisely for what is outstanding.',
      canvas_data: makeConversationCanvas({
        serviceArea: 'Planning', candidateProcedures: ['proc-planning-missing-doc'],
        captureLabel: 'Upload requested drawings', captureFields: 3,
        procedureName: 'Missing Document Chase', procedureVersion: 'v1.0', procedureId: 'proc-planning-missing-doc',
        dataLabel: 'Validation checklist state', dataSource: 'idox_uniform', dataObjects: ['application', 'checklist_item'],
        thinkLabel: 'Diff checklist vs submitted',
        policyName: 'Validation checklist — local plan', policyId: 'pol-local-plan-validation',
        updateLabel: 'Attach new documents', updateChannel: 'idox_uniform', updateObject: 'document',
        handbackLabel: 'Ask for remaining items', handbackType: 'Evidence request',
        deliveryLabel: 'Confirm validation on completion', deliveryChannels: ['email'],
        escalationLabel: 'Escalate → validation officer', escalationDestination: 'Planning validation team',
        triggerLabel: 'Application stuck at validation', triggerChannel: 'schedule',
        endLabel: 'Application validated',
      })}),
  },
  {
    id: 'planning-consultees-routing',
    domain: 'planning',
    title: 'Consultees routing',
    summary: 'Classify a valid application against site constraints and dispatch consultation packs to the right consultees.',
    star: stubStar({ id: 'planning-consultees-routing', name: 'Consultees Routing',
      description: 'Once validated, classify the application against site constraints (heritage, highways, environment) and dispatch consultation packs to the right consultees.',
      canvas_data: makeConversationCanvas({
        serviceArea: 'Planning', candidateProcedures: ['proc-planning-consultees'],
        captureLabel: 'Confirm applicant contact', captureFields: 2,
        procedureName: 'Consultees Routing', procedureVersion: 'v1.0', procedureId: 'proc-planning-consultees',
        dataLabel: 'Site constraints & designations', dataSource: 'idox_uniform', dataObjects: ['application', 'site', 'constraint'],
        thinkLabel: 'Match consultees to constraints',
        policyName: 'Statutory consultee list', policyId: 'pol-consultee-list',
        updateLabel: 'Dispatch consultation pack', updateChannel: 'idox_uniform', updateObject: 'consultation',
        handbackLabel: 'Notify applicant of consultees', handbackType: 'Information',
        deliveryLabel: 'Send consultation packs', deliveryChannels: ['email'],
        escalationLabel: 'Escalate → planning officer', escalationDestination: 'Planning officer',
        triggerLabel: 'Application validated', triggerChannel: 'idox_uniform',
        endLabel: 'Consultees engaged',
      })}),
  },

  // ─── Waste ────────────────────────────────────────────────────────────────
  {
    id: 'waste-missed-bin',
    domain: 'waste',
    title: 'Missed bin report',
    summary: 'Resident reports a missed collection — Vee checks in-cab data, logs the job and confirms the return visit.',
    star: stubStar({ id: 'waste-missed-bin', name: 'Missed Bin Report',
      description: 'Resident reports a missed collection. Vee checks the in-cab data, either confirms the crew is returning or logs a new job, and updates the resident.',
      canvas_data: makeConversationCanvas({
        serviceArea: 'Waste', candidateProcedures: ['proc-missed-bin'],
        captureLabel: 'Address & bin type', captureFields: 3,
        procedureName: 'Missed Bin Report', procedureVersion: 'v1.1', procedureId: 'proc-missed-bin',
        dataLabel: 'In-cab data & round status', dataSource: 'bartec_collective', dataObjects: ['round', 'collection', 'in_cab_report'],
        thinkLabel: 'Confirm miss vs contamination',
        policyName: 'Return-visit within 2 working days', policyId: 'pol-waste-return-visit',
        updateLabel: 'Log return-visit job', updateChannel: 'bartec_collective', updateObject: 'job',
        handbackLabel: 'Ask about contamination', handbackType: 'Clarification',
        deliveryLabel: 'Confirm return-visit window', deliveryChannels: ['sms'],
        escalationLabel: 'Escalate → depot supervisor', escalationDestination: 'Depot supervisor', escalationSla: '1 working day',
        endLabel: 'Job scheduled',
      })}),
  },
  {
    id: 'waste-assisted-collection',
    domain: 'waste',
    title: 'Assisted collection request',
    summary: 'Resident with reduced mobility applies for assisted collection — evidence capture and eligibility policy applied.',
    star: stubStar({ id: 'waste-assisted-collection', name: 'Assisted Collection Request',
      description: 'Vulnerable or reduced-mobility resident applies for an assisted collection. Vee captures the eligibility evidence, applies the assisted-collection policy and sets up the round adjustment.',
      canvas_data: makeConversationCanvas({
        serviceArea: 'Waste', candidateProcedures: ['proc-assisted-collection'],
        captureLabel: 'Reason, evidence & bin location', captureFields: 5,
        procedureName: 'Assisted Collection Request', procedureVersion: 'v1.0', procedureId: 'proc-assisted-collection',
        dataLabel: 'Resident & round record', dataSource: 'bartec_collective', dataObjects: ['resident', 'round', 'assisted_flag'],
        thinkLabel: 'Assess eligibility',
        policyName: 'Assisted collection eligibility', policyId: 'pol-assisted-collection',
        updateLabel: 'Flag round & schedule', updateChannel: 'bartec_collective', updateObject: 'assisted_flag',
        handbackLabel: 'Confirm bin storage location', handbackType: 'Confirmation',
        deliveryLabel: 'Send welcome & schedule', deliveryChannels: ['letter', 'sms'],
        escalationLabel: 'Escalate → rounds team', escalationDestination: 'Rounds team',
        endLabel: 'Assisted collection set up',
      })}),
  },

  // ─── Justice — Victims of Crime Support ───────────────────────────────────
  {
    id: 'victim-case-update',
    domain: 'justice',
    title: 'Victim support & case update',
    summary: 'The spine of the victim journey — confirm identity, check safe contact, retrieve the case position and explain it in plain, trauma-informed language.',
    star: stubStar({ id: 'victim-case-update', name: 'Victim Support & Case Update',
      description: 'A victim asks where their case is up to. Vee confirms identity, checks how it is safe to make contact, retrieves the current position from the Common Platform, explains it gently under the Victims’ Code and records the victim’s information and contact preferences — routing to the Witness Care Officer where contact cannot be made safely.',
      canvas_data: makeConversationCanvas({
        serviceArea: 'Victim Support', candidateProcedures: ['proc-victim-case-update', 'proc-court-preparation', 'proc-recovery-support'],
        captureLabel: 'Confirm identity & case reference', captureFields: 3,
        procedureName: 'Victim Support and Case Update', procedureVersion: 'v1.2', procedureId: 'proc-victim-case-update',
        dataLabel: 'Case position & hearings', dataSource: 'cjs_common_platform', dataObjects: ['criminal_case', 'hearing', 'victim'],
        thinkLabel: 'Explain status in plain English',
        policyName: 'Victims’ Code — right to information', policyId: 'pol-victims-code-core', policySeverity: 'critical',
        updateLabel: 'Record contact preferences', updateChannel: 'witness_management', updateObject: 'contact_preference', updateAction: 'update',
        handbackLabel: 'Confirm how to keep in touch', handbackType: 'Preference confirmation',
        deliveryLabel: 'Send plain-English update', deliveryChannels: ['sms', 'email'],
        escalationLabel: 'Escalate → Witness Care Officer', escalationDestination: 'Witness Care Officer', escalationSla: '1 working day',
        triggerLabel: 'Victim message', triggerChannel: 'web_chat',
        endLabel: 'Victim informed',
      })}),
  },
  {
    id: 'victim-statement',
    domain: 'justice',
    title: 'Victim Personal Statement',
    summary: 'Support a victim to make or update their VPS in their own words, with integrity controls so nothing is added or interpreted.',
    star: stubStar({ id: 'victim-statement', name: 'Victim Personal Statement',
      description: 'Vee explains what a Victim Personal Statement is and is not, captures it in the victim’s own words, applies VPS integrity controls so nothing is added or interpreted, and lodges it against the case — routing ambiguous content to Victim Liaison.',
      canvas_data: makeConversationCanvas({
        serviceArea: 'Victim Support', candidateProcedures: ['proc-victim-statement'],
        captureLabel: 'Capture the statement in your words', captureFields: 4,
        procedureName: 'Victim Personal Statement', procedureVersion: 'v1.0', procedureId: 'proc-victim-statement',
        dataLabel: 'Case & existing VPS', dataSource: 'witness_management', dataObjects: ['victim', 'criminal_case', 'victim_personal_statement'],
        thinkLabel: 'Check against integrity rules',
        policyName: 'VPS integrity — own words only', policyId: 'pol-vps-integrity', policySeverity: 'blocking',
        updateLabel: 'Lodge VPS against case', updateChannel: 'witness_management', updateObject: 'victim_personal_statement', updateAction: 'create',
        handbackLabel: 'Confirm the statement is complete', handbackType: 'Confirmation',
        deliveryLabel: 'Confirm the VPS is lodged', deliveryChannels: ['email'],
        escalationLabel: 'Escalate → Victim Liaison', escalationDestination: 'Victim Liaison Unit', escalationSla: '2 working days',
        triggerLabel: 'Victim message', triggerChannel: 'web_chat',
        endLabel: 'VPS lodged',
      })}),
  },
  {
    id: 'victim-court-preparation',
    domain: 'justice',
    title: 'Court preparation',
    summary: 'Prepare a victim for a hearing — retrieve details, check and request special measures, explain the day and offer a familiarisation visit.',
    star: stubStar({ id: 'victim-court-preparation', name: 'Court Preparation',
      description: 'Vee retrieves the hearing details, checks eligibility for special measures (screens, video link, separate entrance), requests them through the Witness Management System, and explains what will happen on the day in gentle language — offering a familiarisation visit where wanted.',
      canvas_data: makeConversationCanvas({
        serviceArea: 'Victim Support', candidateProcedures: ['proc-court-preparation'],
        captureLabel: 'Confirm hearing & any worries', captureFields: 4,
        procedureName: 'Court Preparation', procedureVersion: 'v1.1', procedureId: 'proc-court-preparation',
        dataLabel: 'Hearing details', dataSource: 'cjs_common_platform', dataObjects: ['hearing', 'criminal_case', 'victim'],
        thinkLabel: 'Assess special-measures needs',
        policyName: 'Special measures eligibility', policyId: 'pol-safe-contact', policySeverity: 'blocking',
        updateLabel: 'Request special measures', updateChannel: 'witness_management', updateObject: 'special_measures_request', updateAction: 'create',
        handbackLabel: 'Offer a familiarisation visit', handbackType: 'Offer',
        deliveryLabel: 'Send “what to expect” guide', deliveryChannels: ['sms', 'email'],
        escalationLabel: 'Escalate → Witness Care Officer', escalationDestination: 'Witness Care Officer', escalationSla: '1 working day',
        triggerLabel: 'Victim message', triggerChannel: 'web_chat',
        endLabel: 'Victim prepared',
      })}),
  },
  {
    id: 'victim-recovery-support',
    domain: 'justice',
    title: 'Recovery & support referral',
    summary: 'Match a victim to emotional, practical or specialist support — with a safeguarding-first gate, consent and follow-up.',
    star: stubStar({ id: 'victim-recovery-support', name: 'Recovery & Support Referral',
      description: 'Vee runs a gentle needs and risk check, escalates any immediate risk to safeguarding first, confirms safe contact and consent, refers the victim into the right emotional, practical or specialist support, and follows up so no one is left without a response.',
      canvas_data: makeConversationCanvas({
        serviceArea: 'Victim Support', candidateProcedures: ['proc-recovery-support'],
        captureLabel: 'Gentle needs & risk check', captureFields: 4,
        procedureName: 'Recovery and Support Referral', procedureVersion: 'v1.0', procedureId: 'proc-recovery-support',
        dataLabel: 'Victim & prior referrals', dataSource: 'victim_support_crm', dataObjects: ['victim', 'support_referral', 'safe_contact_preference'],
        thinkLabel: 'Match need to support service',
        policyName: 'Safeguarding — immediate risk first', policyId: 'pol-victim-safeguarding', policySeverity: 'critical',
        updateLabel: 'Refer to support service', updateChannel: 'victim_support_crm', updateObject: 'support_referral', updateAction: 'create',
        handbackLabel: 'Confirm consent to refer', handbackType: 'Consent',
        deliveryLabel: 'Confirm referral & follow-up', deliveryChannels: ['sms', 'email'],
        escalationLabel: 'Escalate → safeguarding', escalationDestination: 'Safeguarding', escalationSla: 'Immediate',
        triggerLabel: 'Victim message', triggerChannel: 'web_chat',
        endLabel: 'Support arranged',
      })}),
  },

  // ─── Cross-sector ─────────────────────────────────────────────────────────
  {
    id: 'xsector-general-enquiry',
    domain: 'cross_sector',
    title: 'General enquiry — answer only',
    summary: 'Answer a resident question from approved knowledge, with a low-confidence escalation. No system writes.',
    star: stubStar({ id: 'xsector-general-enquiry', name: 'General Enquiry',
      description: 'A resident asks a question. The router classifies the intent, the response node returns a grounded answer from approved knowledge, and low-confidence conversations escalate to the contact centre.',
      canvas_data: generalEnquiryCanvas }),
  },
  {
    id: 'xsector-human-escalation',
    domain: 'cross_sector',
    title: 'Human escalation',
    summary: 'A resident asks for a person — Vee routes the conversation to the right team with full context.',
    star: stubStar({ id: 'xsector-human-escalation', name: 'Human Escalation',
      description: 'A resident asks to speak to a person. Vee routes the conversation to the right team with the transcript and captured context attached.',
      canvas_data: humanEscalationCanvas }),
  },
  {
    id: 'xsector-foi-triage',
    domain: 'cross_sector',
    title: 'FOI request triage',
    summary: 'Classify an FOI request, apply exemptions policy, dispatch to the responsible service area and set the 20-working-day clock.',
    star: stubStar({ id: 'xsector-foi-triage', name: 'FOI Request Triage',
      description: 'Classify an incoming FOI request, apply the FOIA exemptions policy, dispatch the request to the responsible service area and start the 20-working-day clock.',
      canvas_data: makeConversationCanvas({
        serviceArea: 'Cross-sector', candidateProcedures: ['proc-foi-triage'],
        captureLabel: 'Requester, scope & date range', captureFields: 4,
        procedureName: 'FOI Triage', procedureVersion: 'v1.0', procedureId: 'proc-foi-triage',
        dataLabel: 'Previous FOI requests', dataSource: 'civica_cx_housing', dataObjects: ['foi_request', 'contact'],
        thinkLabel: 'Classify scope & responsible area',
        policyName: 'FOIA — s.12/s.14 & exemptions', policyId: 'pol-foia-exemptions', policySeverity: 'critical',
        updateLabel: 'Log FOI & assign owner', updateChannel: 'civica_cx_housing', updateObject: 'foi_request',
        handbackLabel: 'Clarify scope with requester', handbackType: 'Clarification',
        deliveryLabel: 'Acknowledge with 20-day clock', deliveryChannels: ['email', 'letter'],
        escalationLabel: 'Escalate → information governance', escalationDestination: 'Information governance', escalationSla: '1 working day',
        endLabel: 'FOI in progress',
      })}),
  },
];

/** The canvas template (if any) whose conversation lane invokes this procedure. */
export function templateIdForProcedure(procedureId: string): string | undefined {
  return PUBLIC_SECTOR_TEMPLATES.find((t) =>
    (t.star.canvas_data?.nodes ?? []).some(
      (n) => (n as { data?: { procedureId?: string } })?.data?.procedureId === procedureId,
    ),
  )?.id;
}
