/**
 * Resident Experience — primitives
 * Small reusable building blocks. All colours come from the active theme.
 */
import { type ReactNode, useRef } from 'react';
import { Check, ChevronRight } from '@/components/icons/ds';
import { type ResidentTone } from './theme';
import { useResidentTheme } from './ThemeContext';

function SendGlyph({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3.4 20.4 21 12 3.4 3.6 3.39 10.13 15 12 3.39 13.87Z" fill="currentColor" />
    </svg>
  );
}

function AttachmentGlyph({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m20.5 11.5-8.9 8.9a6 6 0 0 1-8.5-8.5l9.6-9.6a4 4 0 0 1 5.7 5.7l-9.6 9.6a2 2 0 1 1-2.8-2.8l8.9-8.9" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function VerifiedBadge({ size = 16 }: { size?: number }) {
  const t = useResidentTheme();
  return (
    <span aria-label="Verified secure service" className="inline-flex shrink-0 items-center justify-center rounded-full" style={{ width: size, height: size, backgroundColor: t.success }}>
      <Check style={{ width: size * 0.7, height: size * 0.7, color: '#ffffff' }} strokeWidth={3} />
    </span>
  );
}

export function Avatar({ name, src, size = 44 }: { name: string; src?: string; size?: number }) {
  const t = useResidentTheme();
  const initials = name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  return (
    <span className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold" style={{ width: size, height: size, backgroundColor: t.successBg, color: t.success, fontSize: size * 0.36 }}>
      {src ? <img src={src} alt={name} className="h-full w-full object-cover" /> : initials}
    </span>
  );
}

export function StatusPill({ children, tone = 'default' }: { children: ReactNode; tone?: ResidentTone }) {
  const t = useResidentTheme();
  const map: Record<ResidentTone, { bg: string; fg: string }> = {
    default: { bg: t.successBg, fg: t.success },
    success: { bg: t.successBg, fg: t.success },
    info: { bg: t.infoBg, fg: t.info },
    warning: { bg: t.warningBg, fg: t.warning },
  };
  const c = map[tone];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold" style={{ backgroundColor: c.bg, color: c.fg }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: c.fg }} />
      {children}
    </span>
  );
}

export function PrimaryButton({
  children, icon, onClick, disabled = false,
}: { children: ReactNode; icon?: ReactNode; onClick?: () => void; disabled?: boolean }) {
  const t = useResidentTheme();
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-opacity hover:opacity-90 active:opacity-80 disabled:cursor-not-allowed disabled:opacity-45" style={{ backgroundColor: t.accent, color: '#ffffff' }}>
      {icon}
      {children}
    </button>
  );
}

export function CtaRow({
  children, icon, onClick,
}: { children: ReactNode; icon?: ReactNode; onClick?: () => void }) {
  const t = useResidentTheme();
  return (
    <button type="button" onClick={onClick} className="inline-flex w-full items-center gap-3 rounded-xl border bg-white px-3.5 py-3 text-left text-sm font-semibold transition-shadow hover:shadow-sm" style={{ borderColor: t.line, color: t.ink }}>
      {icon && <span style={{ color: t.success }} className="resident-icon-green shrink-0">{icon}</span>}
      <span className="min-w-0 flex-1">{children}</span>
      <span className="resident-icon-green"><ChevronRight className="h-4 w-4 shrink-0" style={{ color: t.success }} /></span>
    </button>
  );
}

export function InfoRow({
  icon, label, detail,
}: { icon: ReactNode; label: ReactNode; detail?: ReactNode }) {
  const t = useResidentTheme();
  return (
    <div className="flex items-start gap-3">
      <span className="resident-icon-green mt-0.5 shrink-0" style={{ color: t.success }}>{icon}</span>
      <div className="min-w-0">
        <p className="text-sm font-semibold leading-snug" style={{ color: t.ink }}>{label}</p>
        {detail && <p className="text-[13px] leading-snug" style={{ color: t.inkMuted }}>{detail}</p>}
      </div>
    </div>
  );
}

export function DayDivider({ label = 'Today' }: { label?: string }) {
  const t = useResidentTheme();
  return (
    <div className="flex justify-center py-1">
      <span className="rounded-full px-3 py-1 text-[11px] font-medium" style={{ backgroundColor: t.faint, color: t.onSurfaceMuted }}>{label}</span>
    </div>
  );
}

export function TypingIndicator() {
  const t = useResidentTheme();
  return (
    <div className="inline-flex items-center gap-1 rounded-2xl px-4 py-3" style={{ backgroundColor: t.agentBubble, boxShadow: t.shadowCard }} aria-label="Assistant is typing">
      {[0, 1, 2].map((i) => <span key={i} className="h-2 w-2 animate-bounce rounded-full" style={{ backgroundColor: t.success, animationDelay: `${i * 0.15}s` }} />)}
    </div>
  );
}

export function Composer({
  value,
  onChange,
  onSend,
  onAttach,
  placeholder = 'Ask a question…',
  disabled = false,
  accept = 'image/*,.pdf,.doc,.docx',
}: {
  value: string;
  onChange: (v: string) => void;
  onSend?: () => void;
  onAttach?: (file: File) => void;
  placeholder?: string;
  disabled?: boolean;
  accept?: string;
}) {
  const t = useResidentTheme();
  const inputRef = useRef<HTMLInputElement>(null);
  const canSend = !disabled && value.trim().length > 0;

  return (
    <div className="flex items-center gap-2">
      <div className="flex min-w-0 flex-1 items-center rounded-full bg-white px-2 shadow-sm" style={{ border: `1px solid ${t.line}` }}>
        {onAttach && (
          <>
            <input
              ref={inputRef}
              type="file"
              accept={accept}
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onAttach(file);
                event.currentTarget.value = '';
              }}
            />
            <button type="button" disabled={disabled} onClick={() => inputRef.current?.click()} aria-label="Attach a file" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full disabled:opacity-40" style={{ color: t.success }}>
              <AttachmentGlyph className="h-4 w-4" />
            </button>
          </>
        )}
        <input
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && canSend) onSend?.(); }}
          placeholder={placeholder}
          className="min-w-0 flex-1 bg-transparent py-3 text-sm focus:outline-none disabled:cursor-not-allowed"
          style={{ color: t.ink }}
        />
      </div>
      <button type="button" onClick={onSend} disabled={!canSend} aria-label="Send" className="resident-send inline-flex shrink-0 items-center justify-center rounded-full shadow-sm transition-opacity disabled:opacity-35" style={{ width: 46, height: 46, backgroundColor: 'var(--r-accent)', color: '#ffffff' }}>
        <SendGlyph className="h-5 w-5" />
      </button>
    </div>
  );
}
