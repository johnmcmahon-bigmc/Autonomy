/**
 * Sample Public Sector *Skills* — the "what an agent can do" primitive.
 * Illustrative only; used by the Public Sector Directory dialog to make the
 * demo tangible for local-authority and central-government audiences.
 */

export interface PublicSectorSkill {
  id: string;
  name: string;
  domain: 'Housing' | 'Revenues & Benefits' | 'Planning' | 'Waste' | 'Environmental Health' | 'Cross-cutting';
  summary: string;
  inputs: string[];
  outputs: string[];
}

export const PUBLIC_SECTOR_SKILLS: PublicSectorSkill[] = [
  {
    id: 'triage-repair',
    name: 'Triage repair request',
    domain: 'Housing',
    summary: 'Classify severity, hazard band and trade required for a reported repair.',
    inputs: ['Repair description', 'Tenancy record', 'Property attributes'],
    outputs: ['HHSRS hazard band', 'Priority', 'Recommended trade'],
  },
  {
    id: 'recalculate-entitlement',
    name: 'Recalculate benefit entitlement',
    domain: 'Revenues & Benefits',
    summary: 'Reapply UC/HB/CTR rules to a claim after a reported change of circumstances.',
    inputs: ['Existing claim', 'Change payload', 'Household composition'],
    outputs: ['New entitlement', 'Effective date', 'Explanation'],
  },
  {
    id: 'validate-planning',
    name: 'Validate planning submission',
    domain: 'Planning',
    summary: 'Check application against local plan and national validation checklist.',
    inputs: ['Application form', 'Documents', 'Site constraints'],
    outputs: ['Validation status', 'Missing items', 'Statutory consultees'],
  },
  {
    id: 'redact-pii',
    name: 'Redact PII from correspondence',
    domain: 'Cross-cutting',
    summary: 'Remove personal data from letters, emails and case notes prior to disclosure.',
    inputs: ['Source document'],
    outputs: ['Redacted document', 'Redaction log'],
  },
  {
    id: 'draft-decision',
    name: 'Draft decision notice',
    domain: 'Cross-cutting',
    summary: 'Compose a plain-English decision letter with statutory footnotes and appeal rights.',
    inputs: ['Case outcome', 'Applicable regulation'],
    outputs: ['Draft letter', 'Citations'],
  },
  {
    id: 'route-consultees',
    name: 'Route to statutory consultees',
    domain: 'Planning',
    summary: 'Identify which statutory bodies must be consulted based on site + proposal.',
    inputs: ['Validated application'],
    outputs: ['Consultee list', 'Statutory deadlines'],
  },
  {
    id: 'classify-eh-complaint',
    name: 'Classify EH complaint',
    domain: 'Environmental Health',
    summary: 'Score noise/pest/food-safety complaints against service standards.',
    inputs: ['Complaint text', 'Address', 'History'],
    outputs: ['Category', 'Priority', 'SLA'],
  },
  {
    id: 'schedule-missed-bin',
    name: 'Schedule missed-collection return',
    domain: 'Waste',
    summary: 'Book a return visit inside SLA and notify the resident.',
    inputs: ['Address', 'Round schedule', 'In-cab reason'],
    outputs: ['Return-visit job', 'Citizen message'],
  },
];
