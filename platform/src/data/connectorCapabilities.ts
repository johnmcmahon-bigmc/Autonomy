
import { publicServiceConnectorById } from '@/data/publicServiceConnectorCatalogue';

export type ConnectorFieldType = 'text' | 'number' | 'boolean' | 'date' | 'datetime' | 'object' | 'list';
export type ConnectorCapabilityDirection = 'read' | 'write';
export type ConnectorRuntimeSupport = 'live' | 'profile_required';

export interface ConnectorCapabilityField {
  semanticKey: string;
  label: string;
  type: ConnectorFieldType;
  required?: boolean;
  sensitive?: boolean;
  description?: string;
}

export interface ConnectorCapabilityContract {
  id: string;
  label: string;
  description: string;
  direction: ConnectorCapabilityDirection;
  operation: string;
  domain: string;
  domainLabel: string;
  primaryObject: string;
  objectKeys: string[];
  inputs: ConnectorCapabilityField[];
  outputs: ConnectorCapabilityField[];
  runtimeSupport?: ConnectorRuntimeSupport;
  dryRunRequired?: boolean;
}

const CAPABILITIES: Record<string, ConnectorCapabilityContract[]> = {
  nec_housing: [
    {
      id: 'property.lookup_occupancy', label: 'Find resident property and tenancy', description: 'Match a resident to an occupied property and return tenancy, property and vulnerability context.', direction: 'read', operation: 'ReadTenancy', domain: 'resident_tenancy', domainLabel: 'Resident and tenancy', primaryObject: 'Tenancy', objectKeys: ['tenancy', 'property', 'vulnerability_flag'], runtimeSupport: 'live',
      inputs: [{ semanticKey: 'property.house_number', label: 'House or flat number', type: 'text', required: true }, { semanticKey: 'property.postcode', label: 'Postcode', type: 'text', required: true }, { semanticKey: 'resident.surname', label: 'Resident surname', type: 'text', required: true, sensitive: true }],
      outputs: [{ semanticKey: 'tenancy.tenancy_ref', label: 'Tenancy reference', type: 'text' }, { semanticKey: 'tenancy.type', label: 'Tenancy type', type: 'text' }, { semanticKey: 'property.uprn', label: 'Property UPRN', type: 'text' }, { semanticKey: 'property.address', label: 'Matched property address', type: 'text' }, { semanticKey: 'resident.vulnerability_flags', label: 'Vulnerability flags', type: 'list', sensitive: true }],
    },
    {
      id: 'repairs.read_history', label: 'Read repair history', description: 'Retrieve prior repair and hazard activity for the matched tenancy or property.', direction: 'read', operation: 'ReadTenancy', domain: 'repairs', domainLabel: 'Repairs and jobs', primaryObject: 'Work order', objectKeys: ['work_order'], runtimeSupport: 'live',
      inputs: [{ semanticKey: 'property.uprn', label: 'Property UPRN', type: 'text', required: true }],
      outputs: [{ semanticKey: 'repair.latest.reference', label: 'Latest work-order reference', type: 'text' }, { semanticKey: 'repair.latest.status', label: 'Latest work-order status', type: 'text' }, { semanticKey: 'repair.latest.raised_at', label: 'Latest work-order date', type: 'datetime' }],
    },
  ],
  mri_housing: [
    {
      id: 'mri.resident_tenancy.find', label: 'Find resident and tenancy', description: 'Retrieve resident, household and tenancy context from the customer’s enabled MRI Housing API package.', direction: 'read', operation: 'resident_tenancy.find', domain: 'resident_tenancy', domainLabel: 'Resident and tenancy', primaryObject: 'Tenancy', objectKeys: ['resident', 'tenancy'], runtimeSupport: 'profile_required',
      inputs: [{ semanticKey: 'property.postcode', label: 'Postcode', type: 'text', required: true }, { semanticKey: 'resident.surname', label: 'Resident surname', type: 'text', required: true, sensitive: true }],
      outputs: [{ semanticKey: 'resident', label: 'Resident', type: 'object', sensitive: true }, { semanticKey: 'tenancy', label: 'Tenancy', type: 'object', sensitive: true }],
    },
    {
      id: 'mri.property.read', label: 'Read property and asset context', description: 'Retrieve property, component and asset information exposed by the organisation’s MRI package.', direction: 'read', operation: 'property.read', domain: 'property_assets', domainLabel: 'Property and assets', primaryObject: 'Property', objectKeys: ['property', 'asset'], runtimeSupport: 'profile_required',
      inputs: [{ semanticKey: 'property.asset_id', label: 'Property asset ID', type: 'text', required: true }],
      outputs: [{ semanticKey: 'property', label: 'Property', type: 'object' }, { semanticKey: 'asset', label: 'Asset context', type: 'object' }],
    },
    {
      id: 'mri.rent.read_account', label: 'Read rent account', description: 'Retrieve the current rent account, balance and arrangement context where enabled by the MRI API package.', direction: 'read', operation: 'rent.read_account', domain: 'rent_accounts', domainLabel: 'Rent accounts', primaryObject: 'Rent account', objectKeys: ['rent_account'], runtimeSupport: 'profile_required',
      inputs: [{ semanticKey: 'rent.account_reference', label: 'Rent account reference', type: 'text', required: true, sensitive: true }],
      outputs: [{ semanticKey: 'rent.account', label: 'Rent account', type: 'object', sensitive: true }, { semanticKey: 'rent.balance', label: 'Current balance', type: 'number', sensitive: true }, { semanticKey: 'rent.arrangement', label: 'Payment arrangement', type: 'object', sensitive: true }],
    },
    {
      id: 'mri.rent.read_transactions', label: 'Read rent transactions', description: 'Retrieve transactions for a rent account over the period supplied by the procedure.', direction: 'read', operation: 'rent.read_transactions', domain: 'rent_accounts', domainLabel: 'Rent accounts', primaryObject: 'Rent transaction', objectKeys: ['rent_transaction'], runtimeSupport: 'profile_required',
      inputs: [{ semanticKey: 'rent.account_reference', label: 'Rent account reference', type: 'text', required: true, sensitive: true }, { semanticKey: 'rent.transaction_since', label: 'Transactions since', type: 'date' }],
      outputs: [{ semanticKey: 'rent.transactions', label: 'Rent transactions', type: 'list', sensitive: true }],
    },
    {
      id: 'mri.repairs.list_jobs_by_day', label: 'List repair jobs for a day', description: 'Retrieve the repair jobs logged on a given date. MRI filters server-side where the tenant’s API package supports it; otherwise the collection is filtered on logged date.', direction: 'read', operation: 'repairs.list_jobs_by_day', domain: 'repairs_jobs', domainLabel: 'Repairs and jobs', primaryObject: 'Repair job', objectKeys: ['repair'], runtimeSupport: 'live',
      inputs: [{ semanticKey: 'repair.day', label: 'Date (YYYY-MM-DD)', type: 'date', required: true }, { semanticKey: 'repair.limit', label: 'Maximum jobs', type: 'number' }],
      outputs: [{ semanticKey: 'repair.jobs', label: 'Repair jobs', type: 'list' }, { semanticKey: 'repair.job_count', label: 'Job count', type: 'number' }],
    },
    {

      id: 'mri.repairs.get_job', label: 'Load repair job', description: 'Retrieve the MRI job, status, priority, property and appointments.', direction: 'read', operation: 'repairs.get_job', domain: 'repairs_jobs', domainLabel: 'Repairs and jobs', primaryObject: 'Repair job', objectKeys: ['repair'], runtimeSupport: 'live',
      inputs: [{ semanticKey: 'repair.job_number', label: 'MRI job number', type: 'text', required: true }],
      outputs: [{ semanticKey: 'repair.job_number', label: 'Job number', type: 'text' }, { semanticKey: 'repair.status', label: 'Job status', type: 'text' }, { semanticKey: 'repair.contract', label: 'Contract', type: 'text' }, { semanticKey: 'repair.priority', label: 'Priority', type: 'text' }, { semanticKey: 'property.asset_id', label: 'Property asset ID', type: 'text' }, { semanticKey: 'repair.description', label: 'Description', type: 'text' }, { semanticKey: 'repair.logged_at', label: 'Date reported', type: 'datetime' }, { semanticKey: 'repair.appointments', label: 'Appointments', type: 'list' }],
    },
    {
      id: 'mri.repairs.get_notes', label: 'Load job notes', description: 'Retrieve notes recorded against an MRI repair job.', direction: 'read', operation: 'repairs.get_notes', domain: 'notes_evidence', domainLabel: 'Notes and evidence', primaryObject: 'Job note', objectKeys: ['repair_note'], runtimeSupport: 'live',
      inputs: [{ semanticKey: 'repair.job_number', label: 'MRI job number', type: 'text', required: true }],
      outputs: [{ semanticKey: 'repair.notes', label: 'Job notes', type: 'list', sensitive: true }],
    },
    {
      id: 'mri.repairs.get_evidence', label: 'Load appointment evidence', description: 'Retrieve photographs and documents for an MRI appointment.', direction: 'read', operation: 'repairs.get_evidence', domain: 'notes_evidence', domainLabel: 'Notes and evidence', primaryObject: 'Evidence', objectKeys: ['document'], runtimeSupport: 'live',
      inputs: [{ semanticKey: 'repair.job_number', label: 'MRI job number', type: 'text', required: true }, { semanticKey: 'repair.appointment_id', label: 'Appointment identifier', type: 'text', required: true }],
      outputs: [{ semanticKey: 'repair.documents', label: 'Appointment documents', type: 'list', sensitive: true }],
    },
    {
      id: 'mri.repairs.get_complete_context', label: 'Load complete repair context', description: 'Retrieve job details, notes, appointments and available appointment evidence in one governed step.', direction: 'read', operation: 'repairs.get_complete_context', domain: 'repairs_jobs', domainLabel: 'Repairs and jobs', primaryObject: 'Repair job', objectKeys: ['repair', 'repair_note', 'document'], runtimeSupport: 'live',
      inputs: [{ semanticKey: 'repair.job_number', label: 'MRI job number', type: 'text', required: true }],
      outputs: [{ semanticKey: 'repair', label: 'Complete repair context', type: 'object', sensitive: true }],
    },
    {
      id: 'mri.housing_cases.read', label: 'Read housing case context', description: 'Retrieve enabled housing-case, neighbourhood, void or estate-management context.', direction: 'read', operation: 'housing_cases.read', domain: 'housing_cases', domainLabel: 'Housing cases', primaryObject: 'Housing case', objectKeys: ['housing_case'], runtimeSupport: 'profile_required',
      inputs: [{ semanticKey: 'case.reference', label: 'Case reference', type: 'text', required: true }],
      outputs: [{ semanticKey: 'housing.case', label: 'Housing case', type: 'object', sensitive: true }],
    },
    {
      id: 'mri.repairs.build_reporting_corpus', label: 'Build repairs reporting corpus', description: 'Build a redacted, analysis-ready repairs corpus for management reporting. Loads jobs, applies the reporting period locally, and enriches selected jobs with appointments, notes, costs, evidence metadata and property context. Read-only and always redacted.', direction: 'read', operation: 'repairs.build_reporting_corpus', domain: 'repairs_jobs', domainLabel: 'Repairs and jobs', primaryObject: 'Repairs reporting corpus', objectKeys: ['repair', 'appointment', 'document', 'property'], runtimeSupport: 'live',
      inputs: [
        { semanticKey: 'reporting.from', label: 'Reporting period from', type: 'date' },
        { semanticKey: 'reporting.to', label: 'Reporting period to', type: 'date' },
        { semanticKey: 'reporting.allow_historical_fallback', label: 'Allow clearly labelled historic fallback', type: 'boolean' },
        { semanticKey: 'reporting.redact_for_analysis', label: 'Redact for analysis (always on)', type: 'boolean' },
        { semanticKey: 'reporting.include', label: 'Include (appointments, notes, costs, evidence, property_context)', type: 'list' },
        { semanticKey: 'repair.maximum_jobs', label: 'Maximum jobs (up to 200)', type: 'number' },
      ],
      outputs: [
        { semanticKey: 'corpus.jobs', label: 'Redacted repair jobs', type: 'list' },
        { semanticKey: 'corpus.appointments', label: 'Redacted appointments', type: 'list' },
        { semanticKey: 'corpus.cost_lines', label: 'Cost lines', type: 'list' },
        { semanticKey: 'corpus.evidence_manifest', label: 'Evidence manifest', type: 'list' },
        { semanticKey: 'summary', label: 'Deterministic summary', type: 'object' },
        { semanticKey: 'retrieval_quality', label: 'Retrieval quality', type: 'object' },
        { semanticKey: 'field_completeness', label: 'Field completeness', type: 'list' },
        { semanticKey: 'data_quality_warnings', label: 'Data-quality warnings', type: 'list' },
        { semanticKey: 'dataset_mode', label: 'Dataset mode', type: 'text' },
        { semanticKey: 'mandatory_warning', label: 'Mandatory analysis warning', type: 'text' },
      ],
    },

    {
      id: 'mri.repairs.create_job', label: 'Raise repair', description: 'Create a new repair job in MRI AccuServ.', direction: 'write', operation: 'repairs.create_job', domain: 'repairs_jobs', domainLabel: 'Repairs and jobs', primaryObject: 'Repair job', objectKeys: ['repair'], runtimeSupport: 'live', dryRunRequired: true,
      inputs: [{ semanticKey: 'property.asset_id', label: 'Property asset ID', type: 'text', required: true }, { semanticKey: 'case.reference', label: 'External case reference', type: 'text' }, { semanticKey: 'repair.contract', label: 'Contract', type: 'text', required: true }, { semanticKey: 'repair.priority', label: 'Priority', type: 'text', required: true }, { semanticKey: 'repair.principal_trade', label: 'Principal trade', type: 'text', required: true }, { semanticKey: 'repair.job_category', label: 'Job category', type: 'text', required: true }, { semanticKey: 'repair.target_datetime', label: 'Target date and time', type: 'datetime', required: true }, { semanticKey: 'repair.description', label: 'Repair description', type: 'text' }, { semanticKey: 'resident.full_name', label: 'Resident name', type: 'text', sensitive: true }, { semanticKey: 'resident.phone', label: 'Contact number', type: 'text', sensitive: true }],
      outputs: [{ semanticKey: 'repair.job_number', label: 'MRI job number', type: 'text' }, { semanticKey: 'repair.status', label: 'MRI status', type: 'text' }],
    },
    {
      id: 'mri.repairs.add_note', label: 'Add repair note', description: 'Add a governed note to an existing MRI job.', direction: 'write', operation: 'repairs.add_note', domain: 'notes_evidence', domainLabel: 'Notes and evidence', primaryObject: 'Job note', objectKeys: ['repair_note'], runtimeSupport: 'live', dryRunRequired: true,
      inputs: [{ semanticKey: 'repair.job_number', label: 'MRI job number', type: 'text', required: true }, { semanticKey: 'repair.note', label: 'Note content', type: 'text', required: true, sensitive: true }],
      outputs: [{ semanticKey: 'repair.note_added', label: 'Note added', type: 'boolean' }],
    },
    {
      id: 'mri.repairs.upload_evidence', label: 'Upload appointment evidence', description: 'Upload a photograph or document to an MRI appointment when the customer-specific document payload has been validated.', direction: 'write', operation: 'repairs.upload_evidence', domain: 'notes_evidence', domainLabel: 'Notes and evidence', primaryObject: 'Evidence', objectKeys: ['document'], runtimeSupport: 'profile_required', dryRunRequired: true,
      inputs: [{ semanticKey: 'repair.job_number', label: 'MRI job number', type: 'text', required: true }, { semanticKey: 'repair.appointment_id', label: 'Appointment identifier', type: 'text', required: true }, { semanticKey: 'evidence.file', label: 'Photograph or document', type: 'object', required: true, sensitive: true }],
      outputs: [{ semanticKey: 'evidence.document_id', label: 'MRI document identifier', type: 'text' }],
    },
  ],
  autonomy_cases: [
    { id: 'case.search', label: 'Find cases', description: 'Return cases for this service, filtered by case type, status, assignment and period.', direction: 'read', operation: 'SearchCases', domain: 'cases', domainLabel: 'Cases', primaryObject: 'Case', objectKeys: ['case'], runtimeSupport: 'live', inputs: [{ semanticKey: 'case.case_type_id', label: 'Case type', type: 'text' }, { semanticKey: 'case.status_keys', label: 'Statuses', type: 'list' }, { semanticKey: 'case.open_only', label: 'Open cases only', type: 'boolean' }, { semanticKey: 'case.since_days', label: 'Period in days', type: 'number' }, { semanticKey: 'case.assigned_user_id', label: 'Assigned to', type: 'text' }, { semanticKey: 'case.limit', label: 'Maximum results', type: 'number' }], outputs: [{ semanticKey: 'cases', label: 'Matching cases', type: 'list' }, { semanticKey: 'case_count', label: 'Number of matching cases', type: 'number' }] },
    { id: 'case.get_detail', label: 'Get case detail', description: 'Retrieve one case in full.', direction: 'read', operation: 'GetCase', domain: 'cases', domainLabel: 'Cases', primaryObject: 'Case', objectKeys: ['case'], runtimeSupport: 'live', inputs: [{ semanticKey: 'case.case_id', label: 'Case identifier', type: 'text', required: true }], outputs: [{ semanticKey: 'case.reference', label: 'Case reference', type: 'text' }, { semanticKey: 'case.properties', label: 'Typed case properties', type: 'object' }] },
    { id: 'case.read_activity', label: 'Read case activity', description: 'Retrieve notes, tasks, deadlines and recorded events.', direction: 'read', operation: 'ReadCaseActivity', domain: 'cases', domainLabel: 'Cases', primaryObject: 'Case activity', objectKeys: ['case_note', 'case_task', 'case_deadline'], runtimeSupport: 'live', inputs: [{ semanticKey: 'case.case_id', label: 'Case identifier', type: 'text', required: true }], outputs: [{ semanticKey: 'notes', label: 'Case notes', type: 'list', sensitive: true }, { semanticKey: 'tasks', label: 'Case tasks', type: 'list' }, { semanticKey: 'deadlines', label: 'Case deadlines', type: 'list' }] },
    { id: 'case.report_summary', label: 'Summarise cases for reporting', description: 'Aggregate case volumes and performance for a period.', direction: 'read', operation: 'SummariseCases', domain: 'cases', domainLabel: 'Cases', primaryObject: 'Case report', objectKeys: ['case'], runtimeSupport: 'live', inputs: [{ semanticKey: 'case.case_type_id', label: 'Case type', type: 'text' }, { semanticKey: 'case.since_days', label: 'Reporting period in days', type: 'number' }], outputs: [{ semanticKey: 'summary.total_cases', label: 'Total cases', type: 'number' }, { semanticKey: 'summary.by_status', label: 'Counts by status', type: 'object' }, { semanticKey: 'summary.overdue_deadlines', label: 'Overdue deadlines', type: 'number' }] },
  ],
};

function canonicalKey(objectName: string) {
  return objectName.replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[^a-zA-Z0-9]+/g, '_').toLowerCase();
}

export function connectorCapabilities(connectorId: string | undefined): ConnectorCapabilityContract[] {
  if (!connectorId) return [];
  const authored = CAPABILITIES[connectorId];
  if (authored?.length) return authored;
  const connector = publicServiceConnectorById(connectorId);
  if (!connector) return [];
  return connector.actions.map((action): ConnectorCapabilityContract => ({
    id: `${connector.id}.${action.name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()}`,
    label: action.name.replace(/([a-z0-9])([A-Z])/g, '$1 $2'),
    description: `${action.write ? 'Update' : 'Read'} ${connector.readObjects.join(', ') || connector.writeObjects.join(', ') || 'records'} through ${connector.name}.`,
    direction: action.write ? 'write' : 'read',
    operation: action.name,
    domain: 'general',
    domainLabel: 'General',
    primaryObject: (action.write ? connector.writeObjects[0] : connector.readObjects[0]) ?? 'Record',
    objectKeys: (action.write ? connector.writeObjects : connector.readObjects).map(canonicalKey),
    inputs: [],
    outputs: (action.write ? connector.writeObjects : connector.readObjects).map((objectName) => ({ semanticKey: canonicalKey(objectName), label: objectName, type: 'object' as const })),
    runtimeSupport: 'profile_required',
    dryRunRequired: action.dryRunRequired,
  }));
}

export function connectorCapability(connectorId: string | undefined, capabilityId: string | undefined) {
  return connectorCapabilities(connectorId).find((capability) => capability.id === capabilityId);
}
