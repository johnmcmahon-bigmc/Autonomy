import {
  type CSSProperties,
  useEffect,
  useRef,
  useState,
} from 'react';
import { BadgeCheck, ExternalLink, X } from 'lucide-react';

const CAMDEN_PRIVACY_URL = 'https://www.camden.gov.uk/data-protection-privacy-and-cookies';
const CAMDEN_OFFICIAL_LOGO_URL = 'https://opendata.camden.gov.uk/api/assets/A9FA5C15-1B2A-471C-AE7A-1C4DAFBBC4F4';

export function CamdenMark({ size = 36, className = '' }: { size?: number; className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-white shadow-sm ${className}`}
      style={{ width: size, height: size } as CSSProperties}
      aria-hidden="true"
    >
      <img src="/brands/camden-mark.svg" alt="" className="h-[72%] w-[72%] object-contain" />
    </span>
  );
}

export function CamdenWordmark({
  height = 30,
  className = '',
}: {
  height?: number;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const width = Math.round(height * (917 / 179));

  if (failed) {
    return (
      <span
        className={`inline-flex shrink-0 items-center gap-2 ${className}`}
        aria-label="Camden"
        style={{ height }}
      >
        <img
          src="/brands/camden-mark.svg"
          alt=""
          aria-hidden="true"
          className="h-full w-auto object-contain"
        />
        <span
          className="font-bold tracking-[-0.045em] text-black"
          style={{ fontSize: Math.round(height * 0.9), lineHeight: 1 }}
        >
          Camden
        </span>
      </span>
    );
  }

  return (
    <img
      src={CAMDEN_OFFICIAL_LOGO_URL}
      alt="Camden"
      width={width}
      height={height}
      loading="eager"
      decoding="sync"
      fetchPriority="high"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`block shrink-0 object-contain ${className}`}
      style={{ width, height, maxWidth: 'none' }}
    />
  );
}

/** Official Camden identity with the service descriptor kept in the product font. */
export function CamdenHousingIdentity() {
  return (
    <span className="inline-flex min-w-0 items-center gap-2 sm:gap-2.5">
      <CamdenWordmark height={30} />
      <span className="hidden h-7 w-px bg-slate-200 sm:block" aria-hidden="true" />
      <span className="truncate text-[15px] font-bold tracking-[-0.02em] text-[#10271e] sm:text-base">
        Housing
      </span>
    </span>
  );
}

export function VerifiedServiceBadge({
  privacyUrl = CAMDEN_PRIVACY_URL,
  label = 'Verified Camden Council service',
  description = 'This is a verified Camden Council service. Camden Council operates this service and is responsible for how your information is used.',
}: {
  privacyUrl?: string;
  label?: string;
  description?: string;
}) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const open = hovered || pinned;

  useEffect(() => {
    if (!pinned) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setPinned(false);
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPinned(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [pinned]);

  return (
    <span
      ref={rootRef}
      className="relative inline-flex shrink-0"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setPinned((value) => !value)}
        onFocus={() => setHovered(true)}
        onBlur={(event) => {
          if (!rootRef.current?.contains(event.relatedTarget as Node | null)) setHovered(false);
        }}
        className="inline-flex h-[21px] w-[21px] items-center justify-center rounded-full bg-[#1d70b8] text-white shadow-[0_1px_3px_rgba(29,112,184,.24)] transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1d70b8]/35 focus-visible:ring-offset-2"
      >
        <BadgeCheck className="h-[15px] w-[15px]" strokeWidth={2.5} aria-hidden="true" />
      </button>

      {open && (
        <span
          role="dialog"
          aria-label="About this verified service"
          className="absolute left-1/2 top-[calc(100%+10px)] z-[90] w-[min(330px,calc(100vw-32px))] -translate-x-1/2 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-[0_18px_50px_rgba(15,23,42,.16)] sm:left-auto sm:right-0 sm:translate-x-0"
        >
          <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-l border-t border-slate-200 bg-white sm:left-auto sm:right-[5px] sm:translate-x-0" aria-hidden="true" />
          <span className="flex items-start gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e8f2fb] text-[#1d70b8]">
              <BadgeCheck className="h-5 w-5" strokeWidth={2.3} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-slate-950">{label}</span>
              <span className="mt-1 block text-[12.5px] leading-relaxed text-slate-600">
                {description}
              </span>
            </span>
            <button
              type="button"
              aria-label="Close verification information"
              onClick={() => {
                setHovered(false);
                setPinned(false);
              }}
              className="-mr-1 -mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </span>
          <a
            href={privacyUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#1d70b8] underline decoration-[#1d70b8]/30 underline-offset-4 hover:decoration-[#1d70b8]"
          >
            How this service uses your data
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </span>
      )}
    </span>
  );
}

export function OrganisationLogo({
  src,
  alt,
  size = 44,
  className = '',
}: {
  src: string;
  alt: string;
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-2 shadow-sm ${className}`}
      style={{ width: size, height: size } as CSSProperties}
    >
      <img src={src} alt={alt} className="h-full w-full object-contain" />
    </span>
  );
}
