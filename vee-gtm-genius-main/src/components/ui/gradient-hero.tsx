import * as React from 'react';
import { cn } from '@/lib/utils';
import { HERO_GRADIENT, HERO_RADIAL } from '@/components/chat/chatCardUtils';

// Shared visual primitive used on My Agents, My Chats, GTM HQ, and the GTM HQ
// pillar pages. Supports two variants: the original deep-purple gradient
// ("dark"), and the AgentStore-style soft violet on white ("light") used
// across GTM HQ. The variant propagates via context so HeroBadge and helper
// styles can adapt without each callsite repeating themselves.

export type HeroVariant = 'dark' | 'light';

const HeroVariantContext = React.createContext<HeroVariant>('dark');

export function useHeroVariant(): HeroVariant {
  return React.useContext(HeroVariantContext);
}

export type HeroBadgeTone =
  | 'healthy'
  | 'needs_review'
  | 'stale'
  | 'missing'
  | 'neutral'
  | 'auto'
  | 'notify'
  | 'approve';

const TONE_DOT_DARK: Record<HeroBadgeTone, string> = {
  healthy: 'bg-[#52c49d]',
  needs_review: 'bg-[#f0a04d]',
  stale: 'bg-[#f0a04d]',
  missing: 'bg-rose-400',
  neutral: 'bg-white/40',
  auto: 'bg-[#52c49d]',
  notify: 'bg-[#594CE8]',
  approve: 'bg-[#f0a04d]',
};

const TONE_DOT_LIGHT: Record<HeroBadgeTone, string> = {
  healthy: 'bg-[#16a973]',
  needs_review: 'bg-[#d18130]',
  stale: 'bg-[#d18130]',
  missing: 'bg-rose-500',
  neutral: 'bg-[#918EB1]',
  auto: 'bg-[#16a973]',
  notify: 'bg-[#594CE8]',
  approve: 'bg-[#d18130]',
};

interface HeroBadgeProps {
  tone?: HeroBadgeTone;
  icon?: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  className?: string;
}

export function HeroBadge({ tone, icon: Icon, children, className }: HeroBadgeProps) {
  const variant = useHeroVariant();
  const isLight = variant === 'light';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium',
        isLight
          ? 'bg-white shadow-[0_2px_8px_rgba(0,0,0,0.10)] text-[#46446C]'
          : 'bg-white/15 backdrop-blur-sm text-white',
        className,
      )}
    >
      {tone && (
        <span
          className={cn(
            'h-1.5 w-1.5 rounded-full',
            isLight ? TONE_DOT_LIGHT[tone] : TONE_DOT_DARK[tone],
          )}
        />
      )}
      {Icon && <Icon className="h-3 w-3" />}
      {children}
    </span>
  );
}

// Shared className strings for hero action buttons in the light variant.
// Pages put these on plain <button>s or shadcn <Button asChild> wrappers so
// every GTM HQ hero has the same primary/secondary treatment.
export const HERO_LIGHT_PRIMARY =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold text-white hover:text-white transition-[background-color,color,transform,box-shadow] duration-ds-xs ease-ds-standard active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 ds-liquid-glass-primary px-4 h-9 shrink-0';
export const HERO_LIGHT_SECONDARY =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-[600] text-corp-violet-dark3 hover:text-white transition-[background-color,color,transform,box-shadow] duration-ds-xs ease-ds-standard active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 ds-liquid-glass-btn px-4 h-9 shrink-0';
export const HERO_LIGHT_GHOST =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-[600] text-[#594CE8] transition-[background-color,color,transform,box-shadow] duration-ds-xs ease-ds-standard active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-[#F5F3FF] px-3 h-9 shrink-0';

export interface HeroMetric {
  label: string;
  value: string;
}

interface GradientHeroProps {
  /** Visual variant. 'dark' keeps the original deep-purple gradient; 'light'
   * uses the AgentStore-style soft violet on white. */
  variant?: HeroVariant;
  /** Small uppercase label above the title (e.g. "GTM HQ · ICP"). */
  eyebrow?: string;
  /** 40px extrabold heading. */
  title: React.ReactNode;
  titleClampLines?: 1 | 2 | 3;
  /** Optional 14px supporting description. */
  description?: React.ReactNode | null;
  descriptionClampLines?: 1 | 2 | 3;
  /** Glass chips below the description. Use <HeroBadge> for the canonical style. */
  badges?: React.ReactNode;
  /** Optional action buttons rendered below the badges (e.g. Primary + Secondary CTA). */
  actions?: React.ReactNode;
  /** 2–5 metrics rendered in a bottom row separated by a top border. */
  metrics?: HeroMetric[];
  /** 'row' (default) renders metrics inline with a top border separator;
   * 'cards' renders each metric in its own glass card. */
  metricsVariant?: 'row' | 'cards';
  /** Optional cover image masked into the right side (lg+). */
  imageUrl?: string | null;
  /** Right-side imagery slot (e.g. IntegrationConstellation). Hidden on small screens. */
  rightSlot?: React.ReactNode;
  /** Top-right slot (e.g. "Change pinned" picker). Stops click propagation. */
  trailing?: React.ReactNode;
  /** Override min-height. Default `min-h-[260px]`. */
  minHeight?: string;
  /** Renders as a button when set; otherwise a section. */
  onClick?: () => void;
  ariaLabel?: string;
  className?: string;
}

function HeroMetricCell({ label, value }: HeroMetric) {
  const variant = useHeroVariant();
  const isLight = variant === 'light';
  return (
    <div className="min-w-0">
      <p
        className={cn(
          'text-[8px] sm:text-[10px] font-semibold uppercase tracking-[0.12em]',
          isLight ? 'text-[#676597]' : 'text-white/70',
        )}
      >
        {label}
      </p>
      <p
        className={cn(
          'text-xl sm:text-3xl font-bold mt-1 sm:mt-1.5 truncate',
          isLight ? 'text-foreground' : 'text-white',
        )}
      >
        {value}
      </p>
    </div>
  );
}

export function GradientHero({
  variant = 'dark',
  eyebrow,
  title,
  titleClampLines,
  description,
  descriptionClampLines,
  badges,
  actions,
  metrics,
  metricsVariant = 'row',
  imageUrl,
  rightSlot,
  trailing,
  minHeight = 'min-h-[260px]',
  onClick,
  ariaLabel,
  className,
}: GradientHeroProps) {
  const interactive = !!onClick;
  const hasImage = !!imageUrl;
  const hasMetrics = metrics && metrics.length > 0;
  const isLight = variant === 'light';
  const titleClamp =
    titleClampLines === 1 ? 'line-clamp-1' : titleClampLines === 2 ? 'line-clamp-2' : titleClampLines === 3 ? 'line-clamp-3' : '';
  const descriptionClamp =
    descriptionClampLines === 1
      ? 'line-clamp-1'
      : descriptionClampLines === 2
        ? 'line-clamp-2'
        : descriptionClampLines === 3
          ? 'line-clamp-3'
          : '';

  const inner = (
    <>
      {isLight ? (
        <>
          <div
            className="absolute inset-0 bg-gradient-to-br from-white via-[#F8F8FF] to-[#EFEAFF]"
            aria-hidden="true"
          />
          <div
            className="absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#594CE8]/10 blur-3xl pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="absolute -bottom-32 right-1/3 w-80 h-80 rounded-full bg-[#E1DBFF]/40 blur-3xl pointer-events-none"
            aria-hidden="true"
          />
        </>
      ) : (
        <>
          <div className="absolute inset-0" style={{ background: HERO_GRADIENT }} aria-hidden="true" />
          <div
            className="absolute inset-y-0 right-0 w-[55%] opacity-90"
            style={{ background: HERO_RADIAL }}
            aria-hidden="true"
          />
          <div
            className={cn(
              'absolute inset-y-0 right-0 w-[55%] opacity-30 pointer-events-none',
              hasImage && 'lg:hidden',
            )}
            style={{
              backgroundImage:
                'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.45) 1px, transparent 0)',
              backgroundSize: '14px 14px',
            }}
            aria-hidden="true"
          />
        </>
      )}

      {hasImage && !isLight && (
        <>
          <img
            src={imageUrl ?? undefined}
            alt=""
            className="absolute inset-y-0 right-0 w-[60%] h-full object-cover opacity-90 hidden lg:block"
            style={{
              WebkitMaskImage:
                'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.4) 18%, rgba(0,0,0,0.85) 38%, #000 60%)',
              maskImage:
                'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.4) 18%, rgba(0,0,0,0.85) 38%, #000 60%)',
            }}
            aria-hidden="true"
          />
          <div
            className="absolute inset-y-0 right-0 w-[60%] pointer-events-none hidden lg:block"
            style={{
              background:
                'linear-gradient(to right, rgba(45,27,110,0.55) 0%, rgba(65,51,176,0.18) 35%, rgba(89,76,232,0) 65%)',
            }}
            aria-hidden="true"
          />
        </>
      )}

      <div className="relative z-10 flex-1 flex flex-col justify-between p-7 sm:p-9">
        {eyebrow && (
          <div className="flex items-center gap-2">
            <span
              className={cn(
                'ds-eyebrow tracking-[0.14em]',
                isLight ? 'text-[#594CE8]' : 'text-white/85',
              )}
            >
              {eyebrow}
            </span>
          </div>
        )}

        <div className="space-y-3 mt-6 sm:mt-8 max-w-2xl">
          <h2
            className={cn(
              'text-3xl sm:text-[40px] font-extrabold tracking-tight leading-[1.05]',
              isLight ? 'text-foreground' : 'text-white',
              titleClamp,
            )}
          >
            {title}
          </h2>
          {description && (
            // Description text:
            //   light variant → muted-foreground (per design system),
            //   dark variant  → solid white. The previous text-white/85 let the
            //   cover image / radial gradient bleed through, which can read as
            //   a coloured (green/teal) tint when the image has saturated areas.
            <p
              className={cn(
                'text-sm leading-relaxed max-w-xl',
                isLight ? 'text-muted-foreground' : 'text-white',
                descriptionClamp,
              )}
            >
              {description}
            </p>
          )}
          {badges && <div className="flex items-center gap-2 pt-1 flex-wrap">{badges}</div>}
          {actions && <div className="flex items-center gap-2 pt-3 flex-wrap">{actions}</div>}
        </div>

        {hasMetrics && metricsVariant === 'row' && (
          <div
            className={cn(
              'grid gap-6 sm:gap-8 pt-6 mt-6 border-t',
              isLight ? 'border-[#E1DBFF]/70' : 'border-white/15',
              metrics!.length === 2 && 'grid-cols-2',
              metrics!.length === 3 && 'grid-cols-3',
              metrics!.length === 4 && 'grid-cols-2 sm:grid-cols-4',
              metrics!.length === 5 && 'grid-cols-2 sm:grid-cols-5',
            )}
          >
            {metrics!.map((m) => (
              <HeroMetricCell key={m.label} label={m.label} value={m.value} />
            ))}
          </div>
        )}

        {hasMetrics && metricsVariant === 'cards' && (
          <div
            className={cn(
              'grid gap-3 sm:gap-4 pt-6 mt-6',
              metrics!.length === 2 && 'grid-cols-2',
              metrics!.length === 3 && 'grid-cols-3',
              metrics!.length === 4 && 'grid-cols-2 sm:grid-cols-4',
              metrics!.length === 5 && 'grid-cols-2 sm:grid-cols-5',
            )}
          >
            {metrics!.map((m) => (
              <div
                key={m.label}
                className={cn(
                  'rounded-ds-12 p-4',
                  isLight
                    ? 'border border-[#E1DBFF] bg-white/80 shadow-[0_1px_4px_rgba(89,76,232,0.06)]'
                    : 'border border-white/15 bg-white/[0.04] backdrop-blur-sm',
                )}
              >
                <p
                  className={cn(
                    'text-[8px] sm:text-[10px] font-semibold uppercase tracking-[0.12em]',
                    isLight ? 'text-[#676597]' : 'text-white/70',
                  )}
                >
                  {m.label}
                </p>
                <p
                  className={cn(
                    'text-xl sm:text-3xl font-bold mt-1 sm:mt-1.5 truncate',
                    isLight ? 'text-foreground' : 'text-white',
                  )}
                >
                  {m.value}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {rightSlot && (
        <div className="hidden lg:flex relative w-[300px] xl:w-[360px] shrink-0 items-center justify-center pointer-events-none">
          {rightSlot}
        </div>
      )}

      {trailing && (
        <div
          className="absolute top-5 right-5 z-20 flex items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          {trailing}
        </div>
      )}
    </>
  );

  const sharedClassName = cn(
    'group relative w-full text-left overflow-hidden flex',
    isLight
      ? 'rounded-[24px] border border-[#E1DBFF] shadow-[0_4px_24px_rgba(89,76,232,0.08)]'
      : 'rounded-ds-16 border border-white/10 shadow-card',
    interactive &&
      (isLight
        ? 'transition-[transform,box-shadow] duration-ds-sm ease-ds-standard hover:shadow-[0_10px_30px_rgba(89,76,232,0.16)] hover:-translate-y-0.5'
        : 'transition-[transform,box-shadow] duration-ds-sm ease-ds-standard hover:shadow-card-lg hover:-translate-y-0.5'),
    minHeight,
    className,
  );

  const content = (
    <HeroVariantContext.Provider value={variant}>{inner}</HeroVariantContext.Provider>
  );

  if (interactive) {
    return (
      <button type="button" onClick={onClick} aria-label={ariaLabel} className={sharedClassName}>
        {content}
      </button>
    );
  }

  return (
    <section aria-label={ariaLabel} className={sharedClassName}>
      {content}
    </section>
  );
}
