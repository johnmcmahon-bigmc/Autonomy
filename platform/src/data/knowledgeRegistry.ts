/**
 * Knowledge / content registry — PRD 3 (Train → Content).
 *
 * The grounded sources a public-service agent answers from. Each source
 * carries the governance metadata a service designer needs: audience,
 * validity, owner, indexing status, ontology mappings, citation behaviour and
 * review cycle. Phase-0 visual prototype — credible data, no real indexing.
 */

import type { OntologyDomain } from './ontologyRegistry';
import { MT } from '@/lib/mtColors';

export type KnowledgeType =
  | 'policy_document'
  | 'service_standard'
  | 'resident_faq'
  | 'call_script'
  | 'website_sync'
  | 'resolved_cases'
  | 'complaint_themes'
  | 'cx_feedback';

export type KnowledgeStatus = 'indexed' | 'indexing' | 'failed';
export type CitationBehaviour = 'always' | 'when_relevant' | 'never';

export interface KnowledgeSource {
  id: string;
  title: string;
  type: KnowledgeType;
  domain: OntologyDomain;
  audience: 'Resident' | 'Staff' | 'Both';
  validFrom: string;
  validTo: string;
  owner: string;
  status: KnowledgeStatus;
  ontologyMappings: string[];
  citation: CitationBehaviour;
  reviewCycle: string;
}

export const KNOWLEDGE_TYPE_META: Record<KnowledgeType, string> = {
  policy_document: 'Policy document',
  service_standard: 'Service standard',
  resident_faq: 'Resident FAQ',
  call_script: 'Call script',
  website_sync: 'Website sync',
  resolved_cases: 'Resolved cases',
  complaint_themes: 'Complaint themes',
  cx_feedback: 'CX feedback',
};

export const KNOWLEDGE_STATUS_META: Record<KnowledgeStatus, { label: string; color: string }> = {
  indexed: { label: 'Indexed', color: MT.accent },
  indexing: { label: 'Indexing', color: MT.warn },
  failed: { label: 'Failed', color: MT.critical },
};

export const KNOWLEDGE_REGISTRY: KnowledgeSource[] = [
  {
    id: 'kn-damp-mould-policy', title: 'Damp & Mould Repairs Policy 2025', type: 'policy_document',
    domain: 'housing', audience: 'Both', validFrom: '2025-04-01', validTo: '2027-03-31',
    owner: 'Head of Repairs', status: 'indexed', ontologyMappings: ['HazardCase', 'RepairCase'],
    citation: 'always', reviewCycle: 'Annual',
  },
  {
    id: 'kn-awaab-standard', title: 'Awaab’s Law — response timescales', type: 'service_standard',
    domain: 'housing', audience: 'Staff', validFrom: '2025-10-01', validTo: '2028-09-30',
    owner: 'Assurance Lead', status: 'indexed', ontologyMappings: ['StatutoryClock', 'HazardCase'],
    citation: 'always', reviewCycle: 'Annual',
  },
  {
    id: 'kn-repairs-faq', title: 'Repairs — resident FAQs', type: 'resident_faq',
    domain: 'housing', audience: 'Resident', validFrom: '2025-01-01', validTo: '2026-12-31',
    owner: 'Digital Services', status: 'indexed', ontologyMappings: ['RepairCase'],
    citation: 'when_relevant', reviewCycle: 'Quarterly',
  },
  {
    id: 'kn-repairs-callscript', title: 'Contact centre repairs call script', type: 'call_script',
    domain: 'housing', audience: 'Staff', validFrom: '2025-06-01', validTo: '2026-05-31',
    owner: 'Contact Centre Manager', status: 'indexing', ontologyMappings: ['RepairCase', 'VulnerabilityFlag'],
    citation: 'never', reviewCycle: 'Biannual',
  },
  {
    id: 'kn-website-housing', title: 'camden.gov.uk/housing (synced)', type: 'website_sync',
    domain: 'housing', audience: 'Resident', validFrom: '2025-01-01', validTo: '2026-12-31',
    owner: 'Web Team', status: 'indexed', ontologyMappings: ['Property', 'Tenancy'],
    citation: 'when_relevant', reviewCycle: 'Continuous',
  },
  {
    id: 'kn-resolved-damp', title: 'Resolved damp & mould cases (12 mo)', type: 'resolved_cases',
    domain: 'housing', audience: 'Staff', validFrom: '2024-07-01', validTo: '2025-06-30',
    owner: 'Insight Team', status: 'indexed', ontologyMappings: ['HazardCase', 'WorkOrder'],
    citation: 'never', reviewCycle: 'Rolling 12 months',
  },
  {
    id: 'kn-complaint-themes', title: 'Housing complaint themes', type: 'complaint_themes',
    domain: 'housing', audience: 'Staff', validFrom: '2025-01-01', validTo: '2025-12-31',
    owner: 'Complaints Lead', status: 'failed', ontologyMappings: [],
    citation: 'never', reviewCycle: 'Quarterly',
  },
  {
    id: 'kn-cx-feedback', title: 'Resident CX feedback (repairs)', type: 'cx_feedback',
    domain: 'housing', audience: 'Staff', validFrom: '2025-01-01', validTo: '2025-12-31',
    owner: 'CX Lead', status: 'indexed', ontologyMappings: [],
    citation: 'never', reviewCycle: 'Monthly',
  },
];

export function knowledgeForDomain(domain: OntologyDomain): KnowledgeSource[] {
  return KNOWLEDGE_REGISTRY.filter((k) => k.domain === domain);
}
