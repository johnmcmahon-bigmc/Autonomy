/**
 * Public-service connector registry — PRD 11.
 *
 * Moves from demo connectors to an executable connector *model*: each connector
 * declares its authentication, readable/writable objects, ontology mappings,
 * allowed actions, rate limits, error handling, dry-run support, audit
 * behaviour and data sensitivity. Phase-0 visual prototype — the schema is
 * credible and drives the Connectors UI, but nothing executes yet.
 */

import type { OntologyDomain } from './ontologyRegistry';
import { MT } from '@/lib/mtColors';

export type ConnectorAuth = 'oauth2' | 'api_key' | 'mutual_tls' | 'basic';

/**
 * Org-wide Connectors gallery category (PublicServicesConnectors.tsx) — a
 * separate taxonomy from `domain`/`OntologyDomain`, which scopes a *service
 * area's* own Connectors tab (ServiceAreaSettings.tsx) to what's relevant
 * for that specific area. A connector's `categories` are about which kind of
 * back-office function it serves across the whole organisation, not which
 * citizen-facing service area it's bound to — e.g. NEC appears once as a
 * Housing connector and again as a distinct Revenues & Benefits connector,
 * both genuinely separate systems of record on the same vendor's platform.
 *
 * A connector can belong to more than one category when it's genuinely the
 * *same* underlying system serving more than one function (e.g. Civica Cx
 * is one case-management platform used for Housing, Field Service and
 * Regulatory casework alike; IDOX/Arcus/MasterGov/NEC's regulatory-services
 * modules cover both Planning and Regulatory & Public Protection) — that's
 * `categories: ConnectorCategory[]`, not a duplicated connector per category.
 */
export type ConnectorCategory =
  | 'customer_services'
  | 'education_send'
  | 'field_service'
  | 'highways_asset'
  | 'housing'
  | 'notifications_comms'
  | 'payments'
  | 'planning_building'
  | 'regulatory_protection'
  | 'revenues_benefits'
  | 'social_care'
  | 'waste_environmental';

export const CONNECTOR_CATEGORY_META: Record<ConnectorCategory, string> = {
  customer_services: 'Customer eXperience',
  education_send: 'Education and SEND',
  field_service: 'Field Service Management',
  highways_asset: 'Highways, Place and Asset Management',
  housing: 'Housing',
  notifications_comms: 'Notifications and Communications',
  payments: 'Payments',
  planning_building: 'Planning and Building Control',
  regulatory_protection: 'Regulatory and Public Protection',
  revenues_benefits: 'Revenues and Benefits',
  social_care: 'Social Care',
  waste_environmental: 'Waste and Environmental Operations',
};

export interface ConnectorMapping {
  /** System-specific object/field */
  system: string;
  /** Canonical ontology object it maps to */
  canonical: string;
}

export interface ConnectorAction {
  name: string;
  /** Whether the action writes to the system of record */
  write: boolean;
  /** Whether Test mode must dry-run this action before it goes live */
  dryRunRequired: boolean;
}

export interface Connector {
  id: string;
  name: string;
  vendor: string;
  domain: OntologyDomain;
  /** Org-wide Connectors gallery grouping(s) — see ConnectorCategory doc above. */
  categories: ConnectorCategory[];
  /** Surfaced in the cross-cutting "Essentials" filter alongside the real categories. */
  essential: boolean;
  /** iconKey resolved by integrationIcons */
  iconKey: string;
  auth: ConnectorAuth;
  status: 'connected' | 'configured' | 'not_connected';
  /** Roadmap connector — surfaced under the "Coming soon" status tab. */
  comingSoon?: boolean;
  readObjects: string[];
  writeObjects: string[];
  mappings: ConnectorMapping[];
  actions: ConnectorAction[];
  rateLimit: string;
  errorHandling: string;
  dryRunSupported: boolean;
  auditBehaviour: string;
  dataSensitivity: 'operational' | 'personal' | 'special_category';
}

export const AUTH_META: Record<ConnectorAuth, string> = {
  oauth2: 'OAuth 2.0',
  api_key: 'API key',
  mutual_tls: 'Mutual TLS',
  basic: 'Basic auth',
};

export const CONNECTOR_REGISTRY: Connector[] = [
  // ── Housing ────────────────────────────────────────────────────────────────
  {
    id: 'nec_housing', name: 'NEC Housing', vendor: 'NEC Software Solutions', domain: 'housing',
    categories: ['housing'], essential: true,
    iconKey: 'NEC Housing', auth: 'oauth2', status: 'connected',
    readObjects: ['Tenancy', 'Property', 'WorkOrder', 'RepairHistory', 'VulnerabilityFlag'],
    writeObjects: ['WorkOrder', 'CaseNote', 'ContactPreference', 'HazardCase'],
    mappings: [
      { system: 'NEC WorkOrder', canonical: 'WorkOrder' },
      { system: 'NEC Tenancy', canonical: 'Tenancy' },
      { system: 'NEC Property', canonical: 'Property' },
      { system: 'NEC VulnerabilityFlag', canonical: 'VulnerabilityFlag' },
    ],
    actions: [
      { name: 'CreateWorkOrder', write: true, dryRunRequired: true },
      { name: 'AppendCaseNote', write: true, dryRunRequired: true },
      { name: 'UpdateContactPreference', write: true, dryRunRequired: true },
      { name: 'CreateHazardCase', write: true, dryRunRequired: true },
      { name: 'ReadTenancy', write: false, dryRunRequired: false },
    ],
    rateLimit: '120 req/min', errorHandling: 'Retry with backoff; halt procedure on 4xx',
    dryRunSupported: true, auditBehaviour: 'All writes recorded to the audit spine', dataSensitivity: 'special_category',
  },
  {
    id: 'mri_housing', name: 'MRI Housing', vendor: 'MRI Software', domain: 'housing',
    categories: ['housing'], essential: true,
    iconKey: 'MRI', auth: 'api_key', status: 'not_connected',
    readObjects: ['Resident', 'Tenancy', 'Property', 'Asset', 'RentAccount', 'RentTransaction', 'JobOrder', 'JobNote', 'Document'],
    writeObjects: ['JobOrder', 'JobNote', 'Document'],
    mappings: [
      { system: 'MRI JobOrder', canonical: 'WorkOrder' },
      { system: 'MRI Property', canonical: 'Property' },
      { system: 'MRI Resident', canonical: 'Resident' },
      { system: 'MRI RentAccount', canonical: 'Account' },
      { system: 'MRI RentTransaction', canonical: 'Transaction' },
    ],
    actions: [
      { name: 'CreateJobOrder', write: true, dryRunRequired: true },
      { name: 'AppendNote', write: true, dryRunRequired: true },
      { name: 'UploadDocument', write: true, dryRunRequired: true },
      { name: 'ReadResidentTenancy', write: false, dryRunRequired: false },
      { name: 'ReadProperty', write: false, dryRunRequired: false },
      { name: 'ReadRentAccount', write: false, dryRunRequired: false },
      { name: 'ReadRentTransactions', write: false, dryRunRequired: false },
      { name: 'ReadJob', write: false, dryRunRequired: false },
    ],
    rateLimit: 'Customer API profile', errorHandling: 'Retry transient failures with backoff; route permanent failures to a human task', dryRunSupported: true,
    auditBehaviour: 'Every read and write is recorded with the procedure, mapped inputs and outcome', dataSensitivity: 'personal',
  },
  {
    id: 'aareon_qlx', name: 'Aareon QL', vendor: 'Aareon', domain: 'housing',
    categories: ['housing'], essential: false,
    iconKey: 'Aareon', auth: 'api_key', status: 'configured',
    readObjects: ['Agreement', 'Property', 'RepairRequest'],
    writeObjects: ['RepairRequest', 'Note'],
    mappings: [
      { system: 'Aareon Agreement', canonical: 'Tenancy' },
      { system: 'Aareon RepairRequest', canonical: 'RepairCase' },
    ],
    actions: [
      { name: 'CreateRepairRequest', write: true, dryRunRequired: true },
      { name: 'ReadAgreement', write: false, dryRunRequired: false },
    ],
    rateLimit: '90 req/min', errorHandling: 'Retry once, then escalate', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'personal',
  },
  {
    id: 'rubixx_housing', name: 'Rubixx', vendor: 'Rubixx', domain: 'housing',
    categories: ['housing'], essential: false,
    iconKey: 'Rubixx', auth: 'oauth2', status: 'not_connected',
    readObjects: ['Tenancy', 'Property', 'RepairOrder'],
    writeObjects: ['RepairOrder', 'CaseNote'],
    mappings: [{ system: 'Rubixx RepairOrder', canonical: 'WorkOrder' }, { system: 'Rubixx Tenancy', canonical: 'Tenancy' }],
    actions: [{ name: 'CreateRepairOrder', write: true, dryRunRequired: true }, { name: 'ReadTenancy', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'personal',
  },
  // Civica Cx Housing also covers Field Service Management scheduling for
  // housing repairs — same system, two categories. Its Environmental
  // Health/regulatory counterpart is the separate `civica_apps_eh`
  // connector below (see the existing nodeLibrary.ts dataSourceNode
  // entries "Civica Cx Housing" vs "Civica APP EH" — this codebase already
  // treats them as genuinely different Civica products, not one).
  {
    id: 'civica_cx_housing', name: 'Civica Cx Housing', vendor: 'Civica', domain: 'housing',
    categories: ['housing', 'field_service'], essential: false,
    iconKey: 'Civica', auth: 'oauth2', status: 'configured',
    readObjects: ['Case', 'Contact', 'Interaction'],
    writeObjects: ['Case', 'Interaction'],
    mappings: [
      { system: 'Civica Case', canonical: 'Case' },
      { system: 'Civica Contact', canonical: 'Person' },
    ],
    actions: [
      { name: 'CreateCase', write: true, dryRunRequired: true },
      { name: 'LogInteraction', write: true, dryRunRequired: true },
    ],
    rateLimit: '100 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'personal',
  },

  // ── Customer eXperience ──────────────────────────────────────────────────
  {
    id: 'dynamics365_customer', name: 'Dynamics 365', vendor: 'Microsoft', domain: 'civic',
    categories: ['customer_services'], essential: true,
    iconKey: 'Microsoft Dynamics', auth: 'oauth2', status: 'not_connected',
    readObjects: ['Case', 'Contact', 'Activity'],
    writeObjects: ['Case', 'Activity'],
    mappings: [{ system: 'Dynamics Case', canonical: 'Case' }, { system: 'Dynamics Contact', canonical: 'Person' }],
    actions: [{ name: 'CreateCase', write: true, dryRunRequired: true }, { name: 'LogActivity', write: true, dryRunRequired: true }],
    rateLimit: 'Account-level (Dataverse)', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'personal',
  },
  {
    id: 'govservice', name: 'govService', vendor: 'Granicus', domain: 'civic',
    categories: ['customer_services'], essential: false,
    iconKey: 'govService', auth: 'oauth2', status: 'not_connected',
    readObjects: ['ServiceRequest', 'Applicant'],
    writeObjects: ['ServiceRequest'],
    mappings: [{ system: 'govService Request', canonical: 'Case' }],
    actions: [{ name: 'CreateServiceRequest', write: true, dryRunRequired: true }, { name: 'ReadServiceRequest', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'personal',
  },
  {
    id: 'jadu', name: 'Jadu', vendor: 'Jadu', domain: 'civic',
    categories: ['customer_services'], essential: false,
    iconKey: 'Jadu', auth: 'oauth2', status: 'not_connected',
    readObjects: ['Form', 'Case', 'Contact'],
    writeObjects: ['Case'],
    mappings: [{ system: 'Jadu Case', canonical: 'Case' }],
    actions: [{ name: 'CreateCase', write: true, dryRunRequired: true }, { name: 'ReadForm', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'personal',
  },
  {
    id: 'netcall', name: 'Netcall', vendor: 'Netcall', domain: 'civic',
    categories: ['customer_services'], essential: false,
    iconKey: 'Netcall', auth: 'api_key', status: 'not_connected',
    readObjects: ['Interaction', 'Contact'],
    writeObjects: ['Interaction'],
    mappings: [{ system: 'Netcall Interaction', canonical: 'Communication' }],
    actions: [{ name: 'LogInteraction', write: true, dryRunRequired: true }],
    rateLimit: '60 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'operational',
  },
  {
    id: 'cx_feedback', name: 'CX-Feedback', vendor: 'CX-Feedback', domain: 'civic',
    categories: ['customer_services'], essential: false,
    iconKey: 'CX-Feedback', auth: 'api_key', status: 'not_connected',
    readObjects: ['Survey', 'SurveyResponse', 'Contact'],
    writeObjects: ['SurveyInvite', 'SurveyResponseLog'],
    mappings: [
      { system: 'CX-Feedback Survey', canonical: 'Survey' },
      { system: 'CX-Feedback Response', canonical: 'Feedback' },
    ],
    actions: [
      { name: 'TriggerSurvey', write: true, dryRunRequired: true },
      { name: 'FetchResponses', write: false, dryRunRequired: false },
    ],
    rateLimit: '120 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Invites and responses logged', dataSensitivity: 'personal',
  },

  // ── Education and SEND ───────────────────────────────────────────────────
  {
    id: 'ehc_hub', name: 'EHC Hub', vendor: 'Idox', domain: 'civic',
    categories: ['education_send'], essential: false,
    iconKey: 'EHC Hub', auth: 'oauth2', status: 'not_connected',
    readObjects: ['EHCPlan', 'Person', 'Assessment'],
    writeObjects: ['EHCPlan'],
    mappings: [{ system: 'EHC Hub Plan', canonical: 'Case' }],
    actions: [{ name: 'UpdateEHCPlan', write: true, dryRunRequired: true }, { name: 'ReadEHCPlan', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Halt on error; require caseworker approval', dryRunSupported: true,
    auditBehaviour: 'Writes logged with actor + payload', dataSensitivity: 'special_category',
  },
  {
    id: 'eyes_education', name: 'EYES', vendor: 'System C', domain: 'civic',
    categories: ['education_send'], essential: false,
    iconKey: 'EYES', auth: 'oauth2', status: 'not_connected',
    readObjects: ['Child', 'Placement', 'Provider'],
    writeObjects: ['Placement'],
    mappings: [{ system: 'EYES Placement', canonical: 'Case' }],
    actions: [{ name: 'UpdatePlacement', write: true, dryRunRequired: true }, { name: 'ReadPlacement', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'special_category',
  },
  {
    id: 'mri_education', name: 'MRI Education', vendor: 'MRI Software', domain: 'civic',
    categories: ['education_send'], essential: true,
    iconKey: 'MRI Education', auth: 'oauth2', status: 'not_connected',
    readObjects: ['Student', 'Placement', 'Attendance'],
    writeObjects: ['Placement'],
    mappings: [{ system: 'MRI Placement', canonical: 'Case' }],
    actions: [{ name: 'UpdatePlacement', write: true, dryRunRequired: true }, { name: 'ReadAttendance', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'special_category',
  },
  {
    id: 'synergy_education', name: 'Synergy', vendor: 'The Access Group', domain: 'civic',
    categories: ['education_send'], essential: false,
    iconKey: 'Synergy', auth: 'oauth2', status: 'not_connected',
    readObjects: ['Student', 'Placement', 'Attendance'],
    writeObjects: ['Placement'],
    mappings: [{ system: 'Synergy Placement', canonical: 'Case' }],
    actions: [{ name: 'UpdatePlacement', write: true, dryRunRequired: true }, { name: 'ReadAttendance', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'special_category',
  },

  // ── Field Service Management (Civica Cx already listed under Housing) ───
  {
    id: 'oneserve', name: 'Oneserve', vendor: 'Oneserve', domain: 'civic',
    categories: ['field_service'], essential: false,
    iconKey: 'Oneserve', auth: 'api_key', status: 'not_connected',
    readObjects: ['Job', 'Engineer', 'Schedule'],
    writeObjects: ['Job'],
    mappings: [{ system: 'Oneserve Job', canonical: 'WorkOrder' }],
    actions: [{ name: 'ScheduleJob', write: true, dryRunRequired: true }, { name: 'ReadSchedule', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'operational',
  },
  {
    id: 'rocc_fsm', name: 'ROCC', vendor: 'ROCC Ltd', domain: 'civic',
    categories: ['field_service'], essential: false,
    iconKey: 'ROCC', auth: 'api_key', status: 'not_connected',
    readObjects: ['Job', 'Engineer', 'Schedule'],
    writeObjects: ['Job'],
    mappings: [{ system: 'ROCC Job', canonical: 'WorkOrder' }],
    actions: [{ name: 'ScheduleJob', write: true, dryRunRequired: true }, { name: 'ReadSchedule', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'operational',
  },
  {
    id: 'totalmobile', name: 'Totalmobile', vendor: 'Totalmobile', domain: 'civic',
    categories: ['field_service'], essential: true,
    iconKey: 'Totalmobile', auth: 'api_key', status: 'not_connected',
    readObjects: ['Job', 'Engineer', 'Schedule'],
    writeObjects: ['Job'],
    mappings: [{ system: 'Totalmobile Job', canonical: 'WorkOrder' }],
    actions: [{ name: 'ScheduleJob', write: true, dryRunRequired: true }, { name: 'ReadSchedule', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'operational',
  },

  // ── Highways, Place and Asset Management ────────────────────────────────
  // Alloy also serves Waste and Environmental Operations — one asset/
  // inspection platform, not two separate connectors.
  {
    id: 'alloy', name: 'Alloy', vendor: 'Causeway', domain: 'waste',
    categories: ['highways_asset', 'waste_environmental'], essential: false,
    iconKey: 'Alloy', auth: 'api_key', status: 'not_connected',
    readObjects: ['Asset', 'Inspection', 'Job'],
    writeObjects: ['Job'],
    mappings: [{ system: 'Alloy Job', canonical: 'Case' }],
    actions: [{ name: 'LogJob', write: true, dryRunRequired: true }, { name: 'ReadAsset', write: false, dryRunRequired: false }],
    rateLimit: '90 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'operational',
  },
  {
    id: 'confirm_asset', name: 'Confirm', vendor: 'Siemens', domain: 'civic',
    categories: ['highways_asset'], essential: true,
    iconKey: 'Confirm', auth: 'api_key', status: 'not_connected',
    readObjects: ['Asset', 'Inspection', 'WorkOrder'],
    writeObjects: ['WorkOrder'],
    mappings: [{ system: 'Confirm WorkOrder', canonical: 'WorkOrder' }],
    actions: [{ name: 'CreateWorkOrder', write: true, dryRunRequired: true }, { name: 'ReadAsset', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'operational',
  },
  {
    id: 'civica_property_management', name: 'Civica Property Management', vendor: 'Civica', domain: 'civic',
    categories: ['highways_asset'], essential: false,
    iconKey: 'Civica Property Management', auth: 'oauth2', status: 'not_connected',
    readObjects: ['Asset', 'Property', 'WorkOrder'],
    writeObjects: ['WorkOrder'],
    mappings: [{ system: 'Civica WorkOrder', canonical: 'WorkOrder' }],
    actions: [{ name: 'CreateWorkOrder', write: true, dryRunRequired: true }, { name: 'ReadAsset', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'operational',
  },
  {
    id: 'mri_horizon', name: 'MRI Horizon', vendor: 'MRI Software', domain: 'civic',
    categories: ['highways_asset'], essential: false,
    iconKey: 'MRI Horizon', auth: 'oauth2', status: 'not_connected',
    readObjects: ['Asset', 'Property', 'WorkOrder'],
    writeObjects: ['WorkOrder'],
    mappings: [{ system: 'MRI Horizon WorkOrder', canonical: 'WorkOrder' }],
    actions: [{ name: 'CreateWorkOrder', write: true, dryRunRequired: true }, { name: 'ReadAsset', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'operational',
  },
  {
    id: 'symology', name: 'Symology', vendor: 'Symology', domain: 'civic',
    categories: ['highways_asset'], essential: false,
    iconKey: 'Symology', auth: 'api_key', status: 'not_connected',
    readObjects: ['Asset', 'Inspection', 'WorkOrder'],
    writeObjects: ['WorkOrder'],
    mappings: [{ system: 'Symology WorkOrder', canonical: 'WorkOrder' }],
    actions: [{ name: 'CreateWorkOrder', write: true, dryRunRequired: true }, { name: 'ReadAsset', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'operational',
  },

  // ── Notifications and Communications ────────────────────────────────────
  {
    id: 'govuk_notify', name: 'GOV.UK Notify', vendor: 'GDS', domain: 'civic',
    categories: ['notifications_comms'], essential: true,
    iconKey: 'GOV.UK Notify', auth: 'api_key', status: 'connected',
    readObjects: ['NotificationStatus'],
    writeObjects: ['Notification'],
    mappings: [{ system: 'Notify Notification', canonical: 'Communication' }],
    actions: [
      { name: 'SendSMS', write: true, dryRunRequired: true },
      { name: 'SendEmail', write: true, dryRunRequired: true },
      { name: 'SendLetter', write: true, dryRunRequired: true },
    ],
    rateLimit: '3,000 msg/min', errorHandling: 'Retry transient failures; report permanent failures',
    dryRunSupported: true, auditBehaviour: 'Delivery receipts stored against the case', dataSensitivity: 'personal',
  },
  {
    id: 'govdelivery', name: 'govDelivery', vendor: 'Granicus', domain: 'civic',
    categories: ['notifications_comms'], essential: false,
    iconKey: 'govDelivery', auth: 'api_key', status: 'not_connected',
    readObjects: ['NotificationStatus'],
    writeObjects: ['Notification'],
    mappings: [{ system: 'govDelivery Notification', canonical: 'Communication' }],
    actions: [{ name: 'SendNotification', write: true, dryRunRequired: true }],
    rateLimit: 'Account-level', errorHandling: 'Retry transient failures', dryRunSupported: true,
    auditBehaviour: 'Delivery receipts stored against the case', dataSensitivity: 'personal',
  },
  {
    id: 'ms_teams_public_sector', name: 'Microsoft Teams', vendor: 'Microsoft', domain: 'civic',
    categories: ['notifications_comms'], essential: false,
    iconKey: 'MS Teams', auth: 'oauth2', status: 'not_connected',
    readObjects: ['ChannelMessage'],
    writeObjects: ['ChannelMessage'],
    mappings: [{ system: 'Teams Message', canonical: 'Communication' }],
    actions: [{ name: 'PostMessage', write: true, dryRunRequired: true }],
    rateLimit: 'Account-level (Microsoft Graph)', errorHandling: 'Retry with backoff',
    dryRunSupported: true, auditBehaviour: 'Posted messages logged', dataSensitivity: 'operational',
  },
  {
    id: 'slack_public_sector', name: 'Slack', vendor: 'Slack Technologies', domain: 'civic',
    categories: ['notifications_comms'], essential: false,
    iconKey: 'Slack', auth: 'oauth2', status: 'not_connected',
    readObjects: ['ChannelMessage'],
    writeObjects: ['ChannelMessage'],
    mappings: [{ system: 'Slack Message', canonical: 'Communication' }],
    actions: [{ name: 'PostMessage', write: true, dryRunRequired: true }],
    rateLimit: 'Tier 3 (Slack Web API)', errorHandling: 'Retry with backoff',
    dryRunSupported: true, auditBehaviour: 'Posted messages logged', dataSensitivity: 'operational',
  },
  {
    id: 'whatsapp_public_sector', name: 'WhatsApp', vendor: 'Meta', domain: 'civic',
    categories: ['notifications_comms'], essential: false,
    iconKey: 'WhatsApp', auth: 'api_key', status: 'not_connected',
    readObjects: ['MessageStatus'],
    writeObjects: ['Message'],
    mappings: [{ system: 'WhatsApp Message', canonical: 'Communication' }],
    actions: [{ name: 'SendMessage', write: true, dryRunRequired: true }],
    rateLimit: 'Account-level (WhatsApp Business API)', errorHandling: 'Retry transient failures',
    dryRunSupported: true, auditBehaviour: 'Delivery receipts stored against the case', dataSensitivity: 'personal',
  },

  // ── Payments ──────────────────────────────────────────────────────────────
  {
    id: 'adelante', name: 'Adelante SmartPay', vendor: 'Adelante', domain: 'civic',
    categories: ['payments'], essential: false,
    iconKey: 'Adelante', auth: 'api_key', status: 'not_connected',
    readObjects: ['PaymentStatus'],
    writeObjects: ['Payment'],
    mappings: [{ system: 'SmartPay Transaction', canonical: 'Transaction' }],
    actions: [{ name: 'CreatePayment', write: true, dryRunRequired: true }],
    rateLimit: 'Account-level (Adelante)', errorHandling: 'Webhook-driven status resolution',
    dryRunSupported: true, auditBehaviour: 'Every payment attempt logged', dataSensitivity: 'personal',
  },
  {
    id: 'civica_pay', name: 'Civica Pay', vendor: 'Civica', domain: 'civic',
    categories: ['payments'], essential: false,
    iconKey: 'Civica Pay', auth: 'api_key', status: 'not_connected',
    readObjects: ['PaymentStatus'],
    writeObjects: ['Payment'],
    mappings: [{ system: 'Civica Pay Transaction', canonical: 'Transaction' }],
    actions: [{ name: 'CreatePayment', write: true, dryRunRequired: true }],
    rateLimit: 'Account-level (Civica Pay)', errorHandling: 'Webhook-driven status resolution',
    dryRunSupported: true, auditBehaviour: 'Every payment attempt logged', dataSensitivity: 'personal',
  },
  {
    id: 'govuk_pay', name: 'GOV.UK Pay', vendor: 'GDS', domain: 'civic',
    categories: ['payments'], essential: true,
    iconKey: 'GOV.UK Pay', auth: 'api_key', status: 'connected',
    readObjects: ['PaymentStatus'],
    writeObjects: ['Payment'],
    mappings: [{ system: 'Pay Payment', canonical: 'Transaction' }],
    actions: [
      { name: 'CreatePayment', write: true, dryRunRequired: true },
    ],
    rateLimit: 'Account-level (GOV.UK Pay)', errorHandling: 'Webhook-driven status resolution; re-fetch authoritative state before acting',
    dryRunSupported: true, auditBehaviour: 'Every payment attempt logged to govuk_pay_payments', dataSensitivity: 'personal',
  },
  {
    id: 'pay360', name: 'Pay360', vendor: 'Pay360', domain: 'civic',
    categories: ['payments'], essential: false,
    iconKey: 'Pay360', auth: 'api_key', status: 'not_connected',
    readObjects: ['PaymentStatus'],
    writeObjects: ['Payment'],
    mappings: [{ system: 'Pay360 Transaction', canonical: 'Transaction' }],
    actions: [{ name: 'CreatePayment', write: true, dryRunRequired: true }],
    rateLimit: 'Account-level (Pay360)', errorHandling: 'Webhook-driven status resolution',
    dryRunSupported: true, auditBehaviour: 'Every payment attempt logged', dataSensitivity: 'personal',
  },

  // ── Planning and Building Control / Regulatory and Public Protection ────
  // Arcus, MasterGov and NEC's regulatory-services modules each cover both
  // Planning applications and wider Regulatory & Public Protection casework
  // (environmental health, licensing) on one account — both categories on
  // one connector. IDOX is the exception: this codebase already treats
  // "Idox Uniform" (planning) and "Idox Public Protection" (environmental
  // health/regulatory) as genuinely separate products with separate
  // dataSourceNode/systemUpdateNode entries — kept as two connectors here
  // to match, rather than merging them into one.
  {
    id: 'arcus_planning', name: 'Arcus', vendor: 'Arcus Global', domain: 'planning',
    categories: ['planning_building', 'regulatory_protection'], essential: false,
    iconKey: 'Arcus', auth: 'api_key', status: 'not_connected',
    readObjects: ['Application', 'Case', 'SiteHistory'],
    writeObjects: ['Application', 'Case'],
    mappings: [{ system: 'Arcus Application', canonical: 'Case' }, { system: 'Arcus Site', canonical: 'Address' }],
    actions: [{ name: 'RegisterApplication', write: true, dryRunRequired: true }, { name: 'ReadSiteHistory', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'operational',
  },
  {
    id: 'idox_uniform', name: 'Idox Uniform', vendor: 'Idox', domain: 'planning',
    categories: ['planning_building'], essential: true,
    iconKey: 'Idox', auth: 'api_key', status: 'not_connected',
    readObjects: ['Application', 'Consultee', 'SiteHistory'],
    writeObjects: ['Application', 'Note'],
    mappings: [{ system: 'Idox Application', canonical: 'Case' }, { system: 'Idox Site', canonical: 'Address' }],
    actions: [
      { name: 'RegisterApplication', write: true, dryRunRequired: true },
      { name: 'RouteToConsultee', write: true, dryRunRequired: true },
    ],
    rateLimit: '60 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'operational',
  },
  {
    id: 'mastergov', name: 'MasterGov', vendor: 'DEF Software', domain: 'planning',
    categories: ['planning_building', 'regulatory_protection'], essential: false,
    iconKey: 'MasterGov', auth: 'api_key', status: 'not_connected',
    readObjects: ['Application', 'Case', 'SiteHistory'],
    writeObjects: ['Application', 'Case'],
    mappings: [{ system: 'MasterGov Application', canonical: 'Case' }],
    actions: [{ name: 'RegisterApplication', write: true, dryRunRequired: true }, { name: 'ReadSiteHistory', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'operational',
  },
  {
    id: 'nec_planning', name: 'NEC Regulatory Services', vendor: 'NEC Software Solutions', domain: 'planning',
    categories: ['planning_building', 'regulatory_protection'], essential: false,
    iconKey: 'NEC Housing', auth: 'oauth2', status: 'not_connected',
    readObjects: ['Application', 'Case', 'SiteHistory'],
    writeObjects: ['Application', 'Case'],
    mappings: [{ system: 'NEC Application', canonical: 'Case' }],
    actions: [{ name: 'RegisterApplication', write: true, dryRunRequired: true }, { name: 'ReadSiteHistory', write: false, dryRunRequired: false }],
    rateLimit: '90 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'operational',
  },
  {
    id: 'planning_portal', name: 'Planning Portal', vendor: 'Planning Portal', domain: 'planning',
    categories: ['planning_building'], essential: true,
    iconKey: 'Planning Portal', auth: 'api_key', status: 'not_connected',
    readObjects: ['Application', 'Consultee'],
    writeObjects: ['Application'],
    mappings: [{ system: 'Planning Portal Application', canonical: 'Case' }],
    actions: [{ name: 'ReceiveApplication', write: true, dryRunRequired: true }, { name: 'ReadApplication', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'operational',
  },
  // Idox's Environmental Health / regulatory product — a separate system
  // from Idox Uniform above, matching the existing "Idox Public
  // Protection" dataSourceNode entry.
  {
    id: 'idox_public_protection', name: 'Idox Public Protection', vendor: 'Idox', domain: 'planning',
    categories: ['regulatory_protection'], essential: true,
    iconKey: 'Idox', auth: 'api_key', status: 'not_connected',
    readObjects: ['Case', 'Premises', 'Licence'],
    writeObjects: ['Case'],
    mappings: [{ system: 'Idox Case', canonical: 'Case' }],
    actions: [{ name: 'CreateCase', write: true, dryRunRequired: true }, { name: 'ReadPremises', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'operational',
  },
  // Civica's Environmental Health / regulatory product — matching the
  // existing "Civica APP EH" dataSourceNode entry, separate from Civica Cx
  // Housing above.
  {
    id: 'civica_apps_eh', name: 'Civica APP Environmental Health', vendor: 'Civica', domain: 'planning',
    categories: ['regulatory_protection'], essential: false,
    iconKey: 'Civica', auth: 'oauth2', status: 'not_connected',
    readObjects: ['Case', 'Premises', 'Licence'],
    writeObjects: ['Case'],
    mappings: [{ system: 'Civica Case', canonical: 'Case' }],
    actions: [{ name: 'CreateCase', write: true, dryRunRequired: true }, { name: 'ReadPremises', write: false, dryRunRequired: false }],
    rateLimit: '100 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'operational',
  },

  // ── Revenues and Benefits (NEC/MRI/Civica also serve Housing/Regulatory
  // under different product lines; kept as distinct connectors since
  // they're genuinely separate systems of record) ─────────────────────────
  {
    id: 'civica_revenues_benefits', name: 'Civica Revenues & Benefits', vendor: 'Civica', domain: 'benefits',
    categories: ['revenues_benefits'], essential: false,
    iconKey: 'Civica', auth: 'oauth2', status: 'not_connected',
    readObjects: ['Claim', 'Household', 'Award'],
    writeObjects: ['Award', 'CaseNote'],
    mappings: [{ system: 'Civica Claim', canonical: 'Case' }],
    actions: [{ name: 'AdjustAward', write: true, dryRunRequired: true }, { name: 'ReadClaim', write: false, dryRunRequired: false }],
    rateLimit: '100 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'special_category',
  },
  {
    id: 'mri_revenues_benefits', name: 'MRI Revenues & Benefits', vendor: 'MRI Software', domain: 'benefits',
    categories: ['revenues_benefits'], essential: false,
    iconKey: 'MRI', auth: 'oauth2', status: 'not_connected',
    readObjects: ['Claim', 'Household', 'Award'],
    writeObjects: ['Award', 'CaseNote'],
    mappings: [{ system: 'MRI Claim', canonical: 'Case' }],
    actions: [{ name: 'AdjustAward', write: true, dryRunRequired: true }, { name: 'ReadClaim', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged with actor + payload', dataSensitivity: 'special_category',
  },
  {
    id: 'nec_revenues_benefits', name: 'NEC Revenues & Benefits', vendor: 'NEC Software Solutions', domain: 'benefits',
    categories: ['revenues_benefits'], essential: true,
    iconKey: 'NEC Housing', auth: 'oauth2', status: 'not_connected',
    readObjects: ['Claim', 'Household', 'Award'],
    writeObjects: ['Award', 'CaseNote'],
    mappings: [{ system: 'NEC Claim', canonical: 'Case' }],
    actions: [{ name: 'AdjustAward', write: true, dryRunRequired: true }, { name: 'ReadClaim', write: false, dryRunRequired: false }],
    rateLimit: '90 req/min', errorHandling: 'Halt on error; require caseworker approval', dryRunSupported: true,
    auditBehaviour: 'All award changes audit-reconstructable', dataSensitivity: 'special_category',
  },

  // ── Social Care ──────────────────────────────────────────────────────────
  {
    id: 'caredirector', name: 'CareDirector', vendor: 'System C', domain: 'adult_social_care',
    categories: ['social_care'], essential: false,
    // No confidently-confirmed single marketing domain — "CareDirector" is
    // used by more than one vendor for a similarly-named product, so the
    // honest generic-icon fallback beats guessing which one.
    iconKey: 'CareDirector', auth: 'oauth2', status: 'not_connected',
    readObjects: ['CaseRecord', 'Person', 'Assessment'],
    writeObjects: ['CaseRecord', 'Assessment'],
    mappings: [{ system: 'CareDirector CaseRecord', canonical: 'Case' }],
    actions: [{ name: 'CreateAssessment', write: true, dryRunRequired: true }, { name: 'ReadCaseRecord', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Halt on error; require caseworker approval', dryRunSupported: true,
    auditBehaviour: 'Writes logged with actor + payload', dataSensitivity: 'special_category',
  },
  {
    id: 'carefirst_social_care', name: 'CareFirst', vendor: 'OLM Systems', domain: 'adult_social_care',
    categories: ['social_care'], essential: false,
    // Deliberately no icon URL — CareFirst's original vendor site has no
    // confirmed live marketing domain (succeeded by Civica ECLIPSE below),
    // and carefirst.co.uk belongs to an unrelated care-staffing agency.
    iconKey: 'Carefirst', auth: 'oauth2', status: 'not_connected',
    readObjects: ['CaseRecord', 'Person', 'Assessment'],
    writeObjects: ['CaseRecord', 'Assessment'],
    mappings: [{ system: 'CareFirst CaseRecord', canonical: 'Case' }],
    actions: [{ name: 'CreateAssessment', write: true, dryRunRequired: true }, { name: 'ReadCaseRecord', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Halt on error; require caseworker approval', dryRunSupported: true,
    auditBehaviour: 'Writes logged with actor + payload', dataSensitivity: 'special_category',
  },
  {
    id: 'eclipse_social_care', name: 'Eclipse', vendor: 'Civica', domain: 'adult_social_care',
    categories: ['social_care'], essential: false,
    iconKey: 'Eclipse', auth: 'oauth2', status: 'not_connected',
    readObjects: ['CaseRecord', 'Person', 'Assessment'],
    writeObjects: ['CaseRecord', 'Assessment'],
    mappings: [{ system: 'Eclipse CaseRecord', canonical: 'Case' }],
    actions: [{ name: 'CreateAssessment', write: true, dryRunRequired: true }, { name: 'ReadCaseRecord', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Halt on error; require caseworker approval', dryRunSupported: true,
    auditBehaviour: 'Writes logged with actor + payload', dataSensitivity: 'special_category',
  },
  {
    id: 'liquid_logic', name: 'Liquidlogic', vendor: 'System C', domain: 'adult_social_care',
    categories: ['social_care'], essential: true,
    iconKey: 'Liquid Logic', auth: 'oauth2', status: 'not_connected',
    readObjects: ['CaseRecord', 'Person', 'Assessment'],
    writeObjects: ['CaseRecord', 'Assessment'],
    mappings: [{ system: 'Liquidlogic CaseRecord', canonical: 'Case' }],
    actions: [{ name: 'CreateAssessment', write: true, dryRunRequired: true }, { name: 'ReadCaseRecord', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Halt on error; require caseworker approval', dryRunSupported: true,
    auditBehaviour: 'Writes logged with actor + payload', dataSensitivity: 'special_category',
  },
  {
    id: 'mosaic_social_care', name: 'Mosaic', vendor: 'The Access Group', domain: 'adult_social_care',
    categories: ['social_care'], essential: false,
    iconKey: 'Mosaic', auth: 'oauth2', status: 'not_connected',
    readObjects: ['CaseRecord', 'Person', 'Assessment'],
    writeObjects: ['CaseRecord', 'Assessment'],
    mappings: [{ system: 'Mosaic CaseRecord', canonical: 'Case' }],
    actions: [{ name: 'CreateAssessment', write: true, dryRunRequired: true }, { name: 'ReadCaseRecord', write: false, dryRunRequired: false }],
    rateLimit: '60 req/min', errorHandling: 'Halt on error; require caseworker approval', dryRunSupported: true,
    auditBehaviour: 'Writes logged with actor + payload', dataSensitivity: 'special_category',
  },

  // ── Waste and Environmental Operations (Alloy already listed under
  // Highways, Place and Asset Management) ─────────────────────────────────
  {
    id: 'amcs', name: 'AMCS', vendor: 'AMCS Group', domain: 'waste',
    categories: ['waste_environmental'], essential: false,
    iconKey: 'AMCS', auth: 'api_key', status: 'not_connected',
    readObjects: ['Collection', 'Round', 'Job'],
    writeObjects: ['Job'],
    mappings: [{ system: 'AMCS Job', canonical: 'Case' }],
    actions: [{ name: 'LogJob', write: true, dryRunRequired: true }],
    rateLimit: '90 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'operational',
  },
  {
    id: 'bartec_collective', name: 'Bartec Collective', vendor: 'Bartec', domain: 'waste',
    categories: ['waste_environmental'], essential: true,
    iconKey: 'Bartec', auth: 'api_key', status: 'not_connected',
    readObjects: ['Collection', 'MissedBin', 'InCabReport'],
    writeObjects: ['Job'],
    mappings: [{ system: 'Bartec Job', canonical: 'Case' }],
    actions: [{ name: 'LogMissedBin', write: true, dryRunRequired: true }],
    rateLimit: '120 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'operational',
  },
  {
    id: 'routeware', name: 'Routeware', vendor: 'Routeware', domain: 'waste',
    categories: ['waste_environmental'], essential: false,
    iconKey: 'Routeware', auth: 'api_key', status: 'not_connected',
    readObjects: ['Collection', 'Round', 'Job'],
    writeObjects: ['Job'],
    mappings: [{ system: 'Routeware Job', canonical: 'Case' }],
    actions: [{ name: 'LogJob', write: true, dryRunRequired: true }],
    rateLimit: '90 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'operational',
  },
  {
    id: 'whitespace_waste', name: 'Whitespace', vendor: 'Whitespace Work Software', domain: 'waste',
    categories: ['waste_environmental'], essential: false,
    iconKey: 'Whitespace', auth: 'api_key', status: 'not_connected',
    readObjects: ['Collection', 'Round', 'Job'],
    writeObjects: ['Job'],
    mappings: [{ system: 'Whitespace Job', canonical: 'Case' }],
    actions: [{ name: 'LogJob', write: true, dryRunRequired: true }],
    rateLimit: '90 req/min', errorHandling: 'Retry with backoff', dryRunSupported: true,
    auditBehaviour: 'Writes logged', dataSensitivity: 'operational',
  },
];

export function connectorsForDomain(domain: OntologyDomain): Connector[] {
  // Civic connectors (e.g. GOV.UK Notify) are available to every area.
  return CONNECTOR_REGISTRY.filter((c) => c.domain === domain || c.domain === 'civic');
}

/** Org-wide Connectors gallery filter — see ConnectorCategory doc above. */
export function connectorsForCategory(category: ConnectorCategory): Connector[] {
  return CONNECTOR_REGISTRY.filter((c) => c.categories.includes(category));
}

/** Cross-cutting "Essentials" filter, alongside the real categories. */
export function essentialConnectors(): Connector[] {
  return CONNECTOR_REGISTRY.filter((c) => c.essential);
}

export function getConnector(id: string | undefined): Connector | undefined {
  if (!id) return undefined;
  return CONNECTOR_REGISTRY.find((c) => c.id === id);
}

export const SENSITIVITY_COLOR: Record<Connector['dataSensitivity'], string> = {
  operational: MT.info,
  personal: MT.warn,
  special_category: MT.critical,
};
