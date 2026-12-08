import { cn } from '@/lib/utils';

// Numbered section heading used across the GTM HQ overview. Renders a small
// purple circle with the section index next to the uppercase title (matching
// the reference design's "1 GTM STRATEGY PACK", "2 RECOMMENDED ACTIONS"...).

interface SectionHeadingProps {
  index: number;
  title: string;
  /** Optional pill on the right (e.g. count or status). */
  trailing?: React.ReactNode;
  className?: string;
}

export function SectionHeading({ index, title, trailing, className }: SectionHeadingProps) {
  return (
    <div className={cn('flex items-center justify-between gap-3 mb-3', className)}>
      <div className="flex items-center gap-2">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-corp-violet-light text-corp-accent text-[10px] font-bold">
          {index}
        </span>
        <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-corp-violet-black">
          {title}
        </h3>
        {trailing && <div className="ml-1">{trailing}</div>}
      </div>
    </div>
  );
}
