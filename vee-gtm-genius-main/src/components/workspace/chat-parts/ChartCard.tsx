import { useMemo, useRef } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  LabelList,
} from 'recharts';
import { Copy } from '@/components/icons/ds/Copy';
import { Download } from '@/components/icons/ds/Download';
import { toBlob, toPng } from 'html-to-image';
import { toast } from 'sonner';

const ACCENT = '#594CE8';
const ACCENT_LIGHT = '#8579F1';
const ACCENT_DEEP = '#3F35B0';
const MUTED = '#C7C7DF';

// Palette the chart cycles through when the model doesn't specify explicit
// colours. Kept brand-consistent; overrides default Recharts blues/greens.
// For stacked bars these become the series colours.
const PALETTE = [ACCENT, ACCENT_LIGHT, ACCENT_DEEP, MUTED, '#52C49D', '#D97706'];

export type ChartKind = 'bar' | 'hbar' | 'donut' | 'stacked_bar';
export type ValueFormat = 'currency' | 'percent' | 'number';

export interface ChartDataPoint {
  label: string;
  /** Single-series charts use `value`; stacked charts populate one numeric
   *  field per series key (see `seriesKeys` on ChartSpec). */
  value?: number;
  color?: string;
  [series: string]: unknown;
}

export interface ChartSpec {
  kind: ChartKind;
  title: string;
  subtitle?: string;
  data: ChartDataPoint[];
  /** When present, the chart renders stacked bars using these field names
   *  on each data entry as the segment values. ChartKind 'stacked_bar' is
   *  the explicit choice but plain 'bar' with seriesKeys also stacks. */
  seriesKeys?: string[];
  valueFormat?: ValueFormat;
  /** ISO 4217 currency code used when valueFormat === 'currency'. Defaults
   *  to 'USD' for back-compat when missing. Threaded through from the
   *  workspace's base_currency preference (see WorkspaceDefaults page +
   *  AppBootstrapContext.workspacePreferences.base_currency) so chart
   *  axes / tooltips / labels render in the org's actual currency
   *  (£28K not $28K when the org operates in GBP). */
  currency?: string;
}

/** Format a chart value for axes / tooltips / labels.
 *  - currency: uses Intl.NumberFormat with the given ISO 4217 code in
 *    compact notation, so 28000 → "£28K" / "$28K" / "€28K" depending on
 *    `currency`. The currency parameter wins regardless of host locale.
 *  - percent / number: keep the manual K/M abbreviation for stable
 *    sizing across viewports.
 */
export function formatChartValue(
  v: number,
  fmt?: ValueFormat,
  currency?: string,
): string {
  if (fmt === 'currency') {
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: (currency || 'USD').toUpperCase(),
        notation: 'compact',
        maximumFractionDigits: 1,
      }).format(v);
    } catch {
      // Defensive fallback — invalid ISO codes throw RangeError. Better to
      // render the unsigned magnitude than a blank chart.
      if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
      if (Math.abs(v) >= 1_000) return `${(v / 1_000).toFixed(1)}K`;
      return v.toLocaleString();
    }
  }
  if (fmt === 'percent') return `${v}%`;
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (Math.abs(v) >= 1_000) return `${(v / 1_000).toFixed(1)}K`;
  return String(v);
}

// Local alias so existing call-sites in this file keep their short name.
function formatValue(v: number, fmt?: ValueFormat, currency?: string): string {
  return formatChartValue(v, fmt, currency);
}

interface Props {
  spec: ChartSpec;
}

export function ChartCard({ spec }: Props) {
  const cardRef = useRef<HTMLDivElement>(null);

  const colored = useMemo(
    () =>
      spec.data.map((d, i) => ({
        ...d,
        color: d.color ?? PALETTE[i % PALETTE.length],
      })),
    [spec.data],
  );

  // Stacked layout activates when seriesKeys is non-empty (or kind is the
  // explicit 'stacked_bar'). Each Bar element targets one series field on
  // the row; Recharts stacks them via the shared stackId.
  const isStacked =
    (spec.kind === 'stacked_bar' || (spec.kind === 'bar' && (spec.seriesKeys?.length ?? 0) > 0)) &&
    Array.isArray(spec.seriesKeys) &&
    spec.seriesKeys.length > 0;

  const valueFmt = spec.valueFormat;
  const currency = spec.currency;
  // Donuts get fixed height; vertical bars scale with row count;
  // stacked bars are vertical too so they share the same scaling.
  const height = spec.kind === 'donut' ? 240 : Math.max(200, Math.min(380, spec.data.length * 38));

  // Width the YAxis from the formatted longest tick. 48px (the recharts
  // default we used to hardcode) clips multi-char currency prefixes —
  // "CN¥260K" loses the leading "C". Compute from the actual rendered
  // string instead so any currency / format combination fits.
  const maxValue = isStacked && spec.seriesKeys
    ? Math.max(0, ...spec.data.map((d) =>
        spec.seriesKeys!.reduce((sum, k) => sum + (Number(d[k]) || 0), 0),
      ))
    : Math.max(0, ...spec.data.map((d) => Number(d.value) || 0));
  const yAxisWidth = Math.max(
    48,
    formatValue(maxValue, valueFmt, currency).length * 7 + 12,
  );

  const exportFilename = `${(spec.title || 'chart').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'chart'}.png`;

  const captureOptions = {
    backgroundColor: '#ffffff',
    pixelRatio: 2,
    // Skip the toolbar so the exported PNG has no copy/download buttons in it.
    filter: (node: HTMLElement) =>
      !(node.classList && node.classList.contains('chart-card-toolbar')),
  } as const;

  const handleCopyPng = async () => {
    if (!cardRef.current) return;
    try {
      const blob = await toBlob(cardRef.current, captureOptions);
      if (!blob) throw new Error('No blob produced');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      toast.success('Chart copied as PNG');
    } catch (err) {
      console.error('[ChartCard] copy PNG failed:', err);
      toast.error('Could not copy chart');
    }
  };

  const handleDownloadPng = async () => {
    if (!cardRef.current) return;
    try {
      const dataUrl = await toPng(cardRef.current, captureOptions);
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = exportFilename;
      a.click();
      toast.success('Chart downloaded');
    } catch (err) {
      console.error('[ChartCard] download PNG failed:', err);
      toast.error('Could not download chart');
    }
  };

  return (
    <div ref={cardRef} className="group/chart relative my-2 rounded-ds-12 border border-border/60 bg-white/70 p-4">
      <div className="chart-card-toolbar absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover/chart:opacity-100 focus-within:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={handleCopyPng}
          className="p-1.5 rounded-ds-6 text-muted-foreground hover:text-foreground hover:bg-muted/60"
          title="Copy as PNG"
          aria-label="Copy chart as PNG"
        >
          <Copy className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleDownloadPng}
          className="p-1.5 rounded-ds-6 text-muted-foreground hover:text-foreground hover:bg-muted/60"
          title="Download PNG"
          aria-label="Download chart as PNG"
        >
          <Download className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="mb-3 pr-16">
        <p className="text-[13px] font-semibold text-foreground">{spec.title}</p>
        {spec.subtitle && (
          <p className="text-[11px] text-muted-foreground mt-0.5">{spec.subtitle}</p>
        )}
      </div>

      <ResponsiveContainer width="100%" height={height}>
        {isStacked ? (
          <BarChart data={colored} margin={{ top: 16, right: 8, bottom: 4, left: 0 }}>
            <CartesianGrid vertical={false} stroke="#F5F3FF" />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: '#46446C' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 10, fill: '#676597' }}
              tickFormatter={(v) => formatValue(Number(v), valueFmt, currency)}
              axisLine={false}
              tickLine={false}
              width={yAxisWidth}
            />
            <Tooltip
              formatter={(val: unknown) =>
                typeof val === 'number' ? formatValue(val, valueFmt, currency) : String(val)
              }
              contentStyle={{ fontSize: 11, borderRadius: 8, border: '1px solid #C7C7DF' }}
            />
            {spec.seriesKeys!.map((key, i) => (
              <Bar
                key={key}
                dataKey={key}
                stackId="a"
                fill={PALETTE[i % PALETTE.length]}
                radius={i === spec.seriesKeys!.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
              />
            ))}
          </BarChart>
        ) : spec.kind === 'donut' ? (
          <PieChart>
            <Pie
              data={colored}
              dataKey="value"
              nameKey="label"
              cx="50%"
              cy="50%"
              innerRadius={55}
              outerRadius={90}
              paddingAngle={2}
              stroke="#fff"
              strokeWidth={2}
            >
              {colored.map((d, i) => (
                <Cell key={i} fill={d.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(val: unknown) =>
                typeof val === 'number' ? formatValue(val, valueFmt, currency) : String(val)
              }
              contentStyle={{ fontSize: 11, borderRadius: 8, border: '1px solid #C7C7DF' }}
            />
          </PieChart>
        ) : spec.kind === 'hbar' ? (
          <BarChart data={colored} layout="vertical" margin={{ top: 4, right: 60, bottom: 4, left: 0 }}>
            <CartesianGrid horizontal={false} stroke="#F5F3FF" />
            <XAxis
              type="number"
              tick={{ fontSize: 10, fill: '#676597' }}
              tickFormatter={(v) => formatValue(Number(v), valueFmt, currency)}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="label"
              width={110}
              tick={{ fontSize: 11, fill: '#46446C' }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              formatter={(val: unknown) =>
                typeof val === 'number' ? formatValue(val, valueFmt, currency) : String(val)
              }
              contentStyle={{ fontSize: 11, borderRadius: 8, border: '1px solid #C7C7DF' }}
            />
            <Bar dataKey="value" radius={[0, 6, 6, 0]}>
              {colored.map((d, i) => (
                <Cell key={i} fill={d.color} />
              ))}
              <LabelList
                dataKey="value"
                position="right"
                fill="#46446C"
                fontSize={11}
                formatter={(v: number) => formatValue(v, valueFmt, currency)}
              />
            </Bar>
          </BarChart>
        ) : (
          <BarChart data={colored} margin={{ top: 16, right: 8, bottom: 4, left: 0 }}>
            <CartesianGrid vertical={false} stroke="#F5F3FF" />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: '#46446C' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 10, fill: '#676597' }}
              tickFormatter={(v) => formatValue(Number(v), valueFmt, currency)}
              axisLine={false}
              tickLine={false}
              width={yAxisWidth}
            />
            <Tooltip
              formatter={(val: unknown) =>
                typeof val === 'number' ? formatValue(val, valueFmt, currency) : String(val)
              }
              contentStyle={{ fontSize: 11, borderRadius: 8, border: '1px solid #C7C7DF' }}
            />
            <Bar dataKey="value" radius={[6, 6, 0, 0]}>
              {colored.map((d, i) => (
                <Cell key={i} fill={d.color} />
              ))}
            </Bar>
          </BarChart>
        )}
      </ResponsiveContainer>

      {spec.kind === 'donut' && (
        <div className="flex flex-wrap gap-3 mt-3 text-[11px]">
          {colored.map((d, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <span
                className="inline-block w-2.5 h-2.5 rounded-ds-4"
                style={{ backgroundColor: d.color }}
              />
              <span className="text-foreground">{d.label}</span>
              <span className="text-muted-foreground">{formatValue(Number(d.value ?? 0), valueFmt, currency)}</span>
            </div>
          ))}
        </div>
      )}
      {isStacked && (
        <div className="flex flex-wrap gap-3 mt-3 text-[11px]">
          {spec.seriesKeys!.map((key, i) => (
            <div key={key} className="flex items-center gap-1.5">
              <span
                className="inline-block w-2.5 h-2.5 rounded-ds-4"
                style={{ backgroundColor: PALETTE[i % PALETTE.length] }}
              />
              <span className="text-foreground">{key}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
