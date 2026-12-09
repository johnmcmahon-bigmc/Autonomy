type UnknownRecord = Record<string, unknown>;

export interface DataSourceNodeMeta {
  objectLabel: string | null;
  conditionCount: number;
  lookback: string | null;
}

function asRecord(value: unknown): UnknownRecord | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as UnknownRecord
    : null;
}

function nonEmptyString(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value !== 'string') continue;
    const trimmed = value.trim();
    if (trimmed) return trimmed;
  }
  return null;
}

/**
 * Resolve the small amount of query metadata shown on a Data Source canvas node.
 *
 * Data Source nodes currently persist more than one query shape:
 * - legacy queryConfig: { object, conditions, lookback }
 * - MRI logical query: { primaryObject, primaryObjectLabel, filters }
 * - legacy parsedQuery: { object, conditions }
 *
 * The canvas must treat all of these as optional and never assume a conditions
 * array exists merely because queryConfig is present.
 */
export function getDataSourceNodeMeta(data: unknown): DataSourceNodeMeta | null {
  const nodeData = asRecord(data);
  if (!nodeData) return null;

  const naturalLanguageConfig = asRecord(nodeData.naturalLanguageQueryConfig);
  const query = asRecord(nodeData.queryConfig)
    ?? asRecord(naturalLanguageConfig?.logicalQuery)
    ?? asRecord(nodeData.parsedQuery);

  if (!query) return null;

  const conditions = Array.isArray(query.conditions)
    ? query.conditions
    : Array.isArray(query.filters)
      ? query.filters
      : [];

  return {
    objectLabel: nonEmptyString(
      query.object,
      query.primaryObjectLabel,
      query.primaryObject,
    ),
    conditionCount: conditions.length,
    lookback: nonEmptyString(query.lookback),
  };
}
