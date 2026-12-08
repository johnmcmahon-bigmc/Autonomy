export type CapabilityDirection = 'read' | 'write' | 'notify' | 'pay' | 'validate';
export type CapabilityContext = 'interactive' | 'workflow' | 'staff' | 'background';
export type CapabilitySideEffect = 'none' | 'immediate_write' | 'provisional_write' | 'final_commit';
export type CapabilityFailureMode = 'required' | 'optional' | 'partial_success' | 'human_resolution';

export interface ServiceCapabilityContract {
  key: string;
  connectorId: string;
  label: string;
  description: string;
  direction: CapabilityDirection;
  contexts: CapabilityContext[];
  requiredInputs: string[];
  outputs: string[];
  residentSafeOutputs: string[];
  sideEffect: CapabilitySideEffect;
  dependencies?: string[];
  assurance?: string[];
  idempotent: boolean;
  reversible: boolean;
  abandonment?: string;
  expiry?: string;
  validation: 'none' | 'schema' | 'remote_read_only';
  failureMode: CapabilityFailureMode;
}

const autonomy: ServiceCapabilityContract[] = [
  {
    key: 'autonomy.case.create', connectorId: 'autonomy_cases', label: 'Create an Autonomy case',
    description: 'Create the governed case that holds facts, evidence, decisions and operational state.',
    direction: 'write', contexts: ['interactive', 'workflow', 'staff', 'background'],
    requiredInputs: ['service', 'case.type'], outputs: ['case.id', 'case.reference', 'case.status'],
    residentSafeOutputs: ['case.reference', 'case.status'], sideEffect: 'final_commit',
    idempotent: true, reversible: false, validation: 'schema', failureMode: 'required',
  },
  {
    key: 'autonomy.case.note.add', connectorId: 'autonomy_cases', label: 'Add a case note',
    description: 'Record a structured note against an existing Autonomy case.',
    direction: 'write', contexts: ['interactive', 'workflow', 'staff', 'background'],
    requiredInputs: ['case.id', 'note.text'], outputs: ['note.id', 'note.created_at'],
    residentSafeOutputs: [], sideEffect: 'immediate_write', dependencies: ['autonomy.case.create'],
    idempotent: true, reversible: false, validation: 'schema', failureMode: 'optional',
  },
];

const notify: ServiceCapabilityContract[] = [
  {
    key: 'govuk_notify.email.send', connectorId: 'govuk_notify', label: 'Send an email',
    description: 'Send a GOV.UK Notify email using an approved template and personalisation values.',
    direction: 'notify', contexts: ['interactive', 'workflow', 'staff', 'background'],
    requiredInputs: ['recipient.email', 'template.id'], outputs: ['notification.id', 'notification.status'],
    residentSafeOutputs: ['notification.status'], sideEffect: 'immediate_write', assurance: ['verified_contact'],
    idempotent: true, reversible: false, validation: 'schema', failureMode: 'optional',
  },
  {
    key: 'govuk_notify.sms.send', connectorId: 'govuk_notify', label: 'Send an SMS',
    description: 'Send a GOV.UK Notify SMS using an approved template and personalisation values.',
    direction: 'notify', contexts: ['interactive', 'workflow', 'staff', 'background'],
    requiredInputs: ['recipient.mobile', 'template.id'], outputs: ['notification.id', 'notification.status'],
    residentSafeOutputs: ['notification.status'], sideEffect: 'immediate_write', assurance: ['verified_contact'],
    idempotent: true, reversible: false, validation: 'schema', failureMode: 'optional',
  },
  {
    key: 'govuk_notify.status.read', connectorId: 'govuk_notify', label: 'Check notification status',
    description: 'Retrieve the current delivery state for a previously sent notification.',
    direction: 'read', contexts: ['interactive', 'workflow', 'staff', 'background'],
    requiredInputs: ['notification.id'], outputs: ['notification.status', 'notification.failure_reason'],
    residentSafeOutputs: ['notification.status'], sideEffect: 'none', idempotent: true,
    reversible: true, validation: 'remote_read_only', failureMode: 'optional',
  },
];

const pay: ServiceCapabilityContract[] = [
  {
    key: 'govuk_pay.payment.create', connectorId: 'govuk_pay', label: 'Create a payment',
    description: 'Create a hosted GOV.UK Pay session and return the secure payment URL.',
    direction: 'pay', contexts: ['interactive', 'workflow'], requiredInputs: ['payment.amount', 'payment.reference', 'payment.description'],
    outputs: ['payment.id', 'payment.url', 'payment.status', 'payment.expires_at'],
    residentSafeOutputs: ['payment.url', 'payment.status', 'payment.expires_at'], sideEffect: 'provisional_write',
    idempotent: true, reversible: false, abandonment: 'Allow the hosted session to expire; reuse the payment ID when the journey resumes.',
    expiry: 'Connector profile', validation: 'schema', failureMode: 'required',
  },
  {
    key: 'govuk_pay.payment.status.read', connectorId: 'govuk_pay', label: 'Check payment status',
    description: 'Retrieve the current state of a GOV.UK Pay payment.', direction: 'read',
    contexts: ['interactive', 'workflow', 'staff', 'background'], requiredInputs: ['payment.id'],
    outputs: ['payment.status', 'payment.amount', 'payment.reference'], residentSafeOutputs: ['payment.status'],
    sideEffect: 'none', idempotent: true, reversible: true, validation: 'remote_read_only', failureMode: 'required',
  },
];

const mri: ServiceCapabilityContract[] = [
  {
    key: 'mri.repairs.search', connectorId: 'mri_housing', label: 'Find repairs',
    description: 'Retrieve matching repair jobs and their canonical status, dates and appointment information.',
    direction: 'read', contexts: ['interactive', 'workflow', 'staff'], requiredInputs: ['property.reference'],
    outputs: ['repair.jobs', 'repair.job_count'], residentSafeOutputs: ['repair.jobs'], sideEffect: 'none',
    idempotent: true, reversible: true, validation: 'remote_read_only', failureMode: 'required',
  },
  {
    key: 'mri.repair.create', connectorId: 'mri_housing', label: 'Create a repair',
    description: 'Create an MRI repair job using canonical property, priority, trade, category and target-date values.',
    direction: 'write', contexts: ['interactive', 'workflow', 'staff'], requiredInputs: ['property.reference', 'repair.description', 'repair.priority'],
    outputs: ['repair.job_number', 'repair.status', 'repair.target_date'], residentSafeOutputs: ['repair.job_number', 'repair.status', 'repair.target_date'],
    sideEffect: 'final_commit', assurance: ['resource_binding'], idempotent: true, reversible: false,
    abandonment: 'When used interactively as an appointment prerequisite, the connector profile must define provisional-record reconciliation.',
    validation: 'schema', failureMode: 'required',
  },
  {
    key: 'mri.appointments.search', connectorId: 'mri_housing', label: 'Find available appointments',
    description: 'Retrieve appointment slots for a repair. MRI profiles may require a repair to exist first.',
    direction: 'read', contexts: ['interactive', 'staff'], requiredInputs: ['repair.job_number'],
    outputs: ['appointment.slots', 'appointment.constraints'], residentSafeOutputs: ['appointment.slots', 'appointment.constraints'],
    sideEffect: 'none', dependencies: ['mri.repair.create'], idempotent: true, reversible: true,
    validation: 'remote_read_only', failureMode: 'required',
  },
  {
    key: 'mri.appointment.book', connectorId: 'mri_housing', label: 'Book an appointment',
    description: 'Book the selected canonical appointment slot against an MRI repair.',
    direction: 'write', contexts: ['interactive', 'workflow', 'staff'], requiredInputs: ['repair.job_number', 'appointment.slot_id'],
    outputs: ['appointment.id', 'appointment.start', 'appointment.status'], residentSafeOutputs: ['appointment.start', 'appointment.status'],
    sideEffect: 'final_commit', dependencies: ['mri.appointments.search'], assurance: ['action_confirmation'],
    idempotent: true, reversible: true, validation: 'schema', failureMode: 'required',
  },
  {
    key: 'mri.repair.note.add', connectorId: 'mri_housing', label: 'Add a repair note',
    description: 'Append a note to an existing MRI repair job.', direction: 'write', contexts: ['interactive', 'workflow', 'staff'],
    requiredInputs: ['repair.job_number', 'note.text'], outputs: ['note.reference', 'note.created_at'], residentSafeOutputs: [],
    sideEffect: 'immediate_write', dependencies: ['mri.repair.create'], idempotent: true, reversible: false,
    validation: 'schema', failureMode: 'optional',
  },
  {
    key: 'mri.repair.evidence.attach', connectorId: 'mri_housing', label: 'Attach repair evidence',
    description: 'Attach documents or photographs to an MRI repair or appointment context.', direction: 'write',
    contexts: ['interactive', 'workflow', 'staff'], requiredInputs: ['repair.job_number', 'evidence.files'],
    outputs: ['evidence.references', 'evidence.count'], residentSafeOutputs: ['evidence.count'], sideEffect: 'immediate_write',
    dependencies: ['mri.repair.create'], idempotent: true, reversible: false, validation: 'schema', failureMode: 'partial_success',
  },
];

const nec: ServiceCapabilityContract[] = [
  {
    key: 'nec.tenancy.read', connectorId: 'nec_housing', label: 'Find tenancy and household',
    description: 'Retrieve canonical tenancy, property, household and vulnerability context.', direction: 'read',
    contexts: ['interactive', 'workflow', 'staff'], requiredInputs: ['property.reference'],
    outputs: ['tenancy', 'property', 'household', 'vulnerability.flags'], residentSafeOutputs: ['tenancy.summary', 'property.address'],
    sideEffect: 'none', assurance: ['service_relationship'], idempotent: true, reversible: true,
    validation: 'remote_read_only', failureMode: 'required',
  },
  {
    key: 'nec.work_order.create', connectorId: 'nec_housing', label: 'Create a work order',
    description: 'Create a governed NEC Housing work order from canonical repair details.', direction: 'write',
    contexts: ['interactive', 'workflow', 'staff'], requiredInputs: ['property.reference', 'repair.description', 'repair.priority'],
    outputs: ['work_order.id', 'work_order.status', 'work_order.target_date'], residentSafeOutputs: ['work_order.id', 'work_order.status', 'work_order.target_date'],
    sideEffect: 'final_commit', assurance: ['resource_binding'], idempotent: true, reversible: false,
    validation: 'schema', failureMode: 'required',
  },
  {
    key: 'nec.case.note.add', connectorId: 'nec_housing', label: 'Add a housing case note',
    description: 'Append a structured note to an NEC Housing case or work order.', direction: 'write',
    contexts: ['interactive', 'workflow', 'staff'], requiredInputs: ['record.id', 'note.text'],
    outputs: ['note.id', 'note.created_at'], residentSafeOutputs: [], sideEffect: 'immediate_write',
    idempotent: true, reversible: false, validation: 'schema', failureMode: 'optional',
  },
];

export const SERVICE_CAPABILITY_CATALOGUE: ServiceCapabilityContract[] = [
  ...autonomy, ...notify, ...pay, ...mri, ...nec,
];

export function serviceCapabilitiesForConnector(connectorId: string) {
  return SERVICE_CAPABILITY_CATALOGUE.filter((capability) => capability.connectorId === connectorId);
}

export function interactiveCapabilitiesForConnector(connectorId: string) {
  return serviceCapabilitiesForConnector(connectorId).filter((capability) => capability.contexts.includes('interactive'));
}
