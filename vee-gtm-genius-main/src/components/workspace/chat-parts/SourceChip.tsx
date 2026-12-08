import { getIntegrationIcon } from '@/lib/integrationIcons';
import { cn } from '@/lib/utils';

export interface SourceChipData {
  /** Stable id for de-duplication (we collapse repeated tool/target pairs). */
  id: string;
  /** Human-friendly display label (e.g. "HubSpot deals", "Expenses-Report-Q3"). */
  label: string;
  /** Integration name resolvable via getIntegrationIcon (e.g. "HubSpot"). */
  integration?: string;
  /** Optional muted suffix (e.g. row count). */
  suffix?: string;
}

interface Props {
  source: SourceChipData;
  className?: string;
}

/**
 * Inline citation chip rendered under an assistant message — the small
 * "Expenses-Report-Q3_25" pill in the design references. Stays visually
 * quiet (10–11px text, soft tint) so a row of 3–4 sources doesn't compete
 * with the answer itself.
 */
export function SourceChip({ source, className }: Props) {
  const icon = source.integration ? getIntegrationIcon(source.integration) : undefined;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium',
        'bg-muted/40 text-foreground/80 border border-border/50',
        className,
      )}
    >
      {icon && <img src={icon} alt="" className="h-3 w-3 rounded-ds-4 object-contain" />}
      <span className="truncate max-w-[180px]">{source.label}</span>
      {source.suffix && (
        <span className="text-muted-foreground">· {source.suffix}</span>
      )}
    </span>
  );
}
