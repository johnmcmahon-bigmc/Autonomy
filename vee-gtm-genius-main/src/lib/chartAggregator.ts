// Deterministic chart-data aggregator. Used by `generate_chart` when the
// model passes a declarative `source.tool_call_id` + group/series/metric
// spec instead of fabricating numeric `data` itself.
//
// Why this exists: even when prior tool results are visible to the LLM
// (Prong 1 — see compileWireHistory in chat-parts/types.ts), models still
// hallucinate sums when asked to aggregate >5 rows from JSON in working
// memory. We saw this concretely in the "deals closing in May" thread: the
// model returned bars at $1M peaks against an actual row total of $0.45M.
// Moving the arithmetic off the LLM fixes the trust problem at the root —
// the model just orchestrates ("group by close_date, sum the amount") and
// the arithmetic happens in pure TypeScript on the rows we already have.

export type Aggregate = 'sum' | 'count' | 'avg' | 'min' | 'max';
export type SortBy = 'label_asc' | 'label_desc' | 'value_asc' | 'value_desc';

export interface ChartAggregationSpec {
  /** Column to group rows by. Can be a bare column name (e.g. "close_date",
   *  "deal_stage_label") or one of the date-bucket expressions:
   *  `WEEK(col)` (ISO Monday-start), `MONTH(col)` (YYYY-MM),
   *  `DAY(col)` (YYYY-MM-DD — useful when the column also carries a time). */
  group_by: string;
  /** Optional second dimension that splits each bar into a stacked series
   *  (e.g. "pipeline_label" → "Get Pipeline" / "Grow Pipeline"). */
  series_by?: string;
  /** What to compute per (group, series). `count` ignores `field`. */
  metric: { field: string; aggregate: Aggregate };
  /** Default `label_asc` for time-series, falls back to original row order
   *  for non-numeric labels when no sort is specified. */
  sort_by?: SortBy;
}

export interface AggregatedChartPoint {
  label: string;
  /** Single-series datasets carry `value`; stacked datasets carry one
   *  numeric field per series key (see `seriesKeys`). */
  value?: number;
  [seriesField: string]: unknown;
}

export interface AggregateResult {
  data: AggregatedChartPoint[];
  /** When `series_by` was provided this lists the distinct series keys in
   *  insertion order; ChartCard reads this to know which Bar elements to
   *  render for a stacked layout. */
  seriesKeys?: string[];
  /** Total of every aggregated value — useful for the chart subtitle so
   *  the model doesn't have to re-sum. */
  totalValue: number;
  /** Distinct row count contributing to the chart (after group_by). */
  rowCount: number;
  /** Surfaced when the aggregation produced no usable data (e.g. group_by
   *  column missing) so the caller can render a fallback. */
  warning?: string;
}

// ── Helpers ────────────────────────────────────────────────────────────────

/** Coerce a cell value to a finite number, stripping currency / percent /
 *  thousand-separators. Returns null for unparseable input. Mirrors the
 *  helper used by ResultTableCard's heat-map detection so the two stay
 *  consistent on common inputs ("$1,234", "42%"). */
function toNumber(v: unknown): number | null {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'string') {
    const cleaned = v.replace(/[\s,$£€]/g, '').replace(/%$/, '');
    if (!cleaned || cleaned === '-' || cleaned === '+') return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** Coerce a cell value to a Date if possible. Accepts ISO strings, common
 *  timestamp formats, and JS Date objects. Returns null for unparseable
 *  input so the caller can drop the row from a date-bucketed group. */
function toDate(v: unknown): Date | null {
  if (v == null || v === '') return null;
  if (v instanceof Date) return Number.isFinite(v.getTime()) ? v : null;
  if (typeof v === 'string' || typeof v === 'number') {
    const d = new Date(v);
    return Number.isFinite(d.getTime()) ? d : null;
  }
  return null;
}

/** Parse `WEEK(col)` / `MONTH(col)` / `DAY(col)` expressions. Returns the
 *  column name + a bucket-formatter that maps a Date to a stable label. */
function parseGroupExpr(expr: string): { column: string; bucket: ((d: Date) => string) | null } {
  const m = expr.trim().match(/^(WEEK|MONTH|DAY)\(\s*([A-Za-z0-9_.-]+)\s*\)$/i);
  if (!m) return { column: expr.trim(), bucket: null };
  const fn = m[1].toUpperCase();
  const col = m[2];
  if (fn === 'MONTH') {
    return {
      column: col,
      bucket: (d) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`,
    };
  }
  if (fn === 'DAY') {
    return {
      column: col,
      bucket: (d) =>
        `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`,
    };
  }
  // WEEK: ISO week, Monday start. Label as the date of that Monday so it
  // sorts naturally and reads as a real day in the user's chart.
  return {
    column: col,
    bucket: (d) => {
      const day = (d.getUTCDay() + 6) % 7; // 0 = Monday
      const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
      return `${monday.getUTCFullYear()}-${String(monday.getUTCMonth() + 1).padStart(2, '0')}-${String(monday.getUTCDate()).padStart(2, '0')}`;
    },
  };
}

/** Compute the aggregate for a bucket from its accumulator. */
function finalize(
  agg: Aggregate,
  acc: { sum: number; count: number; min: number; max: number },
): number {
  if (agg === 'count') return acc.count;
  if (agg === 'sum') return acc.sum;
  if (agg === 'avg') return acc.count === 0 ? 0 : acc.sum / acc.count;
  if (agg === 'min') return acc.count === 0 ? 0 : acc.min;
  if (agg === 'max') return acc.count === 0 ? 0 : acc.max;
  return 0;
}

function emptyAcc(): { sum: number; count: number; min: number; max: number } {
  return { sum: 0, count: 0, min: Infinity, max: -Infinity };
}

function pushVal(
  acc: { sum: number; count: number; min: number; max: number },
  agg: Aggregate,
  v: number,
) {
  if (agg === 'count') {
    acc.count += 1;
    return;
  }
  acc.sum += v;
  acc.count += 1;
  if (v < acc.min) acc.min = v;
  if (v > acc.max) acc.max = v;
}

// ── Main API ───────────────────────────────────────────────────────────────

/**
 * Aggregate rows into chart-ready points per the declarative spec.
 *
 * - When `series_by` is omitted: single-series output. Each point is
 *   `{ label, value }` where `label` is the group_by bucket and `value` is
 *   the metric across all rows in that bucket.
 * - When `series_by` is provided: multi-series (stacked) output. Each
 *   point is `{ label, [series1]: value, [series2]: value, ... }` and
 *   `seriesKeys` lists the distinct series in insertion order. ChartCard
 *   feeds this directly to Recharts' stacked Bar layout.
 *
 * Missing values: rows whose `group_by` column can't be resolved are
 * silently dropped from the chart (and counted in `rowCount` only when
 * they contribute). If the result has zero usable points, returns a
 * `warning` explaining why so the caller can render a friendly fallback.
 */
export function aggregateRowsForChart(
  rows: ReadonlyArray<Record<string, unknown>>,
  spec: ChartAggregationSpec,
): AggregateResult {
  if (!Array.isArray(rows) || rows.length === 0) {
    return {
      data: [],
      totalValue: 0,
      rowCount: 0,
      warning: 'no rows available to aggregate',
    };
  }

  const { column: groupCol, bucket } = parseGroupExpr(spec.group_by);
  const seriesCol = spec.series_by ?? null;
  const metricField = spec.metric.field;
  const agg = spec.metric.aggregate;

  // Validate that the columns exist on at least one row. Models occasionally
  // hallucinate a column name; emitting a warning is more honest than
  // returning a chart full of zeroes.
  const sample = rows.find((r) => r && typeof r === 'object') ?? {};
  if (!(groupCol in sample)) {
    return {
      data: [],
      totalValue: 0,
      rowCount: 0,
      warning: `group_by column "${groupCol}" not found on rows`,
    };
  }
  if (agg !== 'count' && !(metricField in sample)) {
    return {
      data: [],
      totalValue: 0,
      rowCount: 0,
      warning: `metric.field column "${metricField}" not found on rows`,
    };
  }
  if (seriesCol && !(seriesCol in sample)) {
    return {
      data: [],
      totalValue: 0,
      rowCount: 0,
      warning: `series_by column "${seriesCol}" not found on rows`,
    };
  }

  // bucketsByLabel preserves insertion order so date charts stay
  // chronological by default.
  const bucketsByLabel = new Map<string, Map<string, ReturnType<typeof emptyAcc>>>();
  // seriesKeys collected via a Set so we can return them in first-seen order.
  const seriesSeen = new Set<string>();
  let rowsContributed = 0;

  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const rawGroup = row[groupCol];
    let label: string | null = null;
    if (bucket) {
      const d = toDate(rawGroup);
      if (d) label = bucket(d);
    } else if (rawGroup != null && rawGroup !== '') {
      label = String(rawGroup);
    }
    if (label == null) continue;

    let metricVal = 0;
    if (agg === 'count') {
      metricVal = 1;
    } else {
      const n = toNumber(row[metricField]);
      if (n === null) continue; // skip rows where the metric isn't numeric
      metricVal = n;
    }

    const seriesKey = seriesCol ? String(row[seriesCol] ?? '—') : '__value__';
    seriesSeen.add(seriesKey);

    let groupBucket = bucketsByLabel.get(label);
    if (!groupBucket) {
      groupBucket = new Map();
      bucketsByLabel.set(label, groupBucket);
    }
    let acc = groupBucket.get(seriesKey);
    if (!acc) {
      acc = emptyAcc();
      groupBucket.set(seriesKey, acc);
    }
    pushVal(acc, agg, metricVal);
    rowsContributed += 1;
  }

  if (bucketsByLabel.size === 0) {
    return {
      data: [],
      totalValue: 0,
      rowCount: 0,
      warning: 'no rows produced a non-empty group_by bucket',
    };
  }

  const seriesKeys = seriesCol ? Array.from(seriesSeen) : undefined;
  const data: AggregatedChartPoint[] = [];
  let totalValue = 0;

  for (const [label, seriesMap] of bucketsByLabel) {
    if (seriesCol && seriesKeys) {
      const point: AggregatedChartPoint = { label };
      for (const key of seriesKeys) {
        const acc = seriesMap.get(key);
        const value = acc ? finalize(agg, acc) : 0;
        point[key] = value;
        totalValue += value;
      }
      data.push(point);
    } else {
      const acc = seriesMap.get('__value__') ?? emptyAcc();
      const value = finalize(agg, acc);
      totalValue += value;
      data.push({ label, value });
    }
  }

  // Sort. Default for non-stacked time-series charts is label_asc so dates
  // read left-to-right; we infer "looks like ISO date" from the label set.
  const sortBy: SortBy =
    spec.sort_by ??
    (data.every((p) => /^\d{4}-\d{2}(?:-\d{2})?$/.test(p.label)) ? 'label_asc' : 'label_asc');

  const valueOf = (p: AggregatedChartPoint): number => {
    if (typeof p.value === 'number') return p.value;
    // Stacked: total across series for sort purposes.
    let total = 0;
    for (const k of seriesKeys ?? []) {
      const v = p[k];
      if (typeof v === 'number') total += v;
    }
    return total;
  };

  if (sortBy === 'label_desc') {
    data.sort((a, b) => b.label.localeCompare(a.label));
  } else if (sortBy === 'value_asc') {
    data.sort((a, b) => valueOf(a) - valueOf(b));
  } else if (sortBy === 'value_desc') {
    data.sort((a, b) => valueOf(b) - valueOf(a));
  } else {
    // label_asc — default
    data.sort((a, b) => a.label.localeCompare(b.label));
  }

  return {
    data,
    seriesKeys,
    totalValue,
    rowCount: rowsContributed,
  };
}
