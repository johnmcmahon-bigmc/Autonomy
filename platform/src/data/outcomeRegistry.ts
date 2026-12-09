/**
 * Conversation Outcome registry (PRD 05) — the configurable fast path that
 * lets a service answer, retrieve, transact and hand over without every
 * question needing a governed procedure DAG.
 *
 * A council with 1,000+ questions has far more Outcomes than Procedures.
 * Most user goals resolve as an approved answer, a live-data lookup or a
 * short guided transaction; only complex, consequential or asynchronous
 * work becomes a governed procedure (see `data/autonomy/procedures.ts`).
 * This registry models that ratio directly rather than routing everything
 * through a DAG.
 */

import { MT } from '@/lib/mtColors';

export type OutcomeType =
  | 'answer'
  | 'retrieve_explain'
  | 'guided_transaction'
  | 'procedure'
  | 'handover';

export type IdentityRequirement =
  | 'none'
  | 'contact_verified'
  | 'verified_resident'
  | 'strong_step_up'
  | 'staff';

export type OutcomeStatus = 'draft' | 'testing' | 'published' | 'retired';

export interface ConversationOutcome {
  id: string;
  serviceId: string;
  name: string;
  /** Dot-addressable canonical intent, e.g. `housing.repair.status` */
  canonicalIntent: string;
  outcomeType: OutcomeType;
  positiveExamples: string[];
  whenToUse: string;
  whenNotToUse: string;
  identityRequirement: IdentityRequirement;
  channelSupport: string[];
  /** Set when outcomeType === 'procedure' — links to `data/autonomy/procedures.ts` */
  procedureId?: string;
  status: OutcomeStatus;
}

export const OUTCOME_TYPE_META: Record<OutcomeType, { label: string; description: string; color: string }> = {
  answer: {
    label: 'Approved answer',
    description: 'Policy, explanation or guidance answered from approved knowledge.',
    color: '#594CE8',
  },
  retrieve_explain: {
    label: 'Retrieve & explain',
    description: 'Live system data looked up and explained in plain English.',
    color: MT.info,
  },
  guided_transaction: {
    label: 'Guided transaction',
    description: 'A short, reversible-by-review update captured conversationally.',
    color: MT.accent,
  },
  procedure: {
    label: 'Governed procedure',
    description: 'Complex, asynchronous or consequential work — a full governed DAG.',
    color: MT.warn,
  },
  handover: {
    label: 'Human handover',
    description: 'Ownership transfers to a human in the organisation’s existing tools.',
    color: MT.critical,
  },
};

export const IDENTITY_REQUIREMENT_META: Record<IdentityRequirement, string> = {
  none: 'Anonymous',
  contact_verified: 'Contact verified',
  verified_resident: 'Verified resident',
  strong_step_up: 'Strong step-up',
  staff: 'Staff authenticated',
};

export const OUTCOME_STATUS_META: Record<OutcomeStatus, { label: string; color: string }> = {
  draft: { label: 'Draft', color: MT.inkSubtle },
  testing: { label: 'Testing', color: MT.warn },
  published: { label: 'Published', color: MT.accent },
  retired: { label: 'Retired', color: MT.inkMuted },
};

// ── Housing ──────────────────────────────────────────────────────────────────
// A representative slice of the PRD 18 catalogue. Production scale is
// 1,000+ outcomes per tenant; this seeds enough to show the type mix.
const HOUSING_OUTCOMES: ConversationOutcome[] = [
  {
    id: 'out-h-pets',
    serviceId: 'housing',
    name: 'Can I keep a pet?',
    canonicalIntent: 'housing.tenancy.pets',
    outcomeType: 'answer',
    positiveExamples: ['Can I keep a dog in my flat?', 'Are pets allowed?', 'Do I need permission for a cat?'],
    whenToUse: 'Resident asks whether a pet is permitted, conditionally permitted, or needs permission.',
    whenNotToUse: 'Resident is reporting a nuisance from a neighbour’s pet — route to ASB instead.',
    identityRequirement: 'none',
    channelSupport: ['web', 'sms'],
    status: 'published',
  },
  {
    id: 'out-h-emergency-def',
    serviceId: 'housing',
    name: 'What counts as an emergency repair?',
    canonicalIntent: 'housing.repair.emergency_definition',
    outcomeType: 'answer',
    positiveExamples: ['What counts as an emergency repair?', 'Is a broken boiler an emergency?'],
    whenToUse: 'Resident asks what qualifies as an emergency before reporting anything.',
    whenNotToUse: 'Resident is actively describing a fault — route to the emergency repair procedure.',
    identityRequirement: 'none',
    channelSupport: ['web', 'sms'],
    status: 'published',
  },
  {
    id: 'out-h-responsibility',
    serviceId: 'housing',
    name: 'Which repairs am I responsible for?',
    canonicalIntent: 'housing.repair.responsibility',
    outcomeType: 'answer',
    positiveExamples: ['Do I have to fix my own toilet seat?', 'Is decorating my responsibility or the council’s?'],
    whenToUse: 'General question about landlord vs resident repair responsibility.',
    whenNotToUse: 'A specific fault is being reported.',
    identityRequirement: 'none',
    channelSupport: ['web', 'sms'],
    status: 'published',
  },
  {
    id: 'out-h-decorate',
    serviceId: 'housing',
    name: 'Can I decorate or alter my home?',
    canonicalIntent: 'housing.tenancy.alterations',
    outcomeType: 'answer',
    positiveExamples: ['Can I put up a satellite dish?', 'Am I allowed to change the kitchen?'],
    whenToUse: 'Resident asks about permission for alterations, decoration or fixtures.',
    whenNotToUse: 'Resident wants to formally request permission — offer the guided transaction instead.',
    identityRequirement: 'none',
    channelSupport: ['web'],
    status: 'published',
  },
  {
    id: 'out-h-complain-howto',
    serviceId: 'housing',
    name: 'How do I complain?',
    canonicalIntent: 'housing.complaint.how_to',
    outcomeType: 'answer',
    positiveExamples: ['How do I make a complaint?', 'What’s your complaints process?'],
    whenToUse: 'Resident asks about the process before making a complaint.',
    whenNotToUse: 'Resident is making a complaint now — route to the complaint guided transaction.',
    identityRequirement: 'none',
    channelSupport: ['web', 'sms'],
    status: 'published',
  },
  {
    id: 'out-h-repair-status',
    serviceId: 'housing',
    name: 'What’s happening with my repair?',
    canonicalIntent: 'housing.repair.status',
    outcomeType: 'retrieve_explain',
    positiveExamples: ['Where is my repair?', 'When is someone coming?', 'Why has nobody turned up?'],
    whenToUse: 'Resident asks for an update on an existing, already-raised repair or work order.',
    whenNotToUse: 'A new fault is being reported — route to the relevant repair procedure.',
    identityRequirement: 'verified_resident',
    channelSupport: ['web', 'sms'],
    status: 'published',
  },
  {
    id: 'out-h-appointment',
    serviceId: 'housing',
    name: 'When is my appointment / who is attending?',
    canonicalIntent: 'housing.repair.appointment',
    outcomeType: 'retrieve_explain',
    positiveExamples: ['When is my appointment?', 'Who is coming to fix my repair?'],
    whenToUse: 'Resident asks for booked appointment details on an open work order.',
    whenNotToUse: 'Resident wants to change the appointment — route to the guided transaction.',
    identityRequirement: 'verified_resident',
    channelSupport: ['web', 'sms'],
    status: 'published',
  },
  {
    id: 'out-h-rent-balance',
    serviceId: 'housing',
    name: 'What’s my rent balance?',
    canonicalIntent: 'housing.tenancy.rent_balance',
    outcomeType: 'retrieve_explain',
    positiveExamples: ['What’s my rent balance?', 'Am I in arrears?'],
    whenToUse: 'Resident asks for their current rent account position.',
    whenNotToUse: 'Resident wants to set up a payment plan — hand over to the income team.',
    identityRequirement: 'verified_resident',
    channelSupport: ['web'],
    status: 'published',
  },
  {
    id: 'out-h-complaint-status',
    serviceId: 'housing',
    name: 'What’s happening with my complaint?',
    canonicalIntent: 'housing.complaint.status',
    outcomeType: 'retrieve_explain',
    positiveExamples: ['What’s happening with my complaint?', 'Has anyone looked at my complaint yet?'],
    whenToUse: 'Resident asks for status on an already-logged complaint.',
    whenNotToUse: 'Resident is raising a new complaint.',
    identityRequirement: 'verified_resident',
    channelSupport: ['web', 'sms'],
    status: 'published',
  },
  {
    id: 'out-h-change-appointment',
    serviceId: 'housing',
    name: 'Change my appointment',
    canonicalIntent: 'housing.repair.reschedule',
    outcomeType: 'guided_transaction',
    positiveExamples: ['I need to change my appointment', 'Can we move Tuesday’s visit?'],
    whenToUse: 'Resident wants to move a booked appointment to a new slot.',
    whenNotToUse: 'No appointment currently exists.',
    identityRequirement: 'verified_resident',
    channelSupport: ['web', 'sms'],
    status: 'published',
  },
  {
    id: 'out-h-update-contact',
    serviceId: 'housing',
    name: 'Update my contact details',
    canonicalIntent: 'housing.account.update_contact',
    outcomeType: 'guided_transaction',
    positiveExamples: ['I need to change my mobile number', 'Update my email address'],
    whenToUse: 'Resident wants to change phone, email or correspondence address.',
    whenNotToUse: 'Resident wants to change a payment or bank detail — requires strong step-up, not this outcome.',
    identityRequirement: 'verified_resident',
    channelSupport: ['web', 'sms'],
    status: 'published',
  },
  {
    id: 'out-h-submit-evidence',
    serviceId: 'housing',
    name: 'Send photos for my repair',
    canonicalIntent: 'housing.repair.submit_evidence',
    outcomeType: 'guided_transaction',
    positiveExamples: ['Here’s a photo of the damage', 'I want to add evidence to my case'],
    whenToUse: 'Resident wants to attach evidence to an existing case.',
    whenNotToUse: 'No case exists yet — capture as part of the reporting procedure instead.',
    identityRequirement: 'verified_resident',
    channelSupport: ['web'],
    status: 'published',
  },
  {
    id: 'out-h-proc-damp-mould',
    serviceId: 'housing',
    name: 'Report damp or mould',
    canonicalIntent: 'housing.repair.damp_mould',
    outcomeType: 'procedure',
    positiveExamples: ['There is black mould in my son’s bedroom', 'My flat is damp and my chest is getting worse'],
    whenToUse: 'Resident reports damp, mould, condensation or a related health concern.',
    whenNotToUse: 'General repair status chase, unless a damp/mould risk is present.',
    identityRequirement: 'verified_resident',
    channelSupport: ['web', 'sms', 'whatsapp'],
    procedureId: 'proc-damp-mould',
    status: 'published',
  },
  {
    id: 'out-h-proc-repairs-triage',
    serviceId: 'housing',
    name: 'Report a repair',
    canonicalIntent: 'housing.repair.report',
    outcomeType: 'procedure',
    positiveExamples: ['My tap is leaking', 'The kitchen extractor fan doesn’t work'],
    whenToUse: 'Resident reports a household repair that needs triage and dispatch.',
    whenNotToUse: 'An immediate safety risk is present — route to the emergency repair path.',
    identityRequirement: 'verified_resident',
    channelSupport: ['web', 'sms'],
    procedureId: 'proc-repairs-triage',
    status: 'published',
  },
  {
    id: 'out-h-proc-asb-report',
    serviceId: 'housing',
    name: 'Report anti-social behaviour',
    canonicalIntent: 'housing.asb.report',
    outcomeType: 'procedure',
    positiveExamples: ['My neighbour is playing loud music every night', 'I want to report ongoing harassment'],
    whenToUse: 'Resident reports ASB incidents affecting their home or estate.',
    whenNotToUse: 'A crime is in progress — direct to emergency services first.',
    identityRequirement: 'verified_resident',
    channelSupport: ['web'],
    procedureId: 'proc-asb-report',
    status: 'testing',
  },
  {
    id: 'out-h-human-handover',
    serviceId: 'housing',
    name: 'Speak to someone',
    canonicalIntent: 'housing.handover.human',
    outcomeType: 'handover',
    positiveExamples: ['I need to speak to someone', 'I don’t feel safe at home'],
    whenToUse: 'Resident explicitly requests a human, or discloses risk requiring immediate human attention.',
    whenNotToUse: 'Never — this is always available as a fallback.',
    identityRequirement: 'none',
    channelSupport: ['web', 'sms'],
    status: 'published',
  },
];

// ── Victims of Crime Support ─────────────────────────────────────────────────
const VICTIM_SUPPORT_OUTCOMES: ConversationOutcome[] = [
  {
    id: 'out-vs-victims-code',
    serviceId: 'victim-support',
    name: 'What is the Victims’ Code and what am I entitled to?',
    canonicalIntent: 'justice.victim.code_explanation',
    outcomeType: 'answer',
    positiveExamples: ['What is the Victims’ Code?', 'What am I entitled to as a victim?'],
    whenToUse: 'Victim asks about their entitlements under the Victims’ Code in general terms.',
    whenNotToUse: 'Victim wants a specific update on their own case — route to case update.',
    identityRequirement: 'none',
    channelSupport: ['web', 'sms', 'whatsapp'],
    status: 'published',
  },
  {
    id: 'out-vs-what-is-vps',
    serviceId: 'victim-support',
    name: 'What is a Victim Personal Statement?',
    canonicalIntent: 'justice.victim.vps_explanation',
    outcomeType: 'answer',
    positiveExamples: ['What is a VPS?', 'What is a Victim Personal Statement?', 'Do I have to make a statement?'],
    whenToUse: 'Victim asks what a VPS is, before deciding whether to make one.',
    whenNotToUse: 'Victim is ready to make or update a VPS — route to the VPS procedure.',
    identityRequirement: 'none',
    channelSupport: ['web', 'whatsapp'],
    status: 'published',
  },
  {
    id: 'out-vs-what-happens-court',
    serviceId: 'victim-support',
    name: 'What happens on the day of a hearing?',
    canonicalIntent: 'justice.court.day_explanation',
    outcomeType: 'answer',
    positiveExamples: ['What happens on the day?', 'What should I expect at court?'],
    whenToUse: 'Victim asks generally what happens at a hearing, without a specific hearing yet confirmed.',
    whenNotToUse: 'Victim has a confirmed hearing and wants it explained — route to Court Preparation.',
    identityRequirement: 'none',
    channelSupport: ['web', 'whatsapp'],
    status: 'published',
  },
  {
    id: 'out-vs-update-contact-prefs',
    serviceId: 'victim-support',
    name: 'Update how and when it’s safe to contact me',
    canonicalIntent: 'justice.victim.update_safe_contact',
    outcomeType: 'guided_transaction',
    positiveExamples: ['Please don’t message this number', 'Only contact me by email from now on'],
    whenToUse: 'Victim wants to change their safe-contact preferences without a wider case query.',
    whenNotToUse: 'Safe contact cannot currently be confirmed at all — route to the Witness Care Officer.',
    identityRequirement: 'contact_verified',
    channelSupport: ['web', 'whatsapp'],
    status: 'published',
  },
  {
    id: 'out-vs-proc-case-update',
    serviceId: 'victim-support',
    name: 'Ask for a case update',
    canonicalIntent: 'justice.victim.case_update',
    outcomeType: 'procedure',
    positiveExamples: ['Can you tell me what happened at the hearing?', 'What’s happening with my case?'],
    whenToUse: 'Victim asks about case progress — requires a safe-contact gate before any disclosure.',
    whenNotToUse: 'General question about the Victims’ Code with no specific case — route to the answer outcome.',
    identityRequirement: 'verified_resident',
    channelSupport: ['web', 'sms', 'whatsapp', 'phone'],
    procedureId: 'proc-victim-case-update',
    status: 'published',
  },
  {
    id: 'out-vs-proc-statement',
    serviceId: 'victim-support',
    name: 'Make or update a Victim Personal Statement',
    canonicalIntent: 'justice.victim.make_vps',
    outcomeType: 'procedure',
    positiveExamples: ['I need help writing my victim personal statement', 'I want to add to my statement'],
    whenToUse: 'Victim is ready to make or amend a VPS.',
    whenNotToUse: 'Victim is only asking what a VPS is — route to the answer outcome first.',
    identityRequirement: 'verified_resident',
    channelSupport: ['web'],
    procedureId: 'proc-victim-statement',
    status: 'published',
  },
  {
    id: 'out-vs-proc-court-prep',
    serviceId: 'victim-support',
    name: 'Prepare for a confirmed hearing',
    canonicalIntent: 'justice.court.prepare',
    outcomeType: 'procedure',
    positiveExamples: ['I’m worried about going to court', 'Can I have a screen at the hearing?'],
    whenToUse: 'Victim has a confirmed hearing and needs preparation, special measures or a familiarisation visit.',
    whenNotToUse: 'No hearing has been confirmed yet.',
    identityRequirement: 'verified_resident',
    channelSupport: ['web', 'whatsapp'],
    procedureId: 'proc-court-preparation',
    status: 'published',
  },
  {
    id: 'out-vs-proc-recovery-support',
    serviceId: 'victim-support',
    name: 'Get support after a crime',
    canonicalIntent: 'justice.victim.support_referral',
    outcomeType: 'procedure',
    positiveExamples: ['I need someone to talk to', 'Can you help me find local support?'],
    whenToUse: 'Victim needs emotional, practical or specialist support — requires a safeguarding-first risk check.',
    whenNotToUse: 'Immediate danger — direct to emergency services first, then this outcome.',
    identityRequirement: 'contact_verified',
    channelSupport: ['web', 'sms', 'whatsapp', 'phone'],
    procedureId: 'proc-recovery-support',
    status: 'published',
  },
  {
    id: 'out-vs-human-handover',
    serviceId: 'victim-support',
    name: 'I don’t feel safe / speak to someone now',
    canonicalIntent: 'justice.handover.human',
    outcomeType: 'handover',
    positiveExamples: ['I don’t feel safe right now', 'I need to speak to my Witness Care Officer'],
    whenToUse: 'Victim explicitly requests a human, or discloses immediate risk.',
    whenNotToUse: 'Never — this is always available as a fallback.',
    identityRequirement: 'none',
    channelSupport: ['web', 'sms', 'whatsapp', 'phone'],
    status: 'published',
  },
];

export const OUTCOME_REGISTRY: ConversationOutcome[] = [
  ...HOUSING_OUTCOMES,
  ...VICTIM_SUPPORT_OUTCOMES,
];

export function outcomesForService(serviceId: string): ConversationOutcome[] {
  return OUTCOME_REGISTRY.filter((o) => o.serviceId === serviceId);
}

export function getOutcome(id: string | undefined): ConversationOutcome | undefined {
  return id ? OUTCOME_REGISTRY.find((o) => o.id === id) : undefined;
}

export function outcomeTypeCounts(serviceId: string): Record<OutcomeType, number> {
  const counts: Record<OutcomeType, number> = {
    answer: 0, retrieve_explain: 0, guided_transaction: 0, procedure: 0, handover: 0,
  };
  for (const o of outcomesForService(serviceId)) counts[o.outcomeType] += 1;
  return counts;
}
