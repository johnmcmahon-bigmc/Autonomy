export type CaseMappingMode = 'variable' | 'literal';

export interface CaseValueMapping {
  mode: CaseMappingMode;
  value: unknown;
}

export interface AutonomyCreateCaseConfig {
  serviceAreaId?: string;
  caseTypeId?: string;
  caseTypeVersionId?: string;
  caseTypeName?: string;
  caseTypeVersion?: number;
  caseTypeSchemaHash?: string | null;
  title?: CaseValueMapping;
  summary?: CaseValueMapping;
  priority?: CaseValueMapping;
  initialStatus?: string;
  primaryPartyId?: CaseValueMapping;
  primaryLocationId?: CaseValueMapping;
  reference?: CaseValueMapping;
  sourceChannel?: string;
  propertyMappings?: Record<string, CaseValueMapping>;
}

export interface PublishedCaseProperty {
  key: string;
  label: string;
  description?: string;
  dataType: string;
  required?: boolean;
  allowedValues?: string[];
  classification?: string;
  sensitive?: boolean;
  pattern?: string;
  validationMessage?: string;
  defaultRegion?: string;
}

export function mappingHasValue(mapping: CaseValueMapping | undefined): boolean {
  if (!mapping) return false;
  if (mapping.value === null || mapping.value === undefined) return false;
  if (typeof mapping.value === 'string') return mapping.value.trim().length > 0;
  return true;
}

export function requiredMappingErrors(
  config: AutonomyCreateCaseConfig,
  properties: PublishedCaseProperty[],
): string[] {
  const errors: string[] = [];
  if (!config.serviceAreaId) errors.push('The procedure service area is missing.');
  if (!config.caseTypeId || !config.caseTypeVersionId) errors.push('Select a published case type.');
  if (!mappingHasValue(config.title)) errors.push('Map the case title.');

  const mappings = config.propertyMappings ?? {};
  for (const property of properties) {
    if (property.required && !mappingHasValue(mappings[property.key])) {
      errors.push(`Map required property: ${property.label}.`);
    }
  }
  return errors;
}

export function prunePropertyMappings(
  current: Record<string, CaseValueMapping> | undefined,
  properties: PublishedCaseProperty[],
): Record<string, CaseValueMapping> {
  const validKeys = new Set(properties.map((property) => property.key));
  return Object.fromEntries(
    Object.entries(current ?? {}).filter(([key]) => validKeys.has(key)),
  );
}
