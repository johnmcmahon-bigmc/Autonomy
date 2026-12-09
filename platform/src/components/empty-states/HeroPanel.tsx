import { ReactNode } from 'react';
import { Wand2 } from '@/components/icons/ds';
import { cn } from '@/lib/utils';

interface HeroPanelProps {
  pillLabel?: string;
  pillIcon?: ReactNode;
  title: ReactNode;
  description: string;
  primaryCta?: ReactNode;
  secondaryCta?: ReactNode;
  body?: ReactNode;
  illustrationSrc: string;
  illustrationAlt: string;
  className?: string;
}

export function HeroPanel({
  pillLabel = 'Get started',
  pillIcon,
  title,
  description,
  primaryCta,
  secondaryCta,
  body,
  illustrationSrc,
  illustrationAlt,
  className,
}: HeroPanelProps) {
  return (
    <section
      className={cn(
        'relative overflow-hidden rounded-[24px] border border-[#E1DBFF] bg-gradient-to-br from-white via-[#F8F8FF] to-[#EFEAFF] px-6 sm:px-8 lg:px-10 py-4 sm:py-5 lg:py-6',
        'shadow-[0_4px_24px_rgba(89,76,232,0.08)]',
        className,
      )}
    >
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] gap-6 items-center">
        <div className="space-y-5 max-w-xl relative z-10">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 border border-[#E1DBFF] text-xs font-semibold text-[#594CE8] shadow-sm">
            {pillIcon ?? <Wand2 className="h-3.5 w-3.5" />}
            {pillLabel}
          </span>
          <h2 className="text-[28px] sm:text-[34px] lg:text-[40px] font-extrabold leading-[1.1] tracking-tight text-foreground">
            {title}
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground max-w-md">
            {description}
          </p>
          {body}
          {(primaryCta || secondaryCta) && (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {primaryCta}
              {secondaryCta}
            </div>
          )}
        </div>
        <div className="hidden lg:flex justify-end items-center">
          <img
            src={illustrationSrc}
            alt={illustrationAlt}
            className="w-full max-w-[420px] h-auto select-none pointer-events-none"
            draggable={false}
          />
        </div>
      </div>
    </section>
  );
}
