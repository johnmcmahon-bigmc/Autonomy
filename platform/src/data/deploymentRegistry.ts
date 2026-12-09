/**
 * Deployment registry — PRD 13 (Publish).
 *
 * Controls WHERE, to WHOM and under what assurance a procedure runs. A
 * deployment binds a procedure version to a channel + audience with an
 * authentication requirement, rollout percentage, environment, status and a
 * rollback version. Phase-0 visual prototype.
 */

import type { OntologyDomain } from './ontologyRegistry';
import { MT } from '@/lib/mtColors';

export type DeployChannel =
  | 'web_chat' | 'website' | 'whatsapp' | 'sms' | 'email' | 'voice' | 'staff_console' | 'api';

export type DeployStatus = 'live' | 'staged' | 'paused' | 'rolled_back';
export type DeployEnv = 'staging' | 'production';

export interface Deployment {
  id: string;
  domain: OntologyDomain;
  procedureName: string;
  procedureVersion: string;
  channel: DeployChannel;
  audience: string;
  authRequired: boolean;
  environment: DeployEnv;
  rolloutPct: number;
  status: DeployStatus;
  rollbackVersion: string;
  sla: string;
  escalationRoute: string;
}

export const CHANNEL_META: Record<DeployChannel, string> = {
  web_chat: 'Web chat',
  website: 'Website front door',
  whatsapp: 'WhatsApp',
  sms: 'SMS',
  email: 'Email',
  voice: 'Voice / IVR',
  staff_console: 'Staff console',
  api: 'API',
};

export const STATUS_META: Record<DeployStatus, { label: string; color: string }> = {
  live: { label: 'Live', color: MT.accent },
  staged: { label: 'Staged', color: MT.info },
  paused: { label: 'Paused', color: MT.warn },
  rolled_back: { label: 'Rolled back', color: MT.critical },
};

export const DEPLOYMENT_REGISTRY: Deployment[] = [
  {
    id: 'dep-damp-web', domain: 'housing', procedureName: 'Damp & Mould Report', procedureVersion: 'v1.4',
    channel: 'web_chat', audience: 'Residents', authRequired: true, environment: 'production',
    rolloutPct: 50, status: 'live', rollbackVersion: 'v1.3', sla: '2 hours', escalationRoute: 'Damp & mould specialist queue',
  },
  {
    id: 'dep-damp-staff', domain: 'housing', procedureName: 'Damp & Mould Report', procedureVersion: 'v1.4',
    channel: 'staff_console', audience: 'Contact centre', authRequired: true, environment: 'production',
    rolloutPct: 100, status: 'live', rollbackVersion: 'v1.3', sla: 'Same day', escalationRoute: 'Duty manager',
  },
  {
    id: 'dep-emergency-voice', domain: 'housing', procedureName: 'Emergency Repair', procedureVersion: 'v1.1',
    channel: 'voice', audience: 'Residents', authRequired: false, environment: 'production',
    rolloutPct: 100, status: 'live', rollbackVersion: 'v1.0', sla: '24 hours', escalationRoute: 'Out-of-hours repairs',
  },
  {
    id: 'dep-status-whatsapp', domain: 'housing', procedureName: 'Repair Status Chase', procedureVersion: 'v1.0',
    channel: 'whatsapp', audience: 'Residents (pilot)', authRequired: true, environment: 'staging',
    rolloutPct: 10, status: 'staged', rollbackVersion: '—', sla: 'Same day', escalationRoute: 'Repairs call centre',
  },
];

export function deploymentsForDomain(domain: OntologyDomain): Deployment[] {
  return DEPLOYMENT_REGISTRY.filter((d) => d.domain === domain);
}
