/**
 * Public Services registry — mock ontology + procedure metadata (PRD 2 & 4).
 *
 * Phase 0 is a visual prototype: there is no runtime execution. This module
 * gives the conversation-node modals (Intent Router, Capture / Clarify,
 * Procedure Invocation, Conversation Escalation) credible, ontology-shaped
 * content to render so stakeholders can see the "Fin for Government" concept
 * end to end. Keep the data model realistic even though nothing executes.
 */

import { MT } from '@/lib/mtColors';

// ── Ontology ─────────────────────────────────────────────────────────────────

export type OntologySensitivity =
  | 'public'
  | 'operational'
  | 'personal'
  | 'special_category';

export interface OntologyField {
  /** Canonical, dot-addressable name, e.g. `RepairCase.affected_room` */
  canonical: string;
  /** Human label shown in the UI */
  label: string;
  domain: 'civic_core' | 'housing' | 'benefits' | 'planning' | 'waste';
  sensitivity: OntologySensitivity;
  description?: string;
}

/**
 * A small slice of the Public Services Ontology, enough to drive the Housing
 * demo. Civic core objects are reusable across every domain; domain packs
 * extend them.
 */
export const ONTOLOGY_FIELDS: OntologyField[] = [
  // Civic core
  { canonical: 'Person.full_name', label: 'Full name', domain: 'civic_core', sensitivity: 'personal' },
  { canonical: 'Person.date_of_birth', label: 'Date of birth', domain: 'civic_core', sensitivity: 'personal' },
  { canonical: 'Person.contact_preference', label: 'Contact preference', domain: 'civic_core', sensitivity: 'personal' },
  { canonical: 'Address.uprn', label: 'Property (UPRN)', domain: 'civic_core', sensitivity: 'operational' },
  { canonical: 'Consent.case_creation', label: 'Consent — case creation', domain: 'civic_core', sensitivity: 'personal' },
  { canonical: 'Evidence.photos', label: 'Evidence — photos', domain: 'civic_core', sensitivity: 'personal' },

  // Housing domain pack
  { canonical: 'Tenancy.reference', label: 'Tenancy reference', domain: 'housing', sensitivity: 'operational' },
  { canonical: 'RepairCase.affected_room', label: 'Affected room', domain: 'housing', sensitivity: 'operational' },
  { canonical: 'RepairCase.severity', label: 'Severity', domain: 'housing', sensitivity: 'operational' },
  { canonical: 'HazardCase.visible_mould', label: 'Visible mould', domain: 'housing', sensitivity: 'operational' },
  { canonical: 'VulnerabilityFlag.present', label: 'Vulnerability flag', domain: 'housing', sensitivity: 'special_category' },
  { canonical: 'RepairCase.access_preference', label: 'Access preference', domain: 'housing', sensitivity: 'operational' },
];

export const SENSITIVITY_META: Record<OntologySensitivity, { label: string; color: string }> = {
  public:           { label: 'Public',            color: MT.inkMuted },
  operational:      { label: 'Operational',       color: MT.info },
  personal:         { label: 'Personal',          color: MT.warn },
  special_category: { label: 'Special category',  color: MT.critical },
};

// ── Procedure registry ───────────────────────────────────────────────────────

export type IntentFamily =
  | 'report'
  | 'transaction'
  | 'question'
  | 'complaint'
  | 'status_chase'
  | 'emergency';

export interface ProcedureInput {
  /** Ontology canonical the answer maps to */
  canonical: string;
  label: string;
  required: boolean;
}

export interface ProcedureDefinition {
  id: string;
  version: string;
  name: string;
  serviceArea: 'housing' | 'benefits' | 'planning' | 'waste';
  intentFamilies: IntentFamily[];
  whenToUse: string;
  whenNotToUse: string;
  exampleUtterances: string[];
  inputs: ProcedureInput[];
  policyBindings: string[];
  connectorRequirements: string[];
  escalationRoutes: string[];
  status: 'draft' | 'in_test' | 'published';
}

export const PROCEDURE_REGISTRY: ProcedureDefinition[] = [
  {
    id: 'proc-damp-mould',
    version: 'v1.4',
    name: 'Damp & Mould Report',
    serviceArea: 'housing',
    intentFamilies: ['report', 'emergency'],
    whenToUse:
      'Resident reports damp, mould, condensation, black mould, recurring moisture or a health concern linked to property condition.',
    whenNotToUse:
      'General repair status chase, rent query, or planned-works complaint unless a damp/mould risk is present.',
    exampleUtterances: [
      'There is black mould in my son’s bedroom',
      'The bathroom wall is always wet and going black',
      'My flat is damp and my chest is getting worse',
    ],
    inputs: [
      { canonical: 'Address.uprn', label: 'Property', required: true },
      { canonical: 'RepairCase.affected_room', label: 'Affected room', required: true },
      { canonical: 'HazardCase.visible_mould', label: 'Visible mould', required: true },
      { canonical: 'RepairCase.severity', label: 'Severity', required: true },
      { canonical: 'VulnerabilityFlag.present', label: 'Vulnerability', required: true },
      { canonical: 'Evidence.photos', label: 'Photos', required: false },
      { canonical: 'RepairCase.access_preference', label: 'Access preference', required: true },
      { canonical: 'Consent.case_creation', label: 'Consent', required: true },
    ],
    policyBindings: ['Awaab’s Law — damp & mould timescales', 'Safeguarding — vulnerable household'],
    connectorRequirements: ['NEC Housing', 'GOV.UK Notify'],
    escalationRoutes: ['Damp & mould specialist queue', 'Duty manager', 'Safeguarding'],
    status: 'in_test',
  },
  {
    id: 'proc-emergency-repair',
    version: 'v1.1',
    name: 'Emergency Repair',
    serviceArea: 'housing',
    intentFamilies: ['emergency', 'report'],
    whenToUse:
      'Resident reports a fault posing immediate risk to safety, security or health — no heating in winter, major leak, electrical danger, insecure property.',
    whenNotToUse: 'Routine or planned repairs where there is no immediate risk.',
    exampleUtterances: [
      'My boiler has failed and I have no heating or hot water',
      'Water is pouring through my ceiling',
      'My front door won’t lock',
    ],
    inputs: [
      { canonical: 'Address.uprn', label: 'Property', required: true },
      { canonical: 'RepairCase.affected_room', label: 'Location of fault', required: true },
      { canonical: 'RepairCase.severity', label: 'Severity', required: true },
      { canonical: 'VulnerabilityFlag.present', label: 'Vulnerability', required: true },
      { canonical: 'RepairCase.access_preference', label: 'Access preference', required: true },
    ],
    policyBindings: ['Emergency repair — 24-hour response'],
    connectorRequirements: ['NEC Housing', 'GOV.UK Notify'],
    escalationRoutes: ['Out-of-hours repairs', 'Duty manager'],
    status: 'published',
  },
  {
    id: 'proc-repair-status',
    version: 'v1.0',
    name: 'Repair Status Chase',
    serviceArea: 'housing',
    intentFamilies: ['status_chase', 'question'],
    whenToUse: 'Resident asks for an update on an existing, already-raised repair or work order.',
    whenNotToUse: 'A new fault is being reported — route to the relevant repair procedure instead.',
    exampleUtterances: [
      'What’s happening with my repair?',
      'When is someone coming to fix my window?',
    ],
    inputs: [
      { canonical: 'Tenancy.reference', label: 'Tenancy reference', required: true },
      { canonical: 'Address.uprn', label: 'Property', required: false },
    ],
    policyBindings: [],
    connectorRequirements: ['NEC Housing'],
    escalationRoutes: ['Repairs call centre'],
    status: 'published',
  },
];

/** Intent families available to the router, with display metadata. */
export const INTENT_FAMILY_META: Record<IntentFamily, { label: string; color: string }> = {
  report:       { label: 'Report',       color: MT.accent },
  transaction:  { label: 'Transaction',  color: MT.info },
  // Six intent families need six distinguishable hues; the mt scale only
  // reserves four semantic slots (accent/warn/critical/info), so this one
  // borrows Vee's existing corp-accent violet rather than inventing a colour.
  question:     { label: 'Question',      color: '#594CE8' },
  complaint:    { label: 'Complaint',     color: MT.warn },
  status_chase: { label: 'Status chase',  color: MT.inkMuted },
  emergency:    { label: 'Emergency',     color: MT.critical },
};

export function getProcedure(id: string | undefined): ProcedureDefinition | undefined {
  if (!id) return undefined;
  return PROCEDURE_REGISTRY.find((p) => p.id === id);
}

export function proceduresForServiceArea(area: string): ProcedureDefinition[] {
  return PROCEDURE_REGISTRY.filter((p) => p.serviceArea === area);
}
