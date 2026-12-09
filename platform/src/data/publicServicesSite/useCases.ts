// Use-case page content — sourced verbatim from PRDs 5–9. UK English.
// Any new sector page is a new record here; no new layout code required.

import type { UseCaseSlug } from './navigation';
import type { ImageSlotId } from './imageSlots';

export interface UseCasePage {
  slug: UseCaseSlug;
  sector: string;
  eyebrow: string;
  hero: { headline: string; subhead: string };
  problem: string;
  autonomy: string;
  routines: string[];
  lighthouses: string[];
  governancePoints: string[];
  governanceNote?: string;
  heroImageSlot: ImageSlotId;
  meta: { title: string; description: string; canonical: string };
}

export const USE_CASE_PAGES: Record<UseCaseSlug, UseCasePage> = {
  'central-government': {
    slug: 'central-government',
    sector: 'Central Government',
    eyebrow: 'Use case',
    hero: {
      headline: 'Autonomous service routines for central government',
      subhead:
        'Turn high-volume, rules-bound departmental journeys into governed, auditable digital operations, with humans in control of consequential decisions.',
    },
    problem:
      'Central government departments handle millions of interactions across eligibility, casework, evidence, appointments, correspondence, complaints and status enquiries. The work is often rules-bound, but fragmented across forms, contact centres, case systems, document stores and specialist teams. Staff spend too much time gathering facts, interpreting policy, chasing evidence and moving work between systems.',
    autonomy:
      'Made Tech Autonomy sits above existing departmental systems. It understands citizen intent, gathers the right information, retrieves case facts, applies policy, starts the correct service routine, updates systems where permitted and routes exceptions to officials.',
    routines: [
      'Change of circumstances',
      'Evidence submission and chasing',
      'Eligibility triage',
      'Appointment coordination',
      'Case status update',
      'Complaint escalation',
      'Correspondence drafting',
      'Decision explanation',
    ],
    lighthouses: [
      'High-volume status enquiries',
      'Evidence request and validation',
      'Change-of-circumstances triage',
      'Complaint and escalation handling',
      'Caseworker support for rules-bound decisions',
    ],
    governancePoints: [
      'Auditable case trail',
      'Policy-aware routing',
      'Human approval for consequential decisions',
      'Secure identity',
      'Data minimisation',
      'OFFICIAL / OFFICIAL-SENSITIVE readiness',
    ],
    heroImageSlot: 'use-case.central-government.hero',
    meta: {
      title: 'Central Government Autonomy | Made Tech Autonomy',
      description:
        'Governed, auditable service routines for high-volume central government journeys — eligibility, evidence, casework and status enquiries — with humans in control of consequential decisions.',
      canonical: 'https://veehq.com/use-cases/central-government',
    },
  },
  housing: {
    slug: 'housing',
    sector: 'Housing',
    eyebrow: 'Use case',
    hero: {
      headline: 'From housing case management to housing autonomy',
      subhead:
        'One resident-facing front door and one governed operational layer across repairs, damp and mould, inspections, evidence, voids, complaints and resident updates.',
    },
    problem:
      'Housing providers often rely on separate repairs, inspection, evidence, compliance, resident engagement, contractor and case-management tools. Residents still chase progress. Staff still bridge gaps. Damp, mould, no-access, complaint risk and disrepair exposure often cut across multiple teams and systems.',
    autonomy:
      'Made Tech Autonomy turns housing journeys into governed procedures. A resident can report an issue conversationally. The platform can classify the intent, gather evidence, check tenancy and repair history, apply Awaab’s Law or vulnerability rules, create a case, raise a repair, schedule an inspection, chase no-access and keep the resident updated.',
    routines: [
      'Damp and mould report',
      'Awaab’s Law pathway',
      'Emergency repair',
      'Repair status chase',
      'Evidence capture',
      'Inspection scheduling',
      'No-access chase',
      'Complaint risk escalation',
      'Void inspection',
      'Resident update',
    ],
    lighthouses: [
      'Damp and mould / Awaab pathway',
      'Repair status chase',
      'No-access reduction',
      'Evidence capture and case completeness',
      'Resident updates for live repairs',
    ],
    governancePoints: [
      'Vulnerability checks',
      'Statutory clocks',
      'Evidence trail',
      'Repair history',
      'Human escalation',
      'Complaint and Ombudsman readiness',
    ],
    heroImageSlot: 'use-case.housing.hero',
    meta: {
      title: 'Housing Autonomy | Made Tech Autonomy',
      description:
        'One resident-facing front door and one governed operational layer across repairs, damp and mould, inspections, evidence, voids and resident updates.',
      canonical: 'https://veehq.com/use-cases/housing',
    },
  },
  'local-government': {
    slug: 'local-government',
    sector: 'Local Government',
    eyebrow: 'Use case',
    hero: {
      headline: 'One conversational front door for local public services',
      subhead:
        'Help residents ask, report, transact and resolve across council services, while existing systems continue to do what they do best.',
    },
    problem:
      'Local government websites are often large, fragmented and difficult to navigate. Residents must understand council structures before they can get help. Staff then deal with avoidable contact, incomplete forms, repeated status enquiries and work routed to the wrong service.',
    autonomy:
      'Made Tech Autonomy provides a governed front door across council services. It can answer from approved content, classify intent, route to the right service, gather required information, start a service routine and keep residents updated.',
    routines: [
      'Missed bin report',
      'Council tax enquiry',
      'Benefits change of circumstances',
      'Planning application intake',
      'Environmental reporting',
      'Blue badge enquiry',
      'Housing enquiry',
      'Complaint routing',
      'Member enquiry triage',
    ],
    lighthouses: [
      'Missed bin and waste workflows',
      'Council tax status enquiries',
      'Planning intake and missing document chase',
      'General enquiries routed to service routines',
      'Complaint triage',
    ],
    governancePoints: [
      'Service-area routing',
      'Approved content',
      'Accessibility',
      'Data minimisation',
      'Service-specific escalation',
      'Audit trail across channels',
    ],
    heroImageSlot: 'use-case.local-government.hero',
    meta: {
      title: 'Local Government Autonomy | Made Tech Autonomy',
      description:
        'A governed conversational front door across council services — from missed bins to planning intake — with existing systems continuing to do what they do best.',
      canonical: 'https://veehq.com/use-cases/local-government',
    },
  },
  nhs: {
    slug: 'nhs',
    sector: 'NHS',
    eyebrow: 'Use case',
    hero: {
      headline: 'Autonomous support for healthcare operations',
      subhead:
        'Reduce friction in non-clinical journeys such as appointments, referrals, documents, patient communications and service navigation.',
    },
    problem:
      'NHS organisations face heavy administrative demand across appointments, referrals, patient communications, documentation, complaints and status updates. Many journeys are operational rather than clinical, but still consume scarce staff time.',
    autonomy:
      'Made Tech Autonomy can support non-clinical pathways by helping patients and staff navigate services, submit information, check status, coordinate appointments, route requests and escalate where human judgement or clinical responsibility is required.',
    routines: [
      'Appointment coordination',
      'Referral status enquiry',
      'Document intake',
      'Patient communication',
      'PALS-style complaint workflow',
      'Service signposting',
      'Operational triage',
      'Administrative case update',
    ],
    lighthouses: [
      'Appointment and referral admin',
      'Patient document intake',
      'Status enquiries',
      'PALS and complaints routing',
      'Back-office operational coordination',
    ],
    governancePoints: [
      'Non-clinical scope',
      'Human control',
      'Information governance',
      'Accessibility',
      'Audit',
      'Safe escalation',
    ],
    governanceNote: 'Made Tech Autonomy does not make autonomous clinical decisions.',
    heroImageSlot: 'use-case.nhs.hero',
    meta: {
      title: 'NHS Autonomy | Made Tech Autonomy',
      description:
        'Governed autonomous support for non-clinical NHS operations — appointments, referrals, documents, patient communications and service navigation.',
      canonical: 'https://veehq.com/use-cases/nhs',
    },
  },
  policing: {
    slug: 'policing',
    sector: 'Policing',
    eyebrow: 'Use case',
    hero: {
      headline: 'Governed contact and triage for public safety',
      subhead:
        'Support non-emergency reporting, evidence intake, routing and public updates with strong governance and human oversight.',
    },
    problem:
      'Police forces handle significant public contact across non-emergency reports, updates, evidence, appointments, safeguarding signals and information requests. These journeys require careful routing, clear escalation and strong audit.',
    autonomy:
      'Made Tech Autonomy can help classify non-emergency contact, gather structured information, request evidence, route to the right team, provide approved updates and escalate risk signals to humans.',
    routines: [
      'Non-emergency incident report',
      'Evidence submission',
      'Victim update request',
      'Appointment scheduling',
      'Safeguarding triage',
      'Public information enquiry',
      'Route-to-team workflow',
      'Complaint or dissatisfaction triage',
    ],
    lighthouses: [
      'Non-emergency public contact',
      'Evidence intake',
      'Status updates',
      'Safeguarding signal routing',
      'Internal workflow triage',
    ],
    governancePoints: [
      'Human oversight',
      'Risk escalation',
      'Audit trail',
      'Evidence handling',
      'Non-emergency scope',
      'No autonomous enforcement decisions',
    ],
    governanceNote: 'Made Tech Autonomy does not make autonomous enforcement decisions.',
    heroImageSlot: 'use-case.policing.hero',
    meta: {
      title: 'Policing Autonomy | Made Tech Autonomy',
      description:
        'Governed contact, evidence intake and triage for non-emergency policing work — with strong human oversight and audit.',
      canonical: 'https://veehq.com/use-cases/policing',
    },
  },
  education: {
    slug: 'education',
    sector: 'Education',
    eyebrow: 'Use case',
    hero: {
      headline: 'Autonomous support for education services',
      subhead:
        'Help families, learners and staff navigate admissions, attendance, SEND, exclusions and parental communication through one governed front door.',
    },
    problem:
      'Local authority education teams, schools, colleges and multi-academy trusts juggle admissions, in-year transfers, attendance, SEND casework, exclusions, free school meals, transport, safeguarding referrals and parental enquiries across separate systems, inboxes and spreadsheets. Families struggle to find the right route in, and staff spend disproportionate time on status enquiries and evidence chasing.',
    autonomy:
      'Made Tech Autonomy provides a governed conversational front door for education. It can classify parent, learner and staff intent, gather required information, check eligibility, apply statutory frameworks (SEND Code of Practice, admissions code, attendance guidance), start the right procedure, update records where permitted and escalate safeguarding or consequential decisions to named humans.',
    routines: [
      'School admissions enquiry',
      'In-year transfer',
      'Attendance and absence report',
      'SEND casework intake',
      'EHCP status enquiry',
      'Exclusion appeal triage',
      'Free school meals eligibility',
      'Home-to-school transport',
      'Parental communication',
      'Safeguarding escalation',
    ],
    lighthouses: [
      'Admissions and in-year transfer intake',
      'Attendance chase and reporting',
      'SEND and EHCP status enquiries',
      'Free school meals and transport eligibility',
      'Parental enquiry routing across services',
    ],
    governancePoints: [
      'Safeguarding-first escalation',
      'Statutory frameworks embedded',
      'Age-appropriate handling',
      'Data minimisation',
      'Audit trail',
      'Human decision on consequential outcomes',
    ],
    governanceNote: 'Made Tech Autonomy does not make autonomous safeguarding or exclusion decisions.',
    heroImageSlot: 'use-case.education.hero',
    meta: {
      title: 'Education Autonomy | Made Tech Autonomy',
      description:
        'A governed conversational front door for education services — admissions, attendance, SEND, exclusions, transport and parental communication — with safeguarding-first human oversight.',
      canonical: 'https://veehq.com/use-cases/education',
    },
  },
};

export const USE_CASE_LIST = Object.values(USE_CASE_PAGES);
