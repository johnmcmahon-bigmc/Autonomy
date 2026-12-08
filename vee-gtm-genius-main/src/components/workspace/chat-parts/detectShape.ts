// Lightweight heuristic: decide whether a tool result should render as a
// table card, a key-value block, or fall through to markdown.

export type DetectedShape =
  | { kind: 'table'; title: string; columns: string[]; rows: Array<Record<string, unknown>> }
  | { kind: 'kv'; title: string; pairs: Array<{ key: string; value: unknown }> }
  | { kind: 'markdown'; text: string }
  | { kind: 'none' };

function looksLikeRecordArray(value: unknown): value is Array<Record<string, unknown>> {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((v) => v !== null && typeof v === 'object' && !Array.isArray(v))
  );
}

function columnsFromRows(rows: Array<Record<string, unknown>>, max = 6): string[] {
  const seen = new Map<string, number>();
  for (const r of rows) {
    for (const k of Object.keys(r)) {
      seen.set(k, (seen.get(k) ?? 0) + 1);
    }
  }
  // Most-common keys first, capped at `max` so the table doesn't blow out.
  return Array.from(seen.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([k]) => k);
}

export function detectShape(
  toolName: string,
  args: Record<string, unknown> | undefined,
  result: unknown,
): DetectedShape {
  if (result == null) return { kind: 'none' };

  // Common envelope shapes we've seen from the sync / search edge functions.
  const records =
    (result as any)?.records ??
    (result as any)?.rows ??
    (result as any)?.data ??
    (result as any)?.items ??
    (Array.isArray(result) ? result : null);

  if (looksLikeRecordArray(records) && records.length > 0) {
    const columns = columnsFromRows(records);
    const title =
      (args?.title as string) ??
      (args?.query as string) ??
      (typeof args?.system === 'string'
        ? `${(args.system as string).toUpperCase()} results`
        : `${toolName} result`);
    return { kind: 'table', title, columns, rows: records.slice(0, 100) };
  }

  if (typeof result === 'object' && !Array.isArray(result)) {
    const obj = result as Record<string, unknown>;
    // Single-record shape -> key-value card.
    const keys = Object.keys(obj);
    if (keys.length > 0 && keys.length <= 12) {
      const pairs = keys.map((k) => ({ key: k, value: obj[k] }));
      const title = (args?.title as string) ?? `${toolName} result`;
      return { kind: 'kv', title, pairs };
    }
  }

  if (typeof result === 'string' && result.trim().length > 0) {
    return { kind: 'markdown', text: result };
  }

  return { kind: 'none' };
}
