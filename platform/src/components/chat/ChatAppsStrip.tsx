import { getIntegrationIcon } from '@/lib/integrationIcons';
import { cn } from '@/lib/utils';

interface ChatAppsStripProps {
  apps: string[] | null | undefined;
  /** Cap on icons rendered before the "+N" overflow chip kicks in. */
  max?: number;
  /** Tone — light renders white-on-dark for the hero gradient. */
  tone?: 'default' | 'light';
  /** Pixel size of each icon. Default suits card rows; hero passes 18. */
  size?: number;
  className?: string;
}

/**
 * Inline strip of integration icons for a chat thread, sourced from
 * `workspace_sessions.apps_used`. Renders nothing when the array is empty
 * so older sessions (pre-migration) don't reserve dead space.
 */
export function ChatAppsStrip({
  apps,
  max = 4,
  tone = 'default',
  size = 16,
  className,
}: ChatAppsStripProps) {
  if (!apps || apps.length === 0) return null;
  const visible = apps.slice(0, max);
  const overflow = apps.length - visible.length;

  const chipBase =
    tone === 'light'
      ? 'bg-white/20 text-white border-white/15'
      : 'bg-card/70 text-muted-foreground border-border/40';

  return (
    <div className={cn('flex items-center gap-1', className)}>
      {visible.map((name) => (
        <img
          key={name}
          src={getIntegrationIcon(name)}
          alt={name}
          title={name}
          className="object-contain rounded-sm"
          style={{ width: size, height: size }}
          loading="lazy"
        />
      ))}
      {overflow > 0 && (
        <span
          className={cn(
            'inline-flex items-center justify-center rounded-full border px-1.5 text-[10px] font-medium leading-none',
            chipBase,
          )}
          style={{ height: size }}
        >
          +{overflow}
        </span>
      )}
    </div>
  );
}
