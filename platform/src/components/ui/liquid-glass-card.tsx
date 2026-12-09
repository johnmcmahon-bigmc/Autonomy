import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Liquid-glass surface for premium settings sections.
 *
 * Implements the exact treatment specified in the Workspace Defaults PRD
 * (§3.1): a high-saturation backdrop blur, a soft top-left → bottom-right
 * white gradient, a tight tiered drop shadow, and inset highlights on
 * the top-left + a subtle counter-highlight on the bottom-right to give
 * the surface a beveled glassy feel. Border is a translucent white so
 * the saturation underneath bleeds through.
 *
 * The page background underneath this card MUST have enough contrast
 * for the glass to render — pure white pages will look flat. Render it
 * over the app's ambient lavender gradient for the intended effect.
 */
export const LiquidGlassCard = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, style, ...props }, ref) => {
  return (
    <div
      ref={ref}
      className={cn('rounded-ds-12 overflow-hidden', className)}
      style={{
        // Spec verbatim from PRD §3.1 — keep these values in sync if the
        // design system tweaks the glass treatment.
        backdropFilter: 'blur(28px) saturate(180%)',
        WebkitBackdropFilter: 'blur(28px) saturate(180%)',
        background:
          'linear-gradient(135deg, rgba(255, 255, 255, 0.78), rgba(255, 255, 255, 0.42))',
        boxShadow:
          'rgba(0, 0, 0, 0.07) 0px 24px 48px -20px, ' +
          'rgba(0, 0, 0, 0.05) 0px 8px 18px -12px, ' +
          'rgba(255, 255, 255, 0.92) 1px 1px 0 inset, ' +
          'rgba(255, 255, 255, 0.22) -1px -1px 0 inset',
        border: '1px solid rgba(255, 255, 255, 0.6)',
        ...style,
      }}
      {...props}
    />
  );
});
LiquidGlassCard.displayName = 'LiquidGlassCard';

interface LiquidGlassSectionProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  description?: string;
}

/**
 * Section title rendered ABOVE the glass card, not inside it.
 *
 * Per the Settings UI Standardisation PRD §4 the H2 reads
 * `text-base font-semibold text-foreground`. We previously rendered it
 * inside the card body, which made the heading + chrome compete for
 * attention and crowded the first row of controls. Sliding the heading
 * out — same font + colour, just sat above the card with a small gap —
 * lets each card present a clean rounded surface while the heading
 * still anchors the section in the page flow.
 *
 * Outer wrapper is a flex column with a 12px gap so the heading and
 * its card sit as one visual unit; the parent's `space-y-6` then
 * provides the breathing room between sections.
 */
export const LiquidGlassSection = React.forwardRef<
  HTMLDivElement,
  LiquidGlassSectionProps
>(({ title, description, className, children, ...props }, ref) => {
  return (
    <div ref={ref} className={cn('flex flex-col gap-3', className)} {...props}>
      <div className="px-1">
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        {description && (
          <p className="text-[13px] text-muted-foreground mt-1 leading-relaxed">
            {description}
          </p>
        )}
      </div>
      <LiquidGlassCard className="flex flex-col">{children}</LiquidGlassCard>
    </div>
  );
});
LiquidGlassSection.displayName = 'LiquidGlassSection';

interface SettingRowProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Bold label (max 60% of the row width per PRD §3.2). */
  title: string;
  /** Optional muted descriptor sitting under the title. */
  description?: string;
  /** Right-column slot — typically a BrandSelect or a toggle. */
  control?: React.ReactNode;
  /** Suppresses the bottom divider. Set on the last row of a section. */
  isLast?: boolean;
}

/**
 * One setting row inside a `LiquidGlassSection`. Two-column layout per
 * PRD §3.2: left column ≤60% with title + description, right column
 * carries the interactive control. Subtle bottom divider, gentle hover
 * tint that respects the glass surface.
 */
export const SettingRow = React.forwardRef<HTMLDivElement, SettingRowProps>(
  ({ title, description, control, isLast, className, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'flex items-center gap-6 px-5 py-4 transition-colors',
          'hover:bg-white/40',
          !isLast && 'border-b border-white/40',
          className,
        )}
        {...props}
      >
        <div className="flex-1 min-w-0 max-w-[60%]">
          <p className="text-sm font-medium text-foreground leading-tight">{title}</p>
          {description && (
            <p className="text-[12px] text-muted-foreground mt-1 leading-relaxed">
              {description}
            </p>
          )}
        </div>
        <div className="flex-1 min-w-0 flex justify-end">
          {control}
        </div>
      </div>
    );
  },
);
SettingRow.displayName = 'SettingRow';
