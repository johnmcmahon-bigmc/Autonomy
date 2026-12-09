/**
 * Service Area registry — PRD 1.
 *
 * A Service Area is a first-class operational domain under one organisation
 * (council, department or housing provider). Housing, Planning, Revenues &
 * Benefits, Waste and Adult Social Care each carry their own domain pack,
 * connectors, policies, guidance, escalation routes and outcome metrics.
 *
 * Product surfaces render one shared Made Tech green accent; the per-area
 * accent field is retained for legacy consumers only.
 */

import type { LucideIcon } from 'lucide-react';
import { Home, Landmark, Coins, Recycle, HeartHandshake, Scale } from 'lucide-react';
import type { OntologyDomain } from './ontologyRegistry';

export interface ServiceGuidance {
  tone: string;
  readingAge: string;
  answerLength: string;
}

export interface ServiceAreaStats {
  liveRoutines: number;
  openCases: number;
  escalationRate: string;
  slaPerformance: string;
}

export interface ServiceArea {
  id: string;
  name: string;
  description: string;
  /** Owning organisation shown above the workspace name. Defaults to Camden Council. */
  organisation?: string;
  icon: LucideIcon;
  /** Hex accent for cards, badges and the area shell */
  accent: string;
  domain: OntologyDomain;
  domainPack: string;
  tenantOverlay: string;
  channels: string[];
  connectedSystems: string[];
  guidance: ServiceGuidance;
  escalationRoutes: string[];
  deploymentPosture: string;
  outcomeMetrics: string[];
  /** Procedure ids from publicServicesRegistry */
  procedureIds: string[];
  stats: ServiceAreaStats;
  /** Whether this area is built out in the demo or a stub */
  ready: boolean;
}

export const SERVICE_AREAS: ServiceArea[] = [
  {
    id: 'victim-support',
    name: 'Victims of Crime Support',
    description: 'Coordinate the whole victim journey — case updates, personal statements, court preparation and support referrals — as one governed operating layer across the criminal justice system.',
    organisation: 'Ministry of Justice',
    icon: Scale,
    accent: '#0F766E',
    domain: 'justice',
    domainPack: 'Justice v1.0',
    tenantOverlay: 'MoJ v0.3',
    channels: ['Web chat', 'WhatsApp', 'SMS', 'Voice / IVR', 'Witness care console'],
    connectedSystems: ['CJS Common Platform', 'Witness Management System', 'Victim Support CRM', 'GOV.UK Notify'],
    guidance: { tone: 'Warm, trauma-informed', readingAge: 'Age 9–11', answerLength: 'Short, gentle, with clear next step' },
    escalationRoutes: ['Witness Care Officer', 'Victim Liaison Unit', 'Safeguarding', 'Victims’ Code complaint'],
    deploymentPosture: 'Victim-facing concierge + witness care console',
    outcomeMetrics: ['Victims’ Code compliance', 'Case-update timeliness', 'VPS completion', 'Support referral uptake'],
    procedureIds: ['proc-victim-case-update', 'proc-victim-statement', 'proc-court-preparation', 'proc-recovery-support'],
    stats: { liveRoutines: 4, openCases: 63, escalationRate: '14%', slaPerformance: '92%' },
    ready: true,
  },
  {
    id: 'housing',
    name: 'Housing',
    description: 'Resolve repairs, damp and mould, inspections, evidence, no-access and resident updates through governed housing procedures.',
    icon: Home,
    accent: '#0F766E',
    domain: 'housing',
    domainPack: 'Housing v1.0',
    tenantOverlay: 'Camden v0.4',
    channels: ['Web chat', 'WhatsApp', 'SMS', 'Voice / IVR', 'Staff console'],
    connectedSystems: ['NEC Housing', 'MRI', 'Aareon', 'Civica Cx', 'GOV.UK Notify'],
    guidance: { tone: 'Warm, plain English', readingAge: 'Age 9', answerLength: 'Short — 2–3 sentences' },
    escalationRoutes: ['Damp & mould specialist queue', 'Duty manager', 'Safeguarding', 'Complaints'],
    deploymentPosture: 'Resident-facing web chat + staff console',
    outcomeMetrics: ['Resolution rate', 'Awaab statutory clock', 'Escalation rate', 'Evidence completeness'],
    procedureIds: ['proc-damp-mould', 'proc-emergency-repair', 'proc-repair-status'],
    stats: { liveRoutines: 3, openCases: 128, escalationRate: '11%', slaPerformance: '94%' },
    ready: true,
  },
  {
    id: 'benefits',
    name: 'Revenues & Benefits',
    description: 'Help residents complete council tax, benefit, payment and evidence journeys without navigating separate forms and contact routes.',
    icon: Coins,
    accent: '#0F766E',
    domain: 'benefits',
    domainPack: 'Benefits v1.0',
    tenantOverlay: 'Camden v0.2',
    channels: ['Web chat', 'Email', 'Staff console'],
    connectedSystems: ['Capita Academy', 'Northgate Revs & Bens', 'GOV.UK Notify'],
    guidance: { tone: 'Clear, reassuring', readingAge: 'Age 9', answerLength: 'Short with next steps' },
    escalationRoutes: ['Benefits caseworker', 'Welfare team', 'Complaints'],
    deploymentPosture: 'Staff-assisted, resident-facing pilot',
    outcomeMetrics: ['Award accuracy', 'Change-of-circumstance turnaround', 'Avoidable contact'],
    procedureIds: [],
    stats: { liveRoutines: 1, openCases: 74, escalationRate: '18%', slaPerformance: '88%' },
    ready: false,
  },
  {
    id: 'planning',
    name: 'Planning',
    description: 'Validate applications, request missing documents, route consultees and keep applicants updated through governed planning procedures.',
    icon: Landmark,
    accent: '#0F766E',
    domain: 'planning',
    domainPack: 'Planning v1.0',
    tenantOverlay: 'Camden v0.1',
    channels: ['Web portal', 'Email'],
    connectedSystems: ['Idox Uniform', 'Arcus Planning'],
    guidance: { tone: 'Precise, procedural', readingAge: 'Age 12', answerLength: 'Structured' },
    escalationRoutes: ['Planning officer', 'Validation team'],
    deploymentPosture: 'Applicant-facing intake + officer console',
    outcomeMetrics: ['Validation turnaround', 'Missing-document rate', 'Consultee routing accuracy'],
    procedureIds: [],
    stats: { liveRoutines: 1, openCases: 39, escalationRate: '9%', slaPerformance: '91%' },
    ready: false,
  },
  {
    id: 'waste',
    name: 'Waste',
    description: 'Resolve missed bins, assisted collections and service requests through one resident-facing front door and operational routine.',
    icon: Recycle,
    accent: '#0F766E',
    domain: 'waste',
    domainPack: 'Waste v1.0',
    tenantOverlay: 'Camden v0.1',
    channels: ['Web chat', 'SMS', 'Staff console'],
    connectedSystems: ['Bartec Collective', 'Whitespace Waste', 'GOV.UK Notify'],
    guidance: { tone: 'Brief, practical', readingAge: 'Age 9', answerLength: 'One line' },
    escalationRoutes: ['Depot supervisor', 'Rounds team'],
    deploymentPosture: 'Resident-facing web + SMS',
    outcomeMetrics: ['Missed-bin resolution', 'Repeat-miss rate', 'Assisted-collection setup time'],
    procedureIds: [],
    stats: { liveRoutines: 2, openCases: 56, escalationRate: '6%', slaPerformance: '96%' },
    ready: false,
  },
  {
    id: 'adult-social-care',
    name: 'Adult Social Care',
    description: 'Support enquiry, signposting and safeguarding triage with careful escalation and human control.',
    icon: HeartHandshake,
    accent: '#0F766E',
    domain: 'adult_social_care',
    domainPack: 'ASC v0.9',
    tenantOverlay: 'Camden v0.1',
    channels: ['Web chat', 'Voice / IVR', 'Staff console'],
    connectedSystems: ['Civica APP', 'GOV.UK Notify'],
    guidance: { tone: 'Compassionate, careful', readingAge: 'Age 9', answerLength: 'Short, signposting' },
    escalationRoutes: ['MASH', 'Duty social worker', 'Safeguarding'],
    deploymentPosture: 'Staff-assisted only — high-risk domain',
    outcomeMetrics: ['Safeguarding routing accuracy', 'Time to triage', 'Escalation appropriateness'],
    procedureIds: [],
    stats: { liveRoutines: 0, openCases: 21, escalationRate: '27%', slaPerformance: '—' },
    ready: false,
  },
];

export function getServiceArea(id: string | undefined): ServiceArea | undefined {
  if (!id) return undefined;
  return SERVICE_AREAS.find((a) => a.id === id);
}
