export type ServicePlanSectionKind =
  | 'stages'
  | 'facts'
  | 'timers'
  | 'systemUses'
  | 'evidenceRequirements'
  | 'humanReviewConditions'
  | 'residentInteractions'
  | 'authenticationRecommendations';

export interface PresentedServicePlanItem {
  title: string;
  description?: string;
  details: string[];
  technical: unknown;
}

const CONNECTOR_NAMES: Record<string, string> = {
  autonomy_cases: 'Autonomy',
  autonomy: 'Autonomy',
  mri_housing: 'MRI Housing',
  mri: 'MRI Housing',
  govuk_notify: 'GOV.UK Notify',
  gov_uk_notify: 'GOV.UK Notify',
};

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function text(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

function humanise(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function unique(values: string[]): string[] {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)));
}

function operationDetails(value: unknown): string[] {
  const row = object(value);
  const operations = Array.isArray(row.operations) ? row.operations : [];
  return unique(operations.map((operation) => {
    if (typeof operation === 'string') return operation;
    const item = object(operation);
    return text(item.purpose, item.description, item.label, item.name, item.action);
  }));
}

export function friendlyConnectorName(value: unknown): string {
  const row = object(value);
  const candidate = text(
    row.systemName,
    row.system_name,
    row.connectorName,
    row.connector_name,
    row.name,
    row.label,
    row.connector,
    row.connector_id,
    row.systemId,
    row.system_id,
  );
  if (!candidate) return 'Service system';
  return CONNECTOR_NAMES[candidate.toLowerCase()] ?? humanise(candidate);
}

export function formatRecommendation(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  const row = object(value);
  const direct = text(
    row.summary,
    row.label,
    row.value,
    row.recommendation,
    row.description,
    row.answer,
  );
  if (direct) return direct;
  const parts = Object.entries(row)
    .filter(([, item]) => typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean')
    .map(([key, item]) => `${humanise(key)}: ${String(item)}`);
  return parts.join(' · ');
}

export function presentServicePlanItem(
  kind: ServicePlanSectionKind,
  value: unknown,
  index: number,
): PresentedServicePlanItem {
  if (typeof value === 'string') {
    return { title: value, details: [], technical: value };
  }

  const row = object(value);
  const commonTitle = text(row.label, row.name, row.title, row.summary, row.description);
  const commonDescription = text(row.description, row.purpose, row.rationale, row.why);

  if (kind === 'systemUses') {
    return {
      title: friendlyConnectorName(row),
      description: text(row.role, row.roleDescription, row.role_description, row.purpose),
      details: operationDetails(row),
      technical: value,
    };
  }

  if (kind === 'humanReviewConditions') {
    return {
      title: text(row.condition, row.when, row.trigger) || commonTitle || `Human review ${index + 1}`,
      description: text(row.reason, row.rationale, row.why, row.description),
      details: unique([
        text(row.ownerRole, row.owner_role) ? `Responsible role: ${text(row.ownerRole, row.owner_role)}` : '',
        text(row.outcome, row.action) ? `Required action: ${text(row.outcome, row.action)}` : '',
      ]),
      technical: value,
    };
  }

  if (kind === 'authenticationRecommendations') {
    return {
      title: text(row.context, row.moment, row.title, row.label) || `Access rule ${index + 1}`,
      description: text(row.recommendation, row.description, row.rationale, row.why),
      details: unique([
        text(row.authenticationLevel, row.authentication_level) ? `Authentication: ${text(row.authenticationLevel, row.authentication_level)}` : '',
        text(row.recordBinding, row.record_binding) ? `Record access: ${text(row.recordBinding, row.record_binding)}` : '',
      ]),
      technical: value,
    };
  }

  if (kind === 'facts') {
    const acquisition = text(row.acquisitionMethod, row.acquisition_method, row.sourceMethod, row.source_method, row.howObtained, row.how_obtained);
    const source = text(row.source, row.system, row.systemName, row.system_name);
    return {
      title: commonTitle || `Required information ${index + 1}`,
      description: commonDescription && commonDescription !== commonTitle ? commonDescription : undefined,
      details: unique([
        acquisition ? `How it is obtained: ${humanise(acquisition)}` : '',
        source ? `Source: ${friendlyConnectorName({ name: source })}` : '',
      ]),
      technical: value,
    };
  }

  if (kind === 'residentInteractions') {
    return {
      title: commonTitle || humanise(text(row.type, row.componentType, row.component_type) || `Interaction ${index + 1}`),
      description: commonDescription,
      details: unique([
        text(row.when, row.trigger) ? `When: ${text(row.when, row.trigger)}` : '',
        text(row.authentication, row.authenticationLevel, row.authentication_level) ? `Access: ${text(row.authentication, row.authenticationLevel, row.authentication_level)}` : '',
        text(row.fallback, row.accessibleFallback, row.accessible_fallback) ? `Alternative: ${text(row.fallback, row.accessibleFallback, row.accessible_fallback)}` : '',
      ]),
      technical: value,
    };
  }

  if (kind === 'timers') {
    return {
      title: commonTitle || text(row.requirement, row.rule) || `Deadline ${index + 1}`,
      description: commonDescription && commonDescription !== commonTitle ? commonDescription : undefined,
      details: unique([
        text(row.duration, row.deadline, row.timescale) ? `Timescale: ${text(row.duration, row.deadline, row.timescale)}` : '',
        text(row.startEvent, row.start_event) ? `Starts when: ${text(row.startEvent, row.start_event)}` : '',
      ]),
      technical: value,
    };
  }

  if (kind === 'evidenceRequirements') {
    return {
      title: commonTitle || text(row.evidence, row.requirement) || `Evidence ${index + 1}`,
      description: commonDescription && commonDescription !== commonTitle ? commonDescription : undefined,
      details: unique([
        text(row.format, row.type) ? `Format: ${humanise(text(row.format, row.type))}` : '',
        text(row.fallback, row.alternative) ? `Alternative: ${text(row.fallback, row.alternative)}` : '',
      ]),
      technical: value,
    };
  }

  return {
    title: commonTitle || `${kind === 'stages' ? 'Service stage' : 'Item'} ${index + 1}`,
    description: commonDescription && commonDescription !== commonTitle ? commonDescription : undefined,
    details: [],
    technical: value,
  };
}
