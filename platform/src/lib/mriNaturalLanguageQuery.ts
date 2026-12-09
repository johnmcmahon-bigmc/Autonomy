export type MriQueryContext = 'rent_tenancy' | 'repairs_jobs' | 'appointments_scheduling' | 'properties_notes_evidence';

export type MriQueryOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'contains_any'
  | 'in'
  | 'not_in'
  | 'before'
  | 'after'
  | 'between'
  | 'within_previous'
  | 'is_known'
  | 'is_unknown'
  | 'greater_than'
  | 'less_than';

export interface MriQueryFilter {
  id: string;
  field: string;
  fieldLabel: string;
  operator: MriQueryOperator;
  value: unknown;
  valueLabel?: string;
  source?: 'request' | 'default' | 'designer';
}

export interface MriQuerySort {
  field: string;
  fieldLabel: string;
  direction: 'ascending' | 'descending';
}

export interface MriQueryOutput {
  key: string;
  label: string;
  type: 'text' | 'number' | 'boolean' | 'date' | 'datetime' | 'object' | 'list';
  sensitive?: boolean;
}

export interface MriExecutionStep {
  capabilityId: string;
  operation: string;
  label: string;
  inputMappings: Record<string, { mode: 'variable' | 'literal' | 'query'; value: unknown }>;
  outputKeys: string[];
  profileStatus: 'live' | 'profile_required';
}

export interface MriLogicalQuery {
  schemaVersion: 1;
  context: MriQueryContext;
  primaryObject: string;
  primaryObjectLabel: string;
  intent: 'find' | 'get' | 'count' | 'latest';
  filters: MriQueryFilter[];
  include: MriQueryOutput[];
  sort: MriQuerySort[];
  limit: number;
  explanation: string;
  executionPlan: MriExecutionStep[];
  warnings: string[];
  confidence: number;
}

export interface MriNaturalLanguageQueryConfig {
  schemaVersion: 1;
  connectorId: 'mri_housing';
  context: MriQueryContext;
  request: string;
  logicalQuery: MriLogicalQuery;
  compilerVersion: string;
  compiledAt: string;
  preview?: {
    status: 'not_run' | 'passed' | 'partial' | 'failed';
    runAt?: string;
    resultCount?: number;
    message?: string;
  };
}

export interface MriPreviewResult {
  status: 'passed' | 'partial' | 'failed';
  columns: Array<{ key: string; label: string }>;
  rows: Array<Record<string, unknown>>;
  resultCount: number;
  totalCount?: number;
  message?: string;
  warnings?: string[];
  executedAt?: string;
}

export const MRI_QUERY_CONTEXTS: Array<{
  id: MriQueryContext;
  label: string;
  description: string;
  examples: string[];
}> = [
  {
    id: 'rent_tenancy',
    label: 'Rent and Tenancy',
    description: 'Residents, households, tenancies, rent accounts, balances and transactions.',
    examples: [
      'Find the current tenancy for this address',
      'Show the current rent balance and the last six months of transactions',
      'Confirm whether this resident is a current tenant at this property',
    ],
  },
  {
    id: 'repairs_jobs',
    label: 'Repairs and jobs',
    description: 'Repairs, work orders, job status, appointments, contractors and repair history.',
    examples: [
      'Find all open repairs for this property',
      'Show repairs raised in the last 12 months involving damp, mould or ventilation',
      'Retrieve the current job status and future appointments',
    ],
  },
  {
    id: 'appointments_scheduling',
    label: 'Appointments and scheduling',
    description: 'Appointment slots, visits, operatives, trades and follow-on works scheduling.',
    examples: [
      'Show the appointments booked for this repair',
      'Find investigation visits scheduled in the next 14 days',
      'List follow-on works appointments that are not yet completed',
    ],
  },
  {
    id: 'properties_notes_evidence',
    label: 'Properties, Notes and Evidence',
    description: 'Properties, assets, components, hazards, notes, documents, photographs and evidence.',
    examples: [
      'Retrieve photographs and notes from the most recent damp and mould inspection',
      'Find property components associated with ventilation and heating',
      'Show documents attached to this repair',
    ],
  },
];

export const MRI_OPERATOR_LABELS: Record<MriQueryOperator, string> = {
  equals: 'is',
  not_equals: 'is not',
  contains: 'contains',
  contains_any: 'contains any of',
  in: 'is one of',
  not_in: 'is not one of',
  before: 'is before',
  after: 'is after',
  between: 'is between',
  within_previous: 'is within',
  is_known: 'has a value',
  is_unknown: 'does not have a value',
  greater_than: 'is greater than',
  less_than: 'is less than',
};

export function displayQueryValue(filter: MriQueryFilter): string {
  if (filter.valueLabel) return filter.valueLabel;
  if (Array.isArray(filter.value)) return filter.value.join(', ');
  if (filter.value && typeof filter.value === 'object') {
    const value = filter.value as Record<string, unknown>;
    if (value.amount && value.unit) return `Last ${value.amount} ${value.unit}`;
    if (value.token) return String(value.token);
    return JSON.stringify(value);
  }
  return String(filter.value ?? '');
}

export function unresolvedQueryTokens(query: MriLogicalQuery): string[] {
  const matches = JSON.stringify(query).match(/\{\{[^}]+\}\}/g) ?? [];
  return Array.from(new Set(matches));
}
