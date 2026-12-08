// Observation handling for the Outcome Agent runtime.
//
// One rule shapes this whole module: what the model is allowed to read and what
// the audit ledger is allowed to keep are two different questions.
//
//   • The model receives a schema-projected, size-bounded view with credentials
//     stripped. Resident data reaches it deliberately — that is what the
//     capability grant is for, and a Stage 1 complaint response cannot be
//     written without the resident's own case detail.
//   • The ledger keeps a summary, metrics, and a personal-data-redacted
//     projection. `agent_actions` is readable by every workspace member, so raw
//     personal data must never land there.
//
// Everything below exists to keep those two paths from being confused.

export type Json = Record<string, unknown>;

export function isObject(value: unknown): value is Json {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/** Keys whose values must never reach a model or a log line. */
const SECRET_KEY = /token|secret|password|passwd|api[_-]?key|authorization|bearer|credential|private[_-]?key/i;

/** Keys that additionally must never be persisted to the shared audit ledger. */
const PERSONAL_KEY = /email|phone|mobile|telephone|dob|date_of_birth|national|nino|ni_number|address|postcode|full_name|surname|forename|first_name|last_name/i;

function walk(value: unknown, shouldMask: (key: string) => boolean, depth = 0): unknown {
  if (depth > 12) return '[truncated: depth]';
  if (Array.isArray(value)) return value.map((item) => walk(item, shouldMask, depth + 1));
  if (!isObject(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) =>
      shouldMask(key) ? [key, '[redacted]'] : [key, walk(item, shouldMask, depth + 1)],
    ),
  );
}

/** Strip credentials only. Used for the view handed to the model. */
export function redactSecrets(value: unknown): unknown {
  return walk(value, (key) => SECRET_KEY.test(key));
}

/** Strip credentials and personal data. Used for anything persisted to audit. */
export function redactForAudit(value: unknown): unknown {
  return walk(value, (key) => SECRET_KEY.test(key) || PERSONAL_KEY.test(key));
}

// ── Argument-honouring projection ────────────────────────────────────────────

export interface CapabilityArguments {
  /** Dot path into the source output, e.g. "records" or "data.tenancy". */
  path?: string;
  /** Field allow-list applied to the object, or to each element of an array. */
  fields?: string[];
  /** Maximum array elements returned. */
  limit?: number;
}

export function parseArguments(raw: unknown): CapabilityArguments {
  if (!isObject(raw)) return {};
  const args: CapabilityArguments = {};
  if (typeof raw.path === 'string' && raw.path.trim()) args.path = raw.path.trim();
  if (Array.isArray(raw.fields)) {
    const fields = raw.fields.filter((item): item is string => typeof item === 'string' && item.length > 0);
    if (fields.length) args.fields = fields.slice(0, 40);
  }
  const limit = Number(raw.limit);
  if (Number.isFinite(limit) && limit > 0) args.limit = Math.min(200, Math.floor(limit));
  return args;
}

function traverse(value: unknown, path: string): unknown {
  let current = value;
  for (const key of path.split('.')) {
    if (!isObject(current) && !Array.isArray(current)) return undefined;
    current = (current as Json)[key];
  }
  return current;
}

function pickFields(value: unknown, fields: string[]): unknown {
  if (Array.isArray(value)) return value.map((item) => pickFields(item, fields));
  if (!isObject(value)) return value;
  const picked: Json = {};
  for (const field of fields) {
    if (field in value) picked[field] = value[field];
  }
  // A field list that matches nothing is a planner mistake, not a reason to
  // hand back the whole record — say so instead of over-disclosing.
  return Object.keys(picked).length ? picked : { _unmatched_fields: fields };
}

/**
 * Apply the planner's requested narrowing to a source value. Arguments are
 * honoured rather than ignored, which is also what makes them auditable: the
 * action row records what was asked for and `applied` records what was done.
 */
export function applyArguments(source: unknown, args: CapabilityArguments): { value: unknown; applied: Json } {
  const applied: Json = {};
  let value = source;

  if (args.path) {
    const traversed = traverse(value, args.path);
    if (traversed === undefined) {
      applied.path = { requested: args.path, result: 'not_found' };
    } else {
      value = traversed;
      applied.path = args.path;
    }
  }
  if (typeof args.limit === 'number' && Array.isArray(value)) {
    applied.limit = args.limit;
    applied.truncatedFrom = value.length;
    value = value.slice(0, args.limit);
  }
  if (args.fields?.length) {
    value = pickFields(value, args.fields);
    applied.fields = args.fields;
  }
  return { value, applied };
}

// ── Schema projection and size bounding ──────────────────────────────────────

/** Restrict an object to the top-level properties the capability declares. */
export function projectToSchema(value: unknown, outputSchema: unknown): unknown {
  if (!isObject(outputSchema) || !isObject(outputSchema.properties)) return value;
  const allowed = Object.keys(outputSchema.properties as Json);
  if (!allowed.length) return value;
  if (Array.isArray(value)) return value.map((item) => projectToSchema(item, outputSchema));
  if (!isObject(value)) return value;
  const hasAny = allowed.some((key) => key in value);
  if (!hasAny) return value;
  return Object.fromEntries(allowed.filter((key) => key in value).map((key) => [key, value[key]]));
}

const MAX_STRING = 2_000;
const MAX_ARRAY = 40;
const MAX_BYTES = 24_000;

function bound(value: unknown, depth = 0): unknown {
  if (typeof value === 'string') {
    return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}… [truncated ${value.length - MAX_STRING} chars]` : value;
  }
  if (Array.isArray(value)) {
    const kept = value.slice(0, MAX_ARRAY).map((item) => bound(item, depth + 1));
    if (value.length > MAX_ARRAY) kept.push(`… [${value.length - MAX_ARRAY} more omitted]`);
    return kept;
  }
  if (!isObject(value)) return value;
  if (depth > 8) return '[truncated: depth]';
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, bound(item, depth + 1)]));
}

/** Bound a value so one oversized source cannot exhaust the model's context. */
export function boundSize(value: unknown): { value: unknown; bytes: number; truncated: boolean } {
  let bounded = bound(value);
  let serialised = JSON.stringify(bounded) ?? '';
  let truncated = serialised.length !== (JSON.stringify(value) ?? '').length;
  if (serialised.length > MAX_BYTES) {
    bounded = { _truncated: true, preview: serialised.slice(0, MAX_BYTES), originalBytes: serialised.length };
    serialised = JSON.stringify(bounded) ?? '';
    truncated = true;
  }
  return { value: bounded, bytes: serialised.length, truncated };
}

// ── Metrics and summary ──────────────────────────────────────────────────────

export interface ObservationMetrics extends Json {
  recordCount: number;
  fieldNames: string[];
  bytes: number;
  truncated: boolean;
}

export function measure(value: unknown, bytes: number, truncated: boolean): ObservationMetrics {
  let recordCount = 0;
  let fieldNames: string[] = [];
  if (Array.isArray(value)) {
    recordCount = value.length;
    const first = value.find(isObject);
    if (first) fieldNames = Object.keys(first);
  } else if (isObject(value)) {
    const arrayEntry = Object.entries(value).find(([, item]) => Array.isArray(item));
    if (arrayEntry) {
      const items = arrayEntry[1] as unknown[];
      recordCount = items.length;
      const first = items.find(isObject);
      fieldNames = first ? Object.keys(first) : [];
    } else {
      recordCount = 1;
      fieldNames = Object.keys(value);
    }
  }
  return { recordCount, fieldNames: fieldNames.slice(0, 30), bytes, truncated };
}

export function summarise(sourceLabel: string, metrics: ObservationMetrics, applied: Json): string {
  const parts = [sourceLabel];
  parts.push(metrics.recordCount === 1 ? '1 record' : `${metrics.recordCount} records`);
  if (metrics.fieldNames.length) parts.push(`fields: ${metrics.fieldNames.slice(0, 6).join(', ')}`);
  if (applied.fields) parts.push('field-narrowed');
  if (typeof applied.limit === 'number') parts.push(`limited to ${applied.limit}`);
  if (metrics.truncated) parts.push('truncated');
  return parts.join(' · ');
}

export interface PreparedObservation {
  /** What the model sees: projected, bounded, credentials stripped. */
  disclosed: unknown;
  /** What the ledger keeps: personal data redacted as well. */
  auditable: unknown;
  metrics: ObservationMetrics;
  summary: string;
  applied: Json;
}

/**
 * Turn a raw source value into the two views the runtime needs. Called once per
 * capability call so the split can never drift apart.
 */
export function prepareObservation(input: {
  raw: unknown;
  args: CapabilityArguments;
  outputSchema: unknown;
  sourceLabel: string;
}): PreparedObservation {
  const { value: narrowed, applied } = applyArguments(input.raw, input.args);
  const projected = projectToSchema(narrowed, input.outputSchema);
  const { value: disclosed, bytes, truncated } = boundSize(redactSecrets(projected));
  const metrics = measure(disclosed, bytes, truncated);
  return {
    disclosed,
    auditable: redactForAudit(disclosed),
    metrics,
    summary: summarise(input.sourceLabel, metrics, applied),
    applied,
  };
}
