/**
 * Resident Experience — identity & tenancy verification
 * ------------------------------------------------------------------
 * Before an autonomous service can act for someone (book an inspection, raise
 * a case, make a payment) it must know WHO it is talking to and, for
 * place-based services, WHERE they live. These in-conversation components cover
 * that assurance step:
 *
 *   • SecuredNote          — the "secured by …" trust line
 *   • IdentityCheckCard    — a biometric / secure sign-in step, in-chat
 *   • AddressConfirmCard   — confirm the tenancy / address on record
 *
 * All are theme-aware and trauma-informed (calm, explains WHY, easy opt-outs).
 */
import { type ReactNode } from 'react';
import { Lock, Check, MapPin } from '@/components/icons/ds';
import { useResidentTheme } from './ThemeContext';
import { AgentCard } from './cards';
import { PrimaryButton } from './primitives';

/** Small "secured by …" reassurance line. */
export function SecuredNote({ label = 'Secured verification' }: { label?: string }) {
  const t = useResidentTheme();
  return (
    <div className="mt-3 flex items-center justify-center gap-1.5">
      <Lock className="h-3 w-3" style={{ color: t.inkSubtle }} />
      <span className="text-[11px]" style={{ color: t.inkSubtle }}>{label}</span>
    </div>
  );
}

/** Face-ID-style scan glyph — inline so it tints to the theme. */
function BiometricRing({ verified }: { verified?: boolean }) {
  const t = useResidentTheme();
  const ring = verified ? t.success : t.accent;
  return (
    <span
      className="relative inline-flex items-center justify-center rounded-full"
      style={{ width: 96, height: 96, backgroundColor: verified ? t.successBg : t.faint }}
    >
      {!verified && (
        <span
          className="absolute inset-0 rounded-full animate-ping"
          style={{ border: `2px solid ${ring}`, opacity: 0.35 }}
        />
      )}
      {verified ? (
        <Check className="h-10 w-10" style={{ color: ring }} strokeWidth={3} />
      ) : (
        // face-scan brackets + face
        <svg width="52" height="52" viewBox="0 0 52 52" fill="none" aria-hidden="true">
          <g stroke={ring} strokeWidth="2.4" strokeLinecap="round">
            <path d="M6 16V10a4 4 0 0 1 4-4h6" />
            <path d="M46 16V10a4 4 0 0 0-4-4h-6" />
            <path d="M6 36v6a4 4 0 0 0 4 4h6" />
            <path d="M46 36v6a4 4 0 0 1-4 4h-6" />
          </g>
          <g stroke={ring} strokeWidth="2.4" strokeLinecap="round">
            <path d="M20 22v3" />
            <path d="M32 22v3" />
            <path d="M22 34c1.6 1.4 6.4 1.4 8 0" />
          </g>
        </svg>
      )}
    </span>
  );
}

/**
 * In-chat identity check. Renders the "confirm it's you" step as a card the
 * assistant sends, rather than throwing the resident out to a separate screen.
 * `status` drives the visual: prompt → verifying → verified.
 */
export function IdentityCheckCard({
  title = "Let's confirm it's you",
  reason = 'A quick, secure check keeps your details safe before I make any changes.',
  method = 'Face ID',
  alternateLabel = 'Use fingerprint instead',
  securedBy = 'Secured verification',
  status = 'prompt',
  onVerify,
  onAlternate,
}: {
  title?: string;
  reason?: string;
  method?: string;
  alternateLabel?: string;
  securedBy?: string;
  status?: 'prompt' | 'verifying' | 'verified';
  onVerify?: () => void;
  onAlternate?: () => void;
}) {
  const t = useResidentTheme();
  const verified = status === 'verified';
  return (
    <AgentCard>
      <div className="flex flex-col items-center text-center">
        <BiometricRing verified={verified} />
        <p className="mt-4 text-[15px] font-bold" style={{ color: t.ink }}>
          {verified ? "Thanks — you're verified" : title}
        </p>
        <p className="mt-1 text-[13px] leading-relaxed max-w-xs" style={{ color: t.inkMuted }}>
          {verified ? 'I can now help with your tenancy securely.' : reason}
        </p>

        {!verified && (
          <div className="mt-4 w-full space-y-2">
            <PrimaryButton icon={<Lock className="h-4 w-4" />} onClick={onVerify}>
              {status === 'verifying' ? 'Verifying…' : `Verify with ${method}`}
            </PrimaryButton>
            {onAlternate && (
              <button
                type="button"
                onClick={onAlternate}
                className="w-full py-2 text-[13px] font-medium"
                style={{ color: t.link }}
              >
                {alternateLabel}
              </button>
            )}
          </div>
        )}

        {!verified && <SecuredNote label={securedBy} />}
      </div>
    </AgentCard>
  );
}

/**
 * Confirm the tenancy / address on record — the "where do you live" half of
 * establishing that the person is who the service can act for.
 */
export function AddressConfirmCard({
  name,
  address,
  tenancyRef,
  onConfirm,
  onDeny,
  confirmed,
  extra,
}: {
  name?: string;
  address: string;
  tenancyRef?: string;
  onConfirm?: () => void;
  onDeny?: () => void;
  confirmed?: boolean;
  extra?: ReactNode;
}) {
  const t = useResidentTheme();
  return (
    <AgentCard>
      <p className="text-[15px] font-bold" style={{ color: t.ink }}>
        {confirmed ? 'Address confirmed' : 'Is this still your address?'}
      </p>
      {name && <p className="mt-0.5 text-[13px]" style={{ color: t.inkMuted }}>For {name}</p>}

      <div
        className="mt-3 flex items-start gap-3 rounded-ds-12 p-3"
        style={{ backgroundColor: t.cardSunken, border: `1px solid ${t.line}` }}
      >
        <span
          className="shrink-0 inline-flex items-center justify-center rounded-ds-8"
          style={{ width: 38, height: 38, backgroundColor: t.card, color: t.link, border: `1px solid ${t.line}` }}
        >
          <MapPin className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-snug" style={{ color: t.ink }}>{address}</p>
          {tenancyRef && <p className="text-[12px]" style={{ color: t.inkSubtle }}>Tenancy {tenancyRef}</p>}
        </div>
        {confirmed && (
          <span className="ml-auto shrink-0 inline-flex items-center justify-center rounded-full"
            style={{ width: 22, height: 22, backgroundColor: t.success }}>
            <Check className="h-3.5 w-3.5" style={{ color: '#ffffff' }} strokeWidth={3} />
          </span>
        )}
      </div>

      {extra}

      {!confirmed && (
        <div className="mt-3 space-y-2">
          <PrimaryButton icon={<Check className="h-4 w-4" />} onClick={onConfirm}>
            Yes, that's my address
          </PrimaryButton>
          <button
            type="button"
            onClick={onDeny}
            className="w-full py-2 text-[13px] font-medium"
            style={{ color: t.link }}
          >
            No, I live somewhere else
          </button>
        </div>
      )}
    </AgentCard>
  );
}
