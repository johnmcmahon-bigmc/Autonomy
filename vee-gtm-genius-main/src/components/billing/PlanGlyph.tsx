import { useState } from 'react';
import { cn } from '@/lib/utils';
import type { PlanKey } from '@/lib/billing/types';

interface PlanGlyphProps {
  plan: PlanKey;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASS: Record<NonNullable<PlanGlyphProps['size']>, string> = {
  sm: 'h-7 w-7',
  md: 'h-10 w-10',
  lg: 'h-[72px] w-[72px]',
};

const FONT_SIZE: Record<NonNullable<PlanGlyphProps['size']>, string> = {
  sm: 'text-[15px]',
  md: 'text-[22px]',
  lg: 'text-[40px]',
};

const LETTER: Record<PlanKey, string> = { pro: 'P', max: 'N', ultra: 'U' };
const LETTER_TILT: Record<PlanKey, string> = { pro: '0deg', max: '-12deg', ultra: '0deg' };

// Place the actual plan badge PNGs at public/plan-badges/{pro,max,ultra}.png.
// The component tries to load the real image and falls back to the inline
// gradient letter if the file is missing.
export function PlanGlyph({ plan, size = 'md', className }: PlanGlyphProps) {
  const [imgError, setImgError] = useState(false);

  if (!imgError) {
    return (
      <img
        src={`/plan-badges/${plan}.png`}
        alt={`Vee ${plan} plan`}
        className={cn(SIZE_CLASS[size], 'object-contain shrink-0', className)}
        onError={() => setImgError(true)}
      />
    );
  }

  // Fallback: inline glass-orb with gradient letter
  return (
    <div
      role="img"
      aria-label={`Vee ${plan} plan`}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center rounded-full',
        'bg-gradient-to-br from-[#F5F3FF] via-[#FFFFFF] to-[#E1DBFF]',
        'shadow-[0_6px_22px_-6px_rgba(89,76,232,0.28),inset_0_1px_0_rgba(255,255,255,0.85)]',
        'ring-1 ring-inset ring-white/70',
        SIZE_CLASS[size],
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          'font-extrabold tracking-tight bg-clip-text text-transparent',
          'bg-gradient-to-br from-[#3F35B7] via-[#7E70F1] to-[#B8A8FF]',
          FONT_SIZE[size],
        )}
        style={{ transform: `rotate(${LETTER_TILT[plan]})`, lineHeight: 1 }}
      >
        {LETTER[plan]}
      </span>
    </div>
  );
}
