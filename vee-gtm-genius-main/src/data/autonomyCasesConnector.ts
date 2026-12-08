export type FirstPartyConnectorAction = {
  name: string;
  write: boolean;
  dryRunRequired: boolean;
  description: string;
};

/**
 * Autonomy is a first-party connector rather than an external app.
 * It is enabled per organisation and executes with organisation, service-area
 * and delegated agent scope. The stable connector ID remains autonomy_cases;
 * the user-facing label is simply Autonomy because the connector covers the
 * platform's generic case capability across every public service.
 */
export const AUTONOMY_CASES_CONNECTOR = {
  id: 'autonomy_cases',
  name: 'Autonomy',
  vendor: 'Made Tech',
  domain: 'civic',
  categories: ['customer_services'] as const,
  essential: true,
  firstParty: true,
  iconKey: 'Made Tech',
  auth: 'first_party' as const,
  status: 'connected' as const,
  runtimeHandler: 'autonomy-cases',
  readObjects: [
    'Case', 'CaseType', 'CaseEvent', 'CaseNote', 'CaseTask', 'CaseDeadline',
    'Party', 'Location', 'Evidence', 'RelatedCase', 'ExecutionLink',
  ],
  writeObjects: [
    'Case', 'CaseProperties', 'CaseStatus', 'CaseAssignment', 'CaseNote',
    'CaseTask', 'CaseDeadline', 'EvidenceLink', 'CaseRelationship', 'ExecutionLink',
  ],
  mappings: [
    { system: 'Autonomy Case', canonical: 'Case' },
    { system: 'Autonomy Party', canonical: 'Person' },
    { system: 'Autonomy Location', canonical: 'Location' },
    { system: 'Autonomy Evidence', canonical: 'Evidence' },
  ],
  actions: [
    { name: 'GetCase', write: false, dryRunRequired: false, description: 'Retrieve a case and its current configuration.' },
    { name: 'SearchCases', write: false, dryRunRequired: false, description: 'Search cases using service, type, status, party, location, period or reference.' },
    { name: 'ReadCaseActivity', write: false, dryRunRequired: false, description: 'Read the notes, tasks, deadlines and events recorded against a case.' },
    { name: 'SummariseCases', write: false, dryRunRequired: false, description: 'Aggregate case volumes, statuses, priorities and closure times for reporting.' },
    { name: 'CreateCase', write: true, dryRunRequired: true, description: 'Create an idempotent case using the active published case type.' },
    { name: 'UpdateCaseProperties', write: true, dryRunRequired: true, description: 'Update typed properties with optimistic concurrency.' },
    { name: 'TransitionCase', write: true, dryRunRequired: true, description: 'Apply a permitted case-type transition.' },
    { name: 'AssignCase', write: true, dryRunRequired: true, description: 'Assign a case to a user or team.' },
    { name: 'AddCaseNote', write: true, dryRunRequired: true, description: 'Append an immutable case note.' },
    { name: 'AttachEvidence', write: true, dryRunRequired: true, description: 'Link governed evidence to a case.' },
    { name: 'LinkExecution', write: true, dryRunRequired: false, description: 'Link a procedure execution to a durable case.' },
    { name: 'CreateHumanTask', write: true, dryRunRequired: false, description: 'Create a visible, assignable review task for a Gatekeeper.' },
  ] satisfies FirstPartyConnectorAction[],
  rateLimit: 'Platform managed',
  errorHandling: 'Idempotent retry; version conflicts return a governed exception',
  dryRunSupported: true,
  auditBehaviour: 'Every mutation creates a case event and execution/node provenance',
  dataSensitivity: 'special_category' as const,
};
