/**
 * Public Services Ontology (APSO) registry — PRD 2.
 *
 * The semantic control plane that makes fields, procedures, connectors,
 * policies and payloads interoperable. Three layers:
 *   - Civic Core  — reusable across every service area
 *   - Domain Packs — per-domain extensions (Housing, Benefits, …)
 *   - Tenant Overlays — local terms, fields and mappings for one authority
 *
 * Phase-0 visual prototype: this is a credible, browsable data model. Nothing
 * executes against it yet, but procedures, connectors and policies reference
 * these canonical objects by name.
 */

import type { OntologySensitivity } from './publicServicesRegistry';
import { MT } from '@/lib/mtColors';
export { SENSITIVITY_META } from './publicServicesRegistry';
export type { OntologySensitivity } from './publicServicesRegistry';

export type OntologyLayer = 'civic_core' | 'domain_pack' | 'tenant_overlay';

export type OntologyDomain =
  | 'civic'
  | 'housing'
  | 'benefits'
  | 'planning'
  | 'waste'
  | 'adult_social_care'
  | 'justice';

export interface OntologySourceMapping {
  /** Connector / system of record */
  system: string;
  /** The system-specific field or schema path this canonical maps to */
  field: string;
}

export interface OntologyObject {
  /** Canonical, PascalCase object name, e.g. `RepairCase` */
  canonical: string;
  label: string;
  description: string;
  layer: OntologyLayer;
  domain: OntologyDomain;
  sensitivity: OntologySensitivity;
  /** Plain-English retention rule */
  retention: string;
  sourceMappings: OntologySourceMapping[];
  /** Procedure display names that read or write this object */
  procedureUsage: string[];
  /** Policy display names that reference this object */
  policyUsage: string[];
  /** Whether changes to this object must be reconstructable for an ombudsman */
  auditRequired: boolean;
  /** Tenant overlay extensions (local fields / synonyms) */
  tenantOverlays?: string[];
}

export const LAYER_META: Record<OntologyLayer, { label: string; description: string; color: string }> = {
  civic_core:     { label: 'Civic Core',     description: 'Reusable across every service area', color: MT.accent },
  domain_pack:    { label: 'Domain Pack',    description: 'Per-domain extensions',              color: MT.info },
  tenant_overlay: { label: 'Tenant Overlay', description: 'Local terms, fields and mappings',   color: MT.warn },
};

export const DOMAIN_META: Record<OntologyDomain, string> = {
  civic: 'Civic',
  housing: 'Housing',
  benefits: 'Revenues & Benefits',
  planning: 'Planning',
  waste: 'Waste',
  adult_social_care: 'Adult Social Care',
  justice: 'Justice',
};

// ── Civic core ───────────────────────────────────────────────────────────────
const CIVIC_CORE: OntologyObject[] = [
  {
    canonical: 'Person', label: 'Person', layer: 'civic_core', domain: 'civic',
    description: 'An individual known to the authority — resident, applicant, claimant or contact.',
    sensitivity: 'personal', retention: 'Retain per service record; purge on statutory schedule.',
    sourceMappings: [
      { system: 'NEC Housing', field: 'Contact' },
      { system: 'Capita Academy', field: 'Claimant' },
    ],
    procedureUsage: ['Damp & Mould Report', 'Emergency Repair'], policyUsage: ['UK GDPR — data minimisation'],
    auditRequired: true,
  },
  {
    canonical: 'Organisation', label: 'Organisation', layer: 'civic_core', domain: 'civic',
    description: 'A company, contractor, landlord or partner body.',
    sensitivity: 'operational', retention: 'Retain while the relationship is active.',
    sourceMappings: [{ system: 'NEC Housing', field: 'Contractor' }],
    procedureUsage: ['Damp & Mould Report'], policyUsage: [], auditRequired: false,
  },
  {
    canonical: 'Address', label: 'Address', layer: 'civic_core', domain: 'civic',
    description: 'A UPRN-resolved property or correspondence address.',
    sensitivity: 'operational', retention: 'Retain with the associated case or tenancy.',
    sourceMappings: [{ system: 'NEC Housing', field: 'Property.UPRN' }, { system: 'Idox Uniform', field: 'Site' }],
    procedureUsage: ['Damp & Mould Report', 'Emergency Repair', 'Repair Status Chase'], policyUsage: [],
    auditRequired: true,
  },
  {
    canonical: 'Case', label: 'Case', layer: 'civic_core', domain: 'civic',
    description: 'A unit of work with a lifecycle, owner and audit trail.',
    sensitivity: 'operational', retention: 'Retain per service standard; typically 6 years.',
    sourceMappings: [{ system: 'NEC Housing', field: 'WorkOrder' }, { system: 'Civica Cx', field: 'Case' }],
    procedureUsage: ['Damp & Mould Report', 'Emergency Repair'], policyUsage: ['Awaab’s Law'],
    auditRequired: true,
  },
  {
    canonical: 'Consent', label: 'Consent', layer: 'civic_core', domain: 'civic',
    description: 'A recorded, revocable permission for a specific data use.',
    sensitivity: 'personal', retention: 'Retain for the life of the case + audit period.',
    sourceMappings: [], procedureUsage: ['Damp & Mould Report'], policyUsage: ['UK GDPR — lawful basis'],
    auditRequired: true,
  },
  {
    canonical: 'Evidence', label: 'Evidence', layer: 'civic_core', domain: 'civic',
    description: 'Files, photos or documents attached to a case.',
    sensitivity: 'personal', retention: 'Evidence retention aligned to the case retention rule.',
    sourceMappings: [], procedureUsage: ['Damp & Mould Report'], policyUsage: ['Awaab’s Law'],
    auditRequired: true,
  },
  {
    canonical: 'Communication', label: 'Communication', layer: 'civic_core', domain: 'civic',
    description: 'An inbound or outbound message across any channel.',
    sensitivity: 'personal', retention: 'Retain transcript with the case.',
    sourceMappings: [{ system: 'GOV.UK Notify', field: 'Notification' }],
    procedureUsage: ['Damp & Mould Report', 'Repair Status Chase'], policyUsage: [], auditRequired: true,
  },
];

// ── Housing domain pack ──────────────────────────────────────────────────────
const HOUSING_PACK: OntologyObject[] = [
  {
    canonical: 'Resident', label: 'Resident', layer: 'domain_pack', domain: 'housing',
    description: 'A person living in a tenancy — extends Person with housing context.',
    sensitivity: 'personal', retention: 'Retain for the tenancy + statutory period.',
    sourceMappings: [{ system: 'NEC Housing', field: 'Tenant' }, { system: 'MRI', field: 'Occupant' }],
    procedureUsage: ['Damp & Mould Report', 'Emergency Repair'], policyUsage: ['Safeguarding'],
    auditRequired: true, tenantOverlays: ['Camden: “resident” preferred over “tenant”'],
  },
  {
    canonical: 'Tenancy', label: 'Tenancy', layer: 'domain_pack', domain: 'housing',
    description: 'A tenancy agreement linking a resident to a property.',
    sensitivity: 'operational', retention: 'Retain 6 years after tenancy ends.',
    sourceMappings: [{ system: 'NEC Housing', field: 'Tenancy' }, { system: 'Aareon', field: 'Agreement' }],
    procedureUsage: ['Repair Status Chase'], policyUsage: [], auditRequired: true,
  },
  {
    canonical: 'Property', label: 'Property', layer: 'domain_pack', domain: 'housing',
    description: 'A dwelling with an asset record and UPRN.',
    sensitivity: 'operational', retention: 'Retain for the life of the asset.',
    sourceMappings: [{ system: 'NEC Housing', field: 'Property' }, { system: 'MRI', field: 'Unit' }],
    procedureUsage: ['Damp & Mould Report', 'Emergency Repair'], policyUsage: [], auditRequired: false,
  },
  {
    canonical: 'RepairCase', label: 'Repair case', layer: 'domain_pack', domain: 'housing',
    description: 'A resident-reported or system-created repair issue.',
    sensitivity: 'operational', retention: 'Retain 6 years.',
    sourceMappings: [{ system: 'NEC Housing', field: 'WorkOrder' }],
    procedureUsage: ['Damp & Mould Report', 'Emergency Repair', 'Repair Status Chase'],
    policyUsage: ['Emergency repair — 24-hour response'], auditRequired: true,
  },
  {
    canonical: 'WorkOrder', label: 'Work order', layer: 'domain_pack', domain: 'housing',
    description: 'A dispatched instruction to a contractor or operative.',
    sensitivity: 'operational', retention: 'Retain with the repair case.',
    sourceMappings: [{ system: 'NEC Housing', field: 'WorkOrder' }, { system: 'MRI', field: 'JobOrder' }],
    procedureUsage: ['Damp & Mould Report', 'Emergency Repair'], policyUsage: [], auditRequired: true,
  },
  {
    canonical: 'HazardCase', label: 'Hazard case', layer: 'domain_pack', domain: 'housing',
    description: 'An HHSRS hazard — damp, mould, excess cold — with a statutory clock.',
    sensitivity: 'operational', retention: 'Retain 6 years; longer where litigation risk exists.',
    sourceMappings: [{ system: 'NEC Housing', field: 'HazardCase' }],
    procedureUsage: ['Damp & Mould Report'], policyUsage: ['Awaab’s Law'], auditRequired: true,
  },
  {
    canonical: 'VulnerabilityFlag', label: 'Vulnerability flag', layer: 'domain_pack', domain: 'housing',
    description: 'A special-category indicator affecting how a case must be handled.',
    sensitivity: 'special_category', retention: 'Minimise; review and purge when no longer needed.',
    sourceMappings: [{ system: 'NEC Housing', field: 'VulnerabilityFlag' }],
    procedureUsage: ['Damp & Mould Report', 'Emergency Repair'], policyUsage: ['Safeguarding', 'Awaab’s Law'],
    auditRequired: true,
  },
  {
    canonical: 'NoAccessAttempt', label: 'No-access attempt', layer: 'domain_pack', domain: 'housing',
    description: 'A logged failed visit that drives the no-access chase.',
    sensitivity: 'operational', retention: 'Retain with the work order.',
    sourceMappings: [{ system: 'NEC Housing', field: 'AppointmentOutcome' }],
    procedureUsage: ['Damp & Mould Report'], policyUsage: [], auditRequired: true,
  },
  {
    canonical: 'StatutoryClock', label: 'Statutory clock', layer: 'domain_pack', domain: 'housing',
    description: 'A regulated countdown (e.g. Awaab’s Law timescales) against a case.',
    sensitivity: 'operational', retention: 'Retain with the case for audit.',
    sourceMappings: [], procedureUsage: ['Damp & Mould Report'], policyUsage: ['Awaab’s Law'], auditRequired: true,
  },
  {
    canonical: 'Appointment', label: 'Appointment', layer: 'domain_pack', domain: 'housing',
    description: 'A booked visit slot with a resident and operative.',
    sensitivity: 'operational', retention: 'Retain with the work order.',
    sourceMappings: [{ system: 'NEC Housing', field: 'Appointment' }],
    procedureUsage: ['Emergency Repair'], policyUsage: [], auditRequired: false,
  },
  {
    canonical: 'Contractor', label: 'Contractor', layer: 'domain_pack', domain: 'housing',
    description: 'An operative or firm carrying out a work order.',
    sensitivity: 'operational', retention: 'Retain while under contract.',
    sourceMappings: [{ system: 'NEC Housing', field: 'Contractor' }],
    procedureUsage: ['Damp & Mould Report'], policyUsage: [], auditRequired: false,
  },
  {
    canonical: 'Inspection', label: 'Inspection', layer: 'domain_pack', domain: 'housing',
    description: 'A surveyor or officer inspection outcome on a property or hazard.',
    sensitivity: 'operational', retention: 'Retain with the hazard case.',
    sourceMappings: [{ system: 'NEC Housing', field: 'Inspection' }],
    procedureUsage: ['Damp & Mould Report'], policyUsage: ['Awaab’s Law'], auditRequired: true,
  },
];

// ── Tenant overlay — Camden example ──────────────────────────────────────────
const CAMDEN_OVERLAY: OntologyObject[] = [
  {
    canonical: 'Resident.namedContact', label: 'Named contact (Camden)', layer: 'tenant_overlay', domain: 'housing',
    description: 'Camden-local field capturing a resident’s preferred named officer.',
    sensitivity: 'personal', retention: 'Retain with the tenancy.',
    sourceMappings: [{ system: 'NEC Housing', field: 'CustomField_NamedOfficer' }],
    procedureUsage: ['Damp & Mould Report'], policyUsage: [], auditRequired: false,
    tenantOverlays: ['Camden'],
  },
  {
    canonical: 'RepairCase.estateBlock', label: 'Estate / block (Camden)', layer: 'tenant_overlay', domain: 'housing',
    description: 'Camden estate and block reference used for routing and reporting.',
    sensitivity: 'operational', retention: 'Retain with the case.',
    sourceMappings: [{ system: 'NEC Housing', field: 'CustomField_EstateBlock' }],
    procedureUsage: ['Damp & Mould Report'], policyUsage: [], auditRequired: false,
    tenantOverlays: ['Camden'],
  },
];

// ── Justice domain pack — Victims of Crime Support ──────────────────────────
const JUSTICE_PACK: OntologyObject[] = [
  {
    canonical: 'Victim', label: 'Victim', layer: 'domain_pack', domain: 'justice',
    description: 'A person who has suffered harm from a criminal offence — extends Person with Victims’ Code entitlements.',
    sensitivity: 'special_category', retention: 'Retain for the life of the case + statutory review period.',
    sourceMappings: [{ system: 'Witness Management System', field: 'Victim' }, { system: 'CJS Common Platform', field: 'VictimParty' }],
    procedureUsage: ['Victim Support and Case Update', 'Victim Personal Statement', 'Court Preparation', 'Recovery and Support Referral'],
    policyUsage: ['Victims’ Code — Right to information', 'Safe contact'], auditRequired: true,
  },
  {
    canonical: 'CriminalCase', label: 'Criminal case', layer: 'domain_pack', domain: 'justice',
    description: 'A prosecution case with a lifecycle from report through charge, hearings and outcome.',
    sensitivity: 'operational', retention: 'Retain per CJS record schedule.',
    sourceMappings: [{ system: 'CJS Common Platform', field: 'Case' }, { system: 'Witness Management System', field: 'CaseFile' }],
    procedureUsage: ['Victim Support and Case Update', 'Court Preparation'], policyUsage: ['Victims’ Code — Right to information'],
    auditRequired: true,
  },
  {
    canonical: 'Hearing', label: 'Hearing', layer: 'domain_pack', domain: 'justice',
    description: 'A scheduled court event — plea, trial, sentencing — that a victim may attend or observe.',
    sensitivity: 'operational', retention: 'Retain with the criminal case.',
    sourceMappings: [{ system: 'CJS Common Platform', field: 'Hearing' }],
    procedureUsage: ['Court Preparation'], policyUsage: [], auditRequired: true,
  },
  {
    canonical: 'VictimPersonalStatement', label: 'Victim Personal Statement', layer: 'domain_pack', domain: 'justice',
    description: 'A victim’s own account of how the crime has affected them — read or considered by the court.',
    sensitivity: 'special_category', retention: 'Retain with the case; handle under VPS integrity controls.',
    sourceMappings: [{ system: 'Witness Management System', field: 'VPS' }],
    procedureUsage: ['Victim Personal Statement'], policyUsage: ['VPS integrity', 'Victims’ Code — Right to make a VPS'],
    auditRequired: true,
  },
  {
    canonical: 'SupportReferral', label: 'Support referral', layer: 'domain_pack', domain: 'justice',
    description: 'A referral to emotional, practical or specialist victim support services.',
    sensitivity: 'special_category', retention: 'Minimise; retain only with consent for the referral period.',
    sourceMappings: [{ system: 'Victim Support CRM', field: 'Referral' }],
    procedureUsage: ['Recovery and Support Referral'], policyUsage: ['Victims’ Code — Right to support', 'Safe contact'],
    auditRequired: true,
  },
  {
    canonical: 'WitnessCareOfficer', label: 'Witness Care Officer', layer: 'domain_pack', domain: 'justice',
    description: 'The named officer accountable for keeping a victim informed and supported through the case.',
    sensitivity: 'operational', retention: 'Retain the assignment with the case.',
    sourceMappings: [{ system: 'Witness Management System', field: 'AssignedWCO' }],
    procedureUsage: ['Victim Support and Case Update', 'Court Preparation'], policyUsage: ['Safe contact'],
    auditRequired: false,
  },
  {
    canonical: 'SafeContactPreference', label: 'Safe contact preference', layer: 'domain_pack', domain: 'justice',
    description: 'How and when it is safe to contact a victim — critical where a suspect may share a household.',
    sensitivity: 'special_category', retention: 'Minimise; review at every case update.',
    sourceMappings: [{ system: 'Witness Management System', field: 'ContactSafety' }],
    procedureUsage: ['Victim Support and Case Update', 'Recovery and Support Referral'], policyUsage: ['Safe contact'],
    auditRequired: true,
  },
];

export const ONTOLOGY_REGISTRY: OntologyObject[] = [
  ...CIVIC_CORE,
  ...HOUSING_PACK,
  ...CAMDEN_OVERLAY,
  ...JUSTICE_PACK,
];

export function objectsByLayer(layer: OntologyLayer): OntologyObject[] {
  return ONTOLOGY_REGISTRY.filter((o) => o.layer === layer);
}

export function objectsForDomain(domain: OntologyDomain): OntologyObject[] {
  return ONTOLOGY_REGISTRY.filter((o) => o.domain === domain || o.domain === 'civic');
}

export function getOntologyObject(canonical: string): OntologyObject | undefined {
  return ONTOLOGY_REGISTRY.find((o) => o.canonical === canonical);
}
