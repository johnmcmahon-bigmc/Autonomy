import type { CasePropertyType } from '@/hooks/useCaseTypes';

export interface CaseFormProperty {
  key: string;
  label: string;
  description?: string;
  dataType: CasePropertyType;
  required?: boolean;
  allowedValues?: string[];
  helpText?: string;
  section?: string;
  displayOrder?: number;
  pattern?: string;
  validationMessage?: string;
  defaultRegion?: string;
}

export type CaseFormControl =
  | 'text'
  | 'email'
  | 'phone'
  | 'long_text'
  | 'number'
  | 'boolean'
  | 'date'
  | 'datetime'
  | 'select'
  | 'multi_select';

const CONTROL_BY_TYPE: Partial<Record<CasePropertyType, CaseFormControl>> = {
  short_text: 'text',
  long_text: 'long_text',
  email: 'email',
  phone: 'phone',
  integer: 'number',
  decimal: 'number',
  currency: 'number',
  boolean: 'boolean',
  date: 'date',
  datetime: 'datetime',
  duration: 'text',
  single_select: 'select',
  multi_select: 'multi_select',
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Maps a case-type property definition onto the input control used to capture it. */
export function controlForProperty(property: CaseFormProperty): CaseFormControl {
  const control = CONTROL_BY_TYPE[property.dataType];
  if (control) return control;
  if (property.allowedValues?.length) return 'select';
  return 'text';
}

/** Computed values are derived by the runtime, so they are never asked of a user. */
export function isCapturableProperty(property: CaseFormProperty): boolean {
  return property.dataType !== 'computed';
}

export function sortFormProperties(properties: CaseFormProperty[]): CaseFormProperty[] {
  return [...properties].sort((left, right) => {
    if (Boolean(left.required) !== Boolean(right.required)) return left.required ? -1 : 1;
    const leftOrder = left.displayOrder ?? Number.MAX_SAFE_INTEGER;
    const rightOrder = right.displayOrder ?? Number.MAX_SAFE_INTEGER;
    if (leftOrder !== rightOrder) return leftOrder - rightOrder;
    return left.label.localeCompare(right.label);
  });
}

export function groupFormProperties(properties: CaseFormProperty[]): Array<{ section: string; properties: CaseFormProperty[] }> {
  const groups = new Map<string, CaseFormProperty[]>();
  for (const property of sortFormProperties(properties.filter(isCapturableProperty))) {
    const section = property.section?.trim() || 'Case details';
    const bucket = groups.get(section) ?? [];
    bucket.push(property);
    groups.set(section, bucket);
  }
  return [...groups.entries()].map(([section, items]) => ({ section, properties: items }));
}

export function isValueProvided(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

/** Returns the labels of required properties that have not been completed. */
export function missingRequiredLabels(properties: CaseFormProperty[], values: Record<string, unknown>): string[] {
  return properties
    .filter(isCapturableProperty)
    .filter((property) => property.required && !isValueProvided(values[property.key]))
    .map((property) => property.label || property.key);
}

/** A deliberately non-country-specific plausibility check. It never invents a country code. */
export function isPlausiblePhone(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || !/^[+0-9() .-]+$/.test(trimmed)) return false;
  if ((trimmed.match(/\+/g) ?? []).length > 1 || (trimmed.includes('+') && !trimmed.startsWith('+'))) return false;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function validationMessageForProperty(property: CaseFormProperty, value: unknown): string | null {
  if (!isValueProvided(value)) return null;
  const text = typeof value === 'string' ? value.trim() : String(value);
  const custom = property.validationMessage?.trim();

  if (property.dataType === 'email' && !EMAIL_PATTERN.test(text)) {
    return custom || 'Enter a valid email address.';
  }
  if (property.dataType === 'phone' && !isPlausiblePhone(text)) {
    return custom || 'Enter a valid phone number.';
  }
  if (property.pattern?.trim()) {
    try {
      if (!new RegExp(property.pattern).test(text)) return custom || 'Enter a value in the required format.';
    } catch {
      return 'This field has an invalid validation pattern. Ask an administrator to correct the case type.';
    }
  }
  return null;
}

export function validationErrorsForCaseProperties(
  properties: CaseFormProperty[],
  values: Record<string, unknown>,
): Record<string, string> {
  return Object.fromEntries(
    properties
      .filter(isCapturableProperty)
      .map((property) => [property.key, validationMessageForProperty(property, values[property.key])] as const)
      .filter((entry): entry is readonly [string, string] => Boolean(entry[1])),
  );
}

/**
 * Projects one case property into the JSON Schema shape used by agents and
 * connector contracts. Email carries the standard JSON Schema `email` format;
 * phone remains a string plus the product's explicit plausibility/pattern rule.
 */
export function casePropertyJsonSchema(property: CaseFormProperty): Record<string, unknown> {
  const schema: Record<string, unknown> = {};
  switch (property.dataType) {
    case 'integer': schema.type = 'integer'; break;
    case 'decimal':
    case 'currency': schema.type = 'number'; break;
    case 'boolean': schema.type = 'boolean'; break;
    case 'multi_select': schema.type = 'array'; schema.items = { type: 'string' }; break;
    default: schema.type = 'string';
  }
  if (property.dataType === 'email') schema.format = 'email';
  if (property.dataType === 'date') schema.format = 'date';
  if (property.dataType === 'datetime') schema.format = 'date-time';
  if (property.allowedValues?.length) schema.enum = property.allowedValues;
  if (property.pattern?.trim()) schema.pattern = property.pattern.trim();
  if (property.description || property.helpText) schema.description = property.description || property.helpText;
  return schema;
}

export function casePropertiesJsonSchema(properties: CaseFormProperty[]): Record<string, unknown> {
  return {
    type: 'object',
    properties: Object.fromEntries(properties.map((property) => [property.key, casePropertyJsonSchema(property)])),
    required: properties.filter((property) => property.required).map((property) => property.key),
    additionalProperties: true,
  };
}

/** Coerces captured form values into the JSON shape the case runtime expects. */
export function serialiseCaseProperties(properties: CaseFormProperty[], values: Record<string, unknown>): Record<string, unknown> {
  const output: Record<string, unknown> = {};
  for (const property of properties.filter(isCapturableProperty)) {
    const raw = values[property.key];
    if (!isValueProvided(raw)) continue;
    const validation = validationMessageForProperty(property, raw);
    if (validation) throw new Error(`${property.label || property.key}: ${validation}`);
    switch (controlForProperty(property)) {
      case 'number': {
        const parsed = Number(raw);
        if (Number.isFinite(parsed)) output[property.key] = parsed;
        break;
      }
      case 'boolean': output[property.key] = Boolean(raw); break;
      case 'multi_select': output[property.key] = Array.isArray(raw) ? raw : [raw]; break;
      default:
        // Email and phone preserve the user's display representation except for
        // surrounding whitespace. Phone normalisation never invents a region.
        output[property.key] = typeof raw === 'string' ? raw.trim() : raw;
    }
  }
  return output;
}
