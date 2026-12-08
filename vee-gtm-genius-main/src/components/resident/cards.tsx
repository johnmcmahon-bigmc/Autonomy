/**
 * Resident Experience — rich agent cards.
 */
import { type ReactNode } from 'react';
import { Check, FileText, Download, ExternalLink } from '@/components/icons/ds';
import { type ResidentTone } from './theme';
import { useResidentTheme } from './ThemeContext';
import { ThreadRow } from './MessageBubble';
import { StatusPill, Avatar } from './primitives';

export function AgentCard({ children, time, footer }: { children: ReactNode; time?: string; footer?: ReactNode }) {
  const t = useResidentTheme();
  return (
    <ThreadRow side="agent" align="start">
      <div className="resident-card w-full overflow-hidden rounded-2xl bg-white" style={{ boxShadow: '0 10px 30px rgba(20,54,38,.055)', border: '1px solid var(--r-line)' }}>
        <div className="p-4 sm:p-5">{children}</div>
        {footer && <div className="px-4 pb-4 sm:px-5 sm:pb-5">{footer}</div>}
        {time && <div className="-mt-1 px-4 pb-3 text-right text-[11px]" style={{ color: t.inkSubtle }}>{new Date(time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</div>}
      </div>
    </ThreadRow>
  );
}

export function CardSection({ title, children }: { title: string; children: ReactNode }) {
  const t = useResidentTheme();
  return <div><p className="text-sm font-bold" style={{ color: t.ink }}>{title}</p><p className="mt-0.5 text-[13px] leading-snug" style={{ color: t.inkMuted }}>{children}</p></div>;
}

export function CardHeader({ title, tone, status }: { title: string; tone?: ResidentTone; status?: string }) {
  const t = useResidentTheme();
  return <div className="mb-4 flex items-start justify-between gap-3"><p className="text-[15px] font-bold sm:text-base" style={{ color: t.ink }}>{title}</p>{status && <StatusPill tone={tone}>{status}</StatusPill>}</div>;
}

export function ChecklistCard({ title, items }: { title?: string; items: string[] }) {
  const t = useResidentTheme();
  return (
    <AgentCard>
      {title && <p className="mb-3 text-sm font-semibold" style={{ color: t.ink }}>{title}</p>}
      <ul className="grid gap-2.5 sm:grid-cols-2">
        {items.map((item) => (
          <li key={item} className="flex items-center gap-2.5">
            <span className="resident-icon-green inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: t.successBg }}><Check className="h-3 w-3" style={{ color: t.success }} strokeWidth={3} /></span>
            <span className="text-sm" style={{ color: t.ink }}>{item}</span>
          </li>
        ))}
      </ul>
    </AgentCard>
  );
}

export function OfficerCard({
  name, role, avatar, online, note, badge,
}: { name: string; role: string; avatar?: string; online?: boolean; note?: ReactNode; badge?: string }) {
  const t = useResidentTheme();
  return (
    <AgentCard>
      <div className="flex items-start gap-3">
        <div className="relative"><Avatar name={name} src={avatar} />{online && <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full" style={{ backgroundColor: t.success, border: `2px solid ${t.card}` }} />}</div>
        <div className="min-w-0"><p className="text-sm font-bold" style={{ color: t.ink }}>{name}</p><p className="text-[13px]" style={{ color: t.inkMuted }}>{role}</p>{badge && <span className="mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ backgroundColor: t.successBg, color: t.success }}>{badge}</span>}</div>
      </div>
      {note && <p className="mt-3 text-[14px] leading-relaxed" style={{ color: t.ink }}>{note}</p>}
    </AgentCard>
  );
}

export function StepList({ steps }: { steps: { title: string; detail?: string }[] }) {
  const t = useResidentTheme();
  return (
    <ol className="space-y-3">
      {steps.map((s, i) => <li key={s.title} className="flex gap-3"><span className="inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full text-[12px] font-bold" style={{ backgroundColor: t.success, color: '#ffffff' }}>{i + 1}</span><div className="min-w-0"><p className="text-sm font-semibold" style={{ color: t.ink }}>{s.title}</p>{s.detail && <p className="text-[13px] leading-snug" style={{ color: t.inkMuted }}>{s.detail}</p>}</div></li>)}
    </ol>
  );
}

export function SuccessCard({ title, subtitle }: { title: string; subtitle?: string }) {
  const t = useResidentTheme();
  return (
    <AgentCard>
      <div className="flex items-center gap-3 py-1">
        <span className="resident-icon-green inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={{ backgroundColor: t.successBg }}><Check className="h-6 w-6" style={{ color: t.success }} strokeWidth={3} /></span>
        <div><p className="text-[15px] font-bold" style={{ color: t.ink }}>{title}</p>{subtitle && <p className="mt-0.5 text-[13px]" style={{ color: t.inkMuted }}>{subtitle}</p>}</div>
      </div>
    </AgentCard>
  );
}

export interface TimelineStep {
  label: string;
  detail?: string;
  state: 'done' | 'current' | 'pending';
}

export function ProgressTimeline({ steps }: { steps: TimelineStep[] }) {
  const t = useResidentTheme();
  return (
    <ol>
      {steps.map((s, i) => {
        const done = s.state === 'done';
        const current = s.state === 'current';
        const label = done ? 'Done' : current ? 'Current' : 'Pending';
        return (
          <li key={s.label} className="flex items-center gap-3 py-3" style={{ borderTop: i === 0 ? 'none' : `1px solid ${t.line}` }}>
            <span className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${done ? 'resident-icon-white' : ''}`} style={{ backgroundColor: done ? t.success : current ? t.successBg : '#fff', border: done ? 'none' : `2px solid ${current ? t.success : t.inkSubtle}` }}>
              {done ? <Check className="h-3 w-3" style={{ color: '#fff' }} strokeWidth={3} /> : current ? <span className="h-2 w-2 rounded-full" style={{ backgroundColor: t.success }} /> : null}
            </span>
            <div className="min-w-0 flex-1"><p className="text-sm font-semibold" style={{ color: current || done ? t.ink : t.inkMuted }}>{s.label}</p>{s.detail && <p className="text-[12px]" style={{ color: t.inkMuted }}>{s.detail}</p>}</div>
            <span className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold" style={{ backgroundColor: done || current ? t.successBg : t.faint, color: done || current ? t.success : t.inkSubtle }}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function ServiceCard({
  name,
  distance,
  tags,
  icon,
  logoSrc,
  logoAlt,
  actionLabel = 'Open',
  actionIcon,
  onView,
}: {
  name: string;
  distance?: string;
  tags?: string;
  icon?: ReactNode;
  logoSrc?: string;
  logoAlt?: string;
  actionLabel?: string;
  actionIcon?: ReactNode;
  onView?: () => void;
}) {
  const t = useResidentTheme();
  return (
    <div className="flex items-center gap-3 rounded-xl bg-white p-3" style={{ border: `1px solid ${t.line}` }}>
      <span className={`inline-flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl p-2 ${logoSrc ? '' : 'resident-icon-green'}`} style={{ backgroundColor: t.successBg, color: t.success }}>
        {logoSrc ? <img src={logoSrc} alt={logoAlt ?? name} className="h-full w-full object-contain" /> : icon ?? <Check className="h-5 w-5" />}
      </span>
      <div className="min-w-0 flex-1"><p className="text-sm font-bold" style={{ color: t.ink }}>{name}</p>{distance && <p className="text-[12px]" style={{ color: t.inkMuted }}>{distance}</p>}{tags && <p className="mt-0.5 text-[12px] leading-snug" style={{ color: t.inkSubtle }}>{tags}</p>}</div>
      <button type="button" onClick={onView} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-[13px] font-semibold shadow-sm" style={{ border: `1px solid ${t.line}`, color: t.success }}>
        {actionLabel}<span className="resident-icon-green">{actionIcon ?? <ExternalLink className="h-3.5 w-3.5" />}</span>
      </button>
    </div>
  );
}

export function DocumentCard({
  name, meta, onDownload,
}: { name: string; meta?: string; onDownload?: () => void }) {
  const t = useResidentTheme();
  return (
    <div className="flex items-center gap-3 rounded-xl bg-white p-3" style={{ border: `1px solid ${t.line}` }}>
      <span className="resident-icon-green inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: t.successBg }}><FileText className="h-5 w-5" style={{ color: t.success }} /></span>
      <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold" style={{ color: t.ink }}>{name}</p>{meta && <p className="text-[12px]" style={{ color: t.inkSubtle }}>{meta}</p>}</div>
      <button type="button" onClick={onDownload} aria-label={`Download ${name}`} className="resident-icon-green inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white shadow-sm" style={{ border: `1px solid ${t.line}` }}><Download className="h-4 w-4" style={{ color: t.success }} /></button>
    </div>
  );
}
