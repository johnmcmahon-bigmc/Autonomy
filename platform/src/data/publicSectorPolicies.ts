/**
 * Seed policy library for Public Sector demo mode.
 *
 * Policies are the "must / must not" guardrails referenced by PolicyGate nodes
 * on a canvas. Stored client-side (localStorage) for the demo — no DB.
 */

import type { OntologyDomain } from './ontologyRegistry';

export type PolicySeverity = 'advisory' | 'blocking' | 'critical';
export type OnViolationBehaviour = 'halt' | 'human_review' | 'redact_and_continue';

export interface PublicSectorPolicy {
  id: string;
  name: string;
  source: string;            // e.g. "Housing Act 1996 s.184"
  category: 'statutory' | 'data_protection' | 'safeguarding' | 'financial' | 'accessibility';
  /** Service areas this policy applies to. 'civic' = cross-cutting (all areas). */
  appliesTo: OntologyDomain[];
  rules: string[];           // "must" / "must not" statements
  severity: PolicySeverity;
  onViolation: OnViolationBehaviour;
  createdAt: string;
}

const STORAGE_KEY = 'vee_ps_policies_v1';

const now = new Date().toISOString();

export const SEED_POLICIES: PublicSectorPolicy[] = [
  // ── Housing ────────────────────────────────────────────────────────────────
  {
    id: 'pol-awaab-law',
    name: 'Damp & mould hazards must be actioned within Awaab’s Law timescales',
    source: 'Social Housing (Regulation) Act 2023 — Awaab’s Law',
    category: 'statutory',
    appliesTo: ['housing'],
    rules: [
      'Must investigate a reported damp or mould hazard within the statutory timescale.',
      'Must begin repairs within the required window once a hazard is confirmed.',
      'Must escalate to the specialist team where a vulnerable resident is affected.',
    ],
    severity: 'critical',
    onViolation: 'human_review',
    createdAt: now,
  },
  {
    id: 'pol-homelessness-decision',
    name: 'Homelessness decision must be made within 56 days',
    source: 'Housing Act 1996 s.184 (as amended by HRA 2017)',
    category: 'statutory',
    appliesTo: ['housing'],
    rules: [
      'Must issue a s.184 decision within 56 days of the relief duty starting.',
      'Must not close a case as "not homeless" without an assessment recorded.',
      'Must flag safeguarding concerns to the duty officer before closure.',
    ],
    severity: 'blocking',
    onViolation: 'human_review',
    createdAt: now,
  },
  // ── Revenues & Benefits ────────────────────────────────────────────────────
  {
    id: 'pol-ucr-change-notify',
    name: 'Change of circumstances must be reflected in payment cycle',
    source: 'Universal Credit Regulations 2013, reg 21',
    category: 'financial',
    appliesTo: ['benefits'],
    rules: [
      'Must recalculate award within the current assessment period.',
      'Must not adjust payment without written confirmation from claimant.',
    ],
    severity: 'critical',
    onViolation: 'halt',
    createdAt: now,
  },
  // ── Planning ───────────────────────────────────────────────────────────────
  {
    id: 'pol-planning-validation',
    name: 'Valid applications must be registered and consulted on in time',
    source: 'Town and Country Planning (Development Management Procedure) Order 2015',
    category: 'statutory',
    appliesTo: ['planning'],
    rules: [
      'Must not register an application before validation checks pass.',
      'Must notify statutory consultees within the prescribed period.',
    ],
    severity: 'blocking',
    onViolation: 'human_review',
    createdAt: now,
  },
  // ── Waste ──────────────────────────────────────────────────────────────────
  {
    id: 'pol-missed-collection',
    name: 'Reported missed collections must be resolved within the service standard',
    source: 'Environmental Protection Act 1990 s.45 + local service standard',
    category: 'statutory',
    appliesTo: ['waste'],
    rules: [
      'Must schedule a return collection within the published service standard.',
      'Must not close a missed-bin report without an in-cab confirmation.',
    ],
    severity: 'advisory',
    onViolation: 'human_review',
    createdAt: now,
  },
  // ── Adult Social Care ──────────────────────────────────────────────────────
  {
    id: 'pol-asc-mental-capacity',
    name: 'Capacity must be assumed and assessed before any decision on a person’s behalf',
    source: 'Mental Capacity Act 2005',
    category: 'safeguarding',
    appliesTo: ['adult_social_care'],
    rules: [
      'Must assume capacity unless a proper assessment shows otherwise.',
      'Must record any best-interests decision and who was consulted.',
    ],
    severity: 'critical',
    onViolation: 'halt',
    createdAt: now,
  },
  // ── Justice — Victims of Crime Support ─────────────────────────────────────
  {
    id: 'pol-victims-code-core',
    name: 'Victims must receive clear, timely information about their case',
    source: 'Code of Practice for Victims of Crime 2020 — Rights 4 & 6',
    category: 'statutory',
    appliesTo: ['justice'],
    rules: [
      'Must give understandable updates at each key stage of the case.',
      'Must not give legal advice or predict the outcome of a case.',
      'Must record the victim’s information and contact preferences.',
    ],
    severity: 'critical',
    onViolation: 'human_review',
    createdAt: now,
  },
  {
    id: 'pol-safe-contact',
    name: 'Contact must only be made where and when it is safe for the victim',
    source: 'MoJ Witness Care safe-contact standard',
    category: 'safeguarding',
    appliesTo: ['justice'],
    rules: [
      'Must check the safe-contact preference before sending any message.',
      'Must not disclose case detail through a channel a suspect could access.',
      'Must route to the Witness Care Officer where safe contact cannot be confirmed.',
    ],
    severity: 'critical',
    onViolation: 'halt',
    createdAt: now,
  },
  {
    id: 'pol-vps-integrity',
    name: 'A Victim Personal Statement must be recorded in the victim’s own words',
    source: 'Code of Practice for Victims of Crime 2020 — Right 7 (VPS)',
    category: 'statutory',
    appliesTo: ['justice'],
    rules: [
      'Must capture the statement without interpreting, summarising or adding to it.',
      'Must not include anything the victim did not say.',
      'Must route ambiguous content to Victim Liaison for human review.',
    ],
    severity: 'blocking',
    onViolation: 'human_review',
    createdAt: now,
  },
  {
    id: 'pol-victim-safeguarding',
    name: 'Immediate risk to a victim must escalate before any other step',
    source: 'MoJ victim safeguarding & risk standard',
    category: 'safeguarding',
    appliesTo: ['justice'],
    rules: [
      'Must escalate an immediate risk to safeguarding without delay.',
      'Must not close a referral while a risk remains unaddressed.',
    ],
    severity: 'critical',
    onViolation: 'halt',
    createdAt: now,
  },
  // ── Cross-cutting (civic) ──────────────────────────────────────────────────
  {
    id: 'pol-dpa-minimisation',
    name: 'Only process personal data strictly necessary for the task',
    source: 'UK GDPR Art. 5(1)(c) — data minimisation',
    category: 'data_protection',
    appliesTo: ['civic'],
    rules: [
      'Must not include NINO, DOB or address in any external delivery unless the recipient is a lawful processor.',
      'Must redact identifiers from logs shared beyond the caseworker.',
    ],
    severity: 'blocking',
    onViolation: 'redact_and_continue',
    createdAt: now,
  },
  {
    id: 'pol-safeguarding-child',
    name: 'Any indication of a child at risk must escalate to MASH',
    source: 'Children Act 1989 s.47',
    category: 'safeguarding',
    appliesTo: ['civic'],
    rules: [
      'Must escalate to the Multi-Agency Safeguarding Hub within 4 hours of detection.',
      'Must not close the case pending MASH acknowledgement.',
    ],
    severity: 'critical',
    onViolation: 'halt',
    createdAt: now,
  },
  {
    id: 'pol-accessibility-comms',
    name: 'All citizen communications must meet WCAG 2.2 AA',
    source: 'Public Sector Bodies (Websites and Mobile Applications) Accessibility Regulations 2018',
    category: 'accessibility',
    appliesTo: ['civic'],
    rules: [
      'Must offer letter, SMS, email and phone alternatives.',
      'Must write to a reading age of ~9 (plain English).',
    ],
    severity: 'advisory',
    onViolation: 'human_review',
    createdAt: now,
  },
];

// ── Per-service-area policy bindings ─────────────────────────────────────────
// A central repository (SEED_POLICIES) plus a per-area binding set, so a
// service can add/remove the policies it must respect. Stored client-side.

const BINDINGS_KEY = 'vee_ps_policy_bindings_v1';

const DEFAULT_BINDINGS: Record<string, string[]> = {
  'victim-support': ['pol-victims-code-core', 'pol-safe-contact', 'pol-vps-integrity', 'pol-victim-safeguarding', 'pol-dpa-minimisation', 'pol-accessibility-comms'],
  housing: ['pol-awaab-law', 'pol-homelessness-decision', 'pol-safeguarding-child', 'pol-dpa-minimisation', 'pol-accessibility-comms'],
  benefits: ['pol-ucr-change-notify', 'pol-dpa-minimisation', 'pol-accessibility-comms'],
  planning: ['pol-planning-validation', 'pol-dpa-minimisation', 'pol-accessibility-comms'],
  waste: ['pol-missed-collection', 'pol-accessibility-comms'],
  'adult-social-care': ['pol-asc-mental-capacity', 'pol-safeguarding-child', 'pol-dpa-minimisation', 'pol-accessibility-comms'],
};

function readBindings(): Record<string, string[]> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(BINDINGS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

function writeBindings(all: Record<string, string[]>): void {
  try { localStorage.setItem(BINDINGS_KEY, JSON.stringify(all)); } catch { /* noop */ }
}

/** The policy ids bound to a service area (defaults to a sensible seed set). */
export function getBoundPolicyIds(areaId: string): string[] {
  const all = readBindings();
  return all[areaId] ?? DEFAULT_BINDINGS[areaId] ?? [];
}

export function setBoundPolicyIds(areaId: string, ids: string[]): void {
  const all = readBindings();
  all[areaId] = ids;
  writeBindings(all);
}

/** Central-repo policies applicable to an area's domain (incl. cross-cutting). */
export function policiesForDomain(domain: OntologyDomain): PublicSectorPolicy[] {
  return SEED_POLICIES.filter((p) => p.appliesTo.includes(domain) || p.appliesTo.includes('civic'));
}

export function getPolicyById(id: string): PublicSectorPolicy | undefined {
  return SEED_POLICIES.find((p) => p.id === id);
}

export function loadPolicies(): PublicSectorPolicy[] {
  if (typeof window === 'undefined') return SEED_POLICIES;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_POLICIES;
    const parsed = JSON.parse(raw) as PublicSectorPolicy[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEED_POLICIES;
  } catch {
    return SEED_POLICIES;
  }
}

export function savePolicies(policies: PublicSectorPolicy[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(policies));
  } catch {
    /* noop */
  }
}

export function resetPolicies(): void {
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* noop */ }
}
