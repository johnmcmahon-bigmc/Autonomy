/**
 * Resident Experience — tenancy & rent
 * ------------------------------------------------------------------
 * Higher-fidelity account components matching the Housing Concierge mockups:
 *   • RentBalanceCard    — balance, a sparkline of recent payments, pay action
 *   • TenancyDetailsCard — tenancy agreement summary with detail rows
 */
import { type ReactNode } from 'react';
import { Check, FileText, Download } from '@/components/icons/ds';
import { useResidentTheme } from './ThemeContext';
import { AgentCard } from './cards';
import { PrimaryButton } from './primitives';

/** Tiny inline sparkline from a series of values. */
function Sparkline({ values, color }: { values: number[]; color: string }) {
  if (values.length < 2) return null;
  const w = 260;
  const h = 56;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * w;
    const y = h - ((v - min) / span) * (h - 8) - 4;
    return [x, y] as const;
  });
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `0,${h} ${line} ${w},${h}`;
  const [lastX, lastY] = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} preserveAspectRatio="none" aria-hidden="true">
      <polygon points={area} fill={color} opacity={0.1} />
      <polyline points={line} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={lastX} cy={lastY} r={3.5} fill={color} />
    </svg>
  );
}

export function RentBalanceCard({
  balance,
  dueDate,
  upToDate = true,
  history = [],
  onPay,
}: {
  balance: string;
  dueDate?: string;
  upToDate?: boolean;
  history?: number[];
  onPay?: () => void;
}) {
  const t = useResidentTheme();
  return (
    <AgentCard>
      <p className="text-[13px] font-semibold" style={{ color: t.inkMuted }}>Current balance</p>
      <p className="mt-1 text-[28px] font-bold leading-none" style={{ color: t.ink, fontVariantNumeric: 'tabular-nums' }}>
        {balance}
      </p>
      {dueDate && <p className="mt-1 text-[13px]" style={{ color: t.inkMuted }}>Payment due {dueDate}</p>}

      {history.length > 1 && (
        <div className="mt-3">
          <Sparkline values={history} color={t.accent} />
        </div>
      )}

      {upToDate && (
        <div
          className="mt-3 flex items-center gap-2 rounded-ds-10 px-3 py-2"
          style={{ backgroundColor: t.successBg }}
        >
          <span className="inline-flex items-center justify-center rounded-full"
            style={{ width: 18, height: 18, backgroundColor: t.success }}>
            <Check style={{ color: '#ffffff', width: 12, height: 12 }} strokeWidth={3} />
          </span>
          <p className="text-[12.5px] font-medium" style={{ color: t.ink }}>You're all up to date — thank you.</p>
        </div>
      )}

      <div className="mt-3">
        <PrimaryButton onClick={onPay}>Make a payment</PrimaryButton>
      </div>
    </AgentCard>
  );
}

export interface TenancyRow {
  label: string;
  value: string;
}

export function TenancyDetailsCard({
  title = 'Tenancy agreement',
  intro,
  rows,
  documentName,
  documentMeta,
  onDownload,
  children,
}: {
  title?: string;
  intro?: string;
  rows: TenancyRow[];
  documentName?: string;
  documentMeta?: string;
  onDownload?: () => void;
  children?: ReactNode;
}) {
  const t = useResidentTheme();
  return (
    <AgentCard>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[15px] font-bold" style={{ color: t.ink }}>{title}</p>
          {intro && <p className="mt-0.5 text-[13px]" style={{ color: t.inkMuted }}>{intro}</p>}
        </div>
        <span className="shrink-0" style={{ color: t.success }}><FileText className="h-6 w-6" /></span>
      </div>

      {documentName && (
        <div
          className="mt-3 flex items-center gap-3 rounded-ds-12 p-3"
          style={{ backgroundColor: t.cardSunken, border: `1px solid ${t.line}` }}
        >
          <FileText className="h-5 w-5 shrink-0" style={{ color: t.link }} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold truncate" style={{ color: t.ink }}>{documentName}</p>
            {documentMeta && <p className="text-[12px]" style={{ color: t.inkSubtle }}>{documentMeta}</p>}
          </div>
          <button type="button" onClick={onDownload} aria-label={`Download ${documentName}`} className="shrink-0 p-1.5">
            <Download className="h-4 w-4" style={{ color: t.inkMuted }} />
          </button>
        </div>
      )}

      <dl className="mt-3">
        {rows.map((r, i) => (
          <div
            key={r.label}
            className="flex items-center justify-between py-2.5 text-[13px]"
            style={{ borderTop: i === 0 ? 'none' : `1px solid ${t.line}` }}
          >
            <dt style={{ color: t.inkMuted }}>{r.label}</dt>
            <dd className="font-semibold text-right" style={{ color: t.ink }}>{r.value}</dd>
          </div>
        ))}
      </dl>

      {children}
    </AgentCard>
  );
}
