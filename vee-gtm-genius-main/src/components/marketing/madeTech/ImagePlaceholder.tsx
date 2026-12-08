import { ImageIcon, PlayCircle } from 'lucide-react';
import { IMAGE_SLOTS, type ImageSlotId } from '@/data/publicServicesSite/imageSlots';
import { cn } from '@/lib/utils';

/**
 * Dashed-border placeholder for images/videos that haven't been produced yet.
 * Renders the slot id, alt text and aspect from the registry so the eventual
 * hand-off (generation prompt + drop-in) is unambiguous. When a real asset
 * lands, swap this component for a plain <img> or <video> — nothing else
 * about the page layout needs to change.
 */
export function ImagePlaceholder({
  slot,
  className,
  showCaption = false,
}: {
  slot: ImageSlotId;
  className?: string;
  showCaption?: boolean;
}) {
  const s = IMAGE_SLOTS[slot];
  const isVideo = s.kind === 'video-still';
  return (
    <figure
      role="img"
      aria-label={s.alt}
      className={cn(
        'relative w-full rounded-2xl border-2 border-dashed border-[#0F766E]/30',
        'bg-gradient-to-br from-[#0F766E]/[0.04] to-[#065F46]/[0.06]',
        'flex flex-col items-center justify-center gap-3 p-6 text-center overflow-hidden',
        className,
      )}
      style={{ aspectRatio: s.aspect.replace('/', ' / ') }}
    >
      <div className="w-14 h-14 rounded-full bg-white/90 border border-[#0F766E]/20 flex items-center justify-center shadow-sm">
        {isVideo ? (
          <PlayCircle className="h-7 w-7 text-[#0F766E]" strokeWidth={1.5} />
        ) : (
          <ImageIcon className="h-6 w-6 text-[#0F766E]" strokeWidth={1.5} />
        )}
      </div>
      <div className="max-w-md">
        <p className="text-xs uppercase tracking-wider font-semibold text-[#0F766E]">
          {isVideo ? 'Video placeholder' : 'Image placeholder'} · {s.id}
        </p>
        <p className="text-sm text-slate-600 mt-1.5 leading-snug">{s.alt}</p>
        {showCaption && (
          <p className="text-xs text-slate-500 mt-2 italic">Caption: {s.section}</p>
        )}
      </div>
    </figure>
  );
}
