import { useMemo, useState, type CSSProperties } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Search } from "@/components/icons/ds";
import { ArrowDown, ArrowUp } from "lucide-react";
import { cn } from '@/lib/utils';

interface Props {
  title: string;
  columns: string[];
  rows: Array<Record<string, unknown>>;
  /** Max rows to show before collapsing behind a "Show all" link. */
  initialVisibleRows?: number;
  /** Force-disable heat-map cell shading. By default it auto-enables when
   *  the table has ≥2 numeric columns — opt-out lets the caller force a
   *  plain rendering (e.g. for ID-heavy lookup tables). */
  enableHeatmap?: boolean;
}

const HEATMAP_ACCENT = '89, 76, 232'; // rgb of #594CE8 — used for cell tint.

function cellText(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

/** Numeric coercion used both for heat-map detection and shading.
 *  Returns null for empty / non-numeric so rendering can fall back. */
function toNumber(value: unknown): number | null {
  if (value == null || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') {
    // Strip thousands separators + currency symbols + percent so common
    // human-readable inputs ("$1,234", "42%") still light up the heat-map.
    const cleaned = value.replace(/[\s,$£€]/g, '').replace(/%$/, '');
    if (cleaned === '' || cleaned === '-' || cleaned === '+') return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Decide which columns to hide from the default render. The agent's
 *  result_card payload often includes raw `id` / `*_id` / `*_uuid` fields
 *  that are useful for routing on the backend but pure noise in the UI
 *  for execs reading "deals closing in May" — sales managers don't need
 *  the deal UUID. The user can still pull them up via the column toggle.
 */
function isLowSignalColumn(name: string, rows: Array<Record<string, unknown>>): boolean {
  const lower = name.toLowerCase();
  // Header pattern matches: bare id, *_id, *_uuid, primary_key, hash
  if (/^(?:id|uuid|hash|primary_key|.*_id|.*_uuid)$/.test(lower)) return true;
  // Heuristic: ≥80% of populated cells in the column look like UUIDs.
  let nonEmpty = 0;
  let uuidLooking = 0;
  for (const r of rows) {
    const v = r[name];
    if (v == null || v === '') continue;
    nonEmpty += 1;
    if (typeof v === 'string' && UUID_RE.test(v.trim())) uuidLooking += 1;
  }
  return nonEmpty >= 2 && uuidLooking / nonEmpty >= 0.8;
}

/** A row's "title-ish" column — first column that's neither hidden nor
 *  numeric. Used for the small-result card layout so the row leads with a
 *  meaningful label like "North Lanarkshire Council - CT…", not "12099". */
function pickTitleColumn(visibleColumns: string[], numericCols: Set<string>): string | null {
  for (const c of visibleColumns) {
    if (numericCols.has(c)) continue;
    return c;
  }
  return visibleColumns[0] ?? null;
}

/** Inline table card rendered for tabular tool results (query_systems etc). */
export function ResultTableCard({
  title,
  columns,
  rows,
  initialVisibleRows = 10,
  enableHeatmap,
}: Props) {
  const [query, setQuery] = useState('');
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [expanded, setExpanded] = useState(false);
  const [showHidden, setShowHidden] = useState(false);

  // Filter out low-signal columns by default. The toggle "Show all columns"
  // gives power-users a way to reveal raw IDs when they need to look up a
  // record by UUID, so we don't lose the data — just stop leading with it.
  const hiddenColumns = useMemo(() => {
    const hidden = new Set<string>();
    for (const c of columns) {
      if (isLowSignalColumn(c, rows)) hidden.add(c);
    }
    return hidden;
  }, [columns, rows]);

  const visibleColumns = useMemo(
    () => (showHidden ? columns : columns.filter((c) => !hiddenColumns.has(c))),
    [columns, hiddenColumns, showHidden],
  );

  // Detect numeric columns + per-column min/max for heat-map shading.
  // A column is "numeric" if ≥80% of its non-empty cells parse as numbers.
  // We only enable the heat-map when ≥2 numeric columns exist — a plain
  // list of accounts with one revenue column shouldn't suddenly look like
  // a dashboard.
  const numericMeta = useMemo(() => {
    const meta = new Map<string, { min: number; max: number }>();
    for (const c of columns) {
      let numericCount = 0;
      let nonEmpty = 0;
      let min = Infinity;
      let max = -Infinity;
      for (const r of rows) {
        const raw = r[c];
        if (raw == null || raw === '') continue;
        nonEmpty += 1;
        const n = toNumber(raw);
        if (n !== null) {
          numericCount += 1;
          if (n < min) min = n;
          if (n > max) max = n;
        }
      }
      if (nonEmpty >= 2 && numericCount / nonEmpty >= 0.8 && min < max) {
        meta.set(c, { min, max });
      }
    }
    return meta;
  }, [columns, rows]);

  const heatmapActive = (enableHeatmap ?? numericMeta.size >= 2) && numericMeta.size > 0;

  // A row gets a dashed-border highlight if it carries an explicit
  // `__highlight: true` flag (mirrors the "Pricing" call-out in the
  // inspiration), or — failing that — if it has the largest sum across
  // numeric columns. The latter only applies when heat-map is active.
  // We track the row by reference so sort/filter don't break the match.
  const highlightedRow = useMemo(() => {
    const explicit = rows.find((r) => (r as Record<string, unknown>).__highlight === true);
    if (explicit) return explicit;
    if (!heatmapActive) return null;
    let best: Record<string, unknown> | null = null;
    let bestSum = -Infinity;
    for (const r of rows) {
      let sum = 0;
      let hasAny = false;
      for (const c of numericMeta.keys()) {
        const n = toNumber(r[c]);
        if (n !== null) {
          sum += n;
          hasAny = true;
        }
      }
      if (hasAny && sum > bestSum) {
        bestSum = sum;
        best = r;
      }
    }
    return best;
  }, [rows, numericMeta, heatmapActive]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      columns.some((c) => cellText(r[c]).toLowerCase().includes(q)),
    );
  }, [rows, columns, query]);

  const sorted = useMemo(() => {
    if (!sortCol) return filtered;
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const av = cellText(a[sortCol]);
      const bv = cellText(b[sortCol]);
      // Numeric sort when both parse cleanly.
      const an = Number(av);
      const bn = Number(bv);
      if (!Number.isNaN(an) && !Number.isNaN(bn) && av !== '' && bv !== '') {
        return (an - bn) * dir;
      }
      return av.localeCompare(bv) * dir;
    });
  }, [filtered, sortCol, sortDir]);

  const visible = expanded ? sorted : sorted.slice(0, initialVisibleRows);
  const truncated = sorted.length - visible.length;

  const toggleSort = (col: string) => {
    if (sortCol !== col) {
      setSortCol(col);
      setSortDir('asc');
    } else if (sortDir === 'asc') {
      setSortDir('desc');
    } else {
      setSortCol(null);
    }
  };

  // Render small results (≤3 rows) as a stacked card list rather than a
  // table — sales managers and execs reading "show me my top 3 stalled
  // deals" want a glanceable summary, not a 12-column grid where the deal
  // ID is the first thing they see. Tables stay for genuinely tabular
  // results (≥4 rows) where comparison + sort matters.
  const useCardLayout = rows.length > 0 && rows.length <= 3;
  const titleCol = pickTitleColumn(visibleColumns, new Set(numericMeta.keys()));

  return (
    <div className="my-2 rounded-ds-8 border border-border/60 bg-white/60 overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border/60 bg-muted/30">
        <p className="text-xs font-semibold text-foreground truncate">{title}</p>
        <div className="flex items-center gap-2 shrink-0">
          {hiddenColumns.size > 0 && !useCardLayout && (
            // The user can opt into the raw column set when they need to
            // copy a record id into another tool. Default-off keeps the
            // surface readable for the 99% of asks where id is noise.
            <button
              type="button"
              onClick={() => setShowHidden((v) => !v)}
              className="text-[10px] text-[#594CE8] hover:underline"
            >
              {showHidden ? 'Hide IDs' : `Show ${hiddenColumns.size} more`}
            </button>
          )}
          <span className="text-[10px] text-muted-foreground">
            {rows.length} {rows.length === 1 ? 'row' : 'rows'}
          </span>
        </div>
      </div>

      {useCardLayout ? (
        // ── Card list (≤3 rows) ────────────────────────────────────────
        <div className="px-3 py-2 space-y-2">
          {sorted.map((r, ri) => {
            const isHighlighted = heatmapActive && r === highlightedRow;
            return (
              <div
                key={ri}
                className={cn(
                  'rounded-ds-8 border p-3 bg-white',
                  isHighlighted ? 'border-[#594CE8]/40' : 'border-border/60',
                )}
                style={
                  isHighlighted
                    ? { background: `rgba(${HEATMAP_ACCENT}, 0.04)` }
                    : undefined
                }
              >
                {titleCol && (
                  <p className="text-sm font-semibold text-foreground mb-1.5">
                    {cellText(r[titleCol]) || '—'}
                  </p>
                )}
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  {visibleColumns
                    .filter((c) => c !== titleCol)
                    .map((c) => {
                      const text = cellText(r[c]);
                      if (!text) return null;
                      return (
                        <div key={c} className="text-[11px] min-w-0">
                          <span className="text-muted-foreground mr-1">{c}:</span>
                          <span className="text-foreground font-medium tabular-nums">
                            {text}
                          </span>
                        </div>
                      );
                    })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        // ── Table (≥4 rows) ────────────────────────────────────────────
        <>
          {rows.length > 5 && (
            <div className="px-3 pt-2">
              <div className="relative">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                <Input
                  placeholder="Filter rows"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="h-7 pl-7 text-[11px]"
                />
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <Table className="text-[11px]">
              <TableHeader>
                <TableRow>
                  {visibleColumns.map((c) => (
                    <TableHead
                      key={c}
                      className="cursor-pointer select-none font-semibold text-foreground"
                      onClick={() => toggleSort(c)}
                    >
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        {c}
                        {sortCol === c &&
                          (sortDir === 'asc' ? (
                            <ArrowUp className="h-3 w-3" />
                          ) : (
                            <ArrowDown className="h-3 w-3" />
                          ))}
                      </span>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={visibleColumns.length}
                      className="text-center text-muted-foreground py-4 text-[11px]"
                    >
                      No matching rows
                    </TableCell>
                  </TableRow>
                ) : (
                  visible.map((r, ri) => {
                    const isHighlighted = heatmapActive && r === highlightedRow;
                    return (
                      <TableRow
                        key={ri}
                        className={cn(isHighlighted && 'relative')}
                        style={
                          isHighlighted
                            ? {
                                outline: `1px dashed rgba(${HEATMAP_ACCENT}, 0.45)`,
                                outlineOffset: '-1px',
                                background: `rgba(${HEATMAP_ACCENT}, 0.04)`,
                              }
                            : undefined
                        }
                      >
                        {visibleColumns.map((c) => {
                          const meta = numericMeta.get(c);
                          const numeric = meta ? toNumber(r[c]) : null;
                          let cellStyle: CSSProperties | undefined;
                          let cellTextColor: string | undefined;
                          if (heatmapActive && meta && numeric !== null) {
                            const span = meta.max - meta.min;
                            const t = span > 0 ? (numeric - meta.min) / span : 0;
                            const alpha = 0.05 + t * 0.45; // caps at ~50% accent tint
                            cellStyle = {
                              background: `rgba(${HEATMAP_ACCENT}, ${alpha.toFixed(3)})`,
                              fontVariantNumeric: 'tabular-nums',
                            };
                            // Hot cells get white text for legibility (per the
                            // inspiration), cool cells stay default ink.
                            if (alpha >= 0.32) cellTextColor = '#FFFFFF';
                          }
                          return (
                            <TableCell
                              key={c}
                              className={cn(
                                'whitespace-nowrap max-w-[200px] truncate',
                                heatmapActive && meta && 'text-right tabular-nums',
                              )}
                              style={
                                cellStyle
                                  ? { ...cellStyle, color: cellTextColor }
                                  : undefined
                              }
                            >
                              {cellText(r[c])}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {truncated > 0 && !expanded && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="w-full text-center text-[11px] text-[#594CE8] hover:underline py-2 border-t border-border/60"
            >
              Show all {sorted.length} rows
            </button>
          )}
        </>
      )}
    </div>
  );
}
