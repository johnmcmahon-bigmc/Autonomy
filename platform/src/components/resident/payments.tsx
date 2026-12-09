/**
 * Resident Experience — payment components.
 */
import { type ReactNode } from 'react';
import { Lock, Check, ChevronRight } from '@/components/icons/ds';
import { useResidentTheme } from './ThemeContext';
import { AgentCard } from './cards';
import { StatusPill } from './primitives';
import { type ResidentTone } from './theme';

export interface PaymentLine {
  label: string;
  value: string;
}

export function GovUkPayButton({ amount, onPay }: { amount: string; onPay?: () => void }) {
  return (
    <button
      type="button"
      onClick={onPay}
      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0b0c0c] px-4 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90"
    >
      <Lock className="h-4 w-4" style={{ color: '#ffffff' }} />
      Pay {amount} with GOV.UK&nbsp;Pay
    </button>
  );
}

export function PaymentCard({
  title, amount, caption, lines, status, statusTone = 'success', action,
}: {
  title: string;
  amount: string;
  caption?: string;
  lines?: PaymentLine[];
  status?: string;
  statusTone?: ResidentTone;
  action?: ReactNode;
}) {
  const t = useResidentTheme();
  return (
    <AgentCard footer={action}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold" style={{ color: t.inkMuted }}>{title}</p>
          <p className="mt-1 text-[30px] font-bold leading-none" style={{ color: t.ink, fontVariantNumeric: 'tabular-nums' }}>{amount}</p>
          {caption && <p className="mt-2 text-[13px] font-medium" style={{ color: t.inkMuted }}>{caption}</p>}
        </div>
        <div className="flex items-start gap-3">
          {status && <StatusPill tone={statusTone}>{status}</StatusPill>}
          <span className="hidden h-20 w-24 items-end justify-center overflow-hidden rounded-2xl bg-emerald-50 sm:flex" aria-hidden="true">
            <svg viewBox="0 0 100 80" className="h-20 w-24">
              <path d="M11 71h78" stroke="#B8E3C8" strokeWidth="4" strokeLinecap="round" />
              <path d="M29 69V35l21-18 21 18v34" fill="#E7F6EC" stroke="#8FD1A8" strokeWidth="2" />
              <path d="M47 69V50h10v19M36 39h8v9h-8zM57 39h8v9h-8z" fill="#009B4E" />
              <circle cx="80" cy="47" r="8" fill="#78C693" />
              <path d="M80 55v14" stroke="#4EA972" strokeWidth="3" />
            </svg>
          </span>
        </div>
      </div>

      {lines && lines.length > 0 && (
        <div className="mt-4">
          {lines.map((line, index) => (
            <div key={line.label} className="flex items-center justify-between py-2.5 text-[13px]" style={{ borderTop: `1px solid ${t.line}` }}>
              <span style={{ color: t.inkMuted }}>{line.label}</span>
              <span className="font-semibold" style={{ color: t.ink, fontVariantNumeric: 'tabular-nums' }}>{line.value}</span>
            </div>
          ))}
        </div>
      )}
    </AgentCard>
  );
}

export function PaymentReceiptCard({
  amount, reference, paidAt,
}: { amount: string; reference?: string; paidAt?: string }) {
  const t = useResidentTheme();
  return (
    <AgentCard>
      <div className="flex items-center gap-4">
        <span className="resident-icon-white inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={{ backgroundColor: t.success }}>
          <Check className="h-6 w-6" style={{ color: '#ffffff' }} strokeWidth={3} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold" style={{ color: t.success }}>Payment received</p>
          <p className="mt-1 text-[26px] font-bold leading-none" style={{ color: t.ink, fontVariantNumeric: 'tabular-nums' }}>{amount}</p>
          {(reference || paidAt) && (
            <p className="mt-2 text-[12px]" style={{ color: t.inkMuted }}>{[reference, paidAt].filter(Boolean).join(' · ')}</p>
          )}
        </div>
        <span className="resident-icon-green hidden h-16 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 sm:inline-flex">
          <svg viewBox="0 0 44 52" className="h-11 w-9" fill="none" aria-hidden="true">
            <path d="M6 2h22l10 10v38H6z" fill="#fff" stroke="#B8E3C8" strokeWidth="2" />
            <path d="M28 2v11h10" fill="#E7F6EC" />
            <path d="M13 23h18M13 30h15M13 37h12" stroke="#009B4E" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        </span>
      </div>
    </AgentCard>
  );
}

export interface PaymentRecord {
  date: string;
  amount: string;
  status?: string;
}

export function PaymentHistoryList({ title = 'Payment history', records }: { title?: string; records: PaymentRecord[] }) {
  const t = useResidentTheme();
  return (
    <AgentCard>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-semibold" style={{ color: t.ink }}>{title}</p>
        <button type="button" className="text-[12px] font-semibold" style={{ color: t.success }}>View all</button>
      </div>
      <ul>
        {records.map((record, index) => (
          <li key={`${record.date}-${index}`} className="flex items-center gap-3 py-2.5 text-[13px]" style={{ borderTop: index === 0 ? 'none' : `1px solid ${t.line}` }}>
            <span className="min-w-0 flex-1" style={{ color: t.inkMuted }}>{record.date}</span>
            <span className="font-semibold" style={{ color: t.ink, fontVariantNumeric: 'tabular-nums' }}>{record.amount}</span>
            <span className="resident-icon-green inline-flex items-center gap-1 text-[12px] font-medium" style={{ color: t.success }}>
              <Check className="h-3.5 w-3.5" strokeWidth={3} />{record.status ?? 'Paid'}
            </span>
            <span className="resident-icon-green"><ChevronRight className="h-4 w-4" style={{ color: t.success }} /></span>
          </li>
        ))}
      </ul>
    </AgentCard>
  );
}
