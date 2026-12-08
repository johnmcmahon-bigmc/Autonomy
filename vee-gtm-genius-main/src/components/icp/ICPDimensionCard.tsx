import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Wand2, Eye } from '@/components/icons/ds';

// PRD ICP Screen 3 — interactive dimension card. Each card represents one of
// the six ICP dimensions (Firmographics, Technographics, Pain & Motivation,
// Buying Committee, Buying Triggers, Disqualification Criteria) and surfaces:
//   • title + description
//   • confidence score
//   • key fields (rendered by caller)
//   • source logos (rendered by caller via SourcePillRow)
//   • last updated
//   • "Improve with AI" + "View evidence"
//
// The card adapts to an empty state (no data) by prompting the user to use AI
// or fill it in manually.

interface ICPDimensionCardProps {
  /** Icon — pass a component reference (e.g. `Building2`). */
  icon: React.ComponentType<{ className?: string }>;
  /** H3 card title. */
  title: string;
  /** One-line description shown under the title. */
  description: string;
  /** 0–100 confidence score for this dimension. */
  confidence: number;
  /** Number of fields filled in (e.g. 4 of 6). */
  filledCount?: number;
  /** Total number of fields expected. */
  totalCount?: number;
  /** True when the dimension has zero data — surfaces the empty state. */
  isEmpty?: boolean;
  /** "Last updated 3d ago" string. Caller computes this. */
  lastUpdated?: string;
  /** Source pill row (uses existing SourcePillRow). */
  sources?: React.ReactNode;
  /** Body content — typically EditableBadgeGroup / EditableList children. */
  children?: React.ReactNode;
  /** Click handler for "Improve with AI". */
  onImprove?: () => void;
  /** Click handler for "View evidence". */
  onViewEvidence?: () => void;
  /** Optional accent gradient class to tint the icon tile. */
  accent?: 'violet' | 'amber' | 'emerald' | 'rose' | 'sky';
  className?: string;
}

const ACCENT_BG: Record<NonNullable<ICPDimensionCardProps['accent']>, string> = {
  violet: 'bg-corp-violet-light text-corp-accent',
  amber: 'bg-amber-100 text-amber-700',
  emerald: 'bg-emerald-100 text-emerald-700',
  rose: 'bg-rose-100 text-rose-700',
  sky: 'bg-sky-100 text-sky-700',
};

function confidenceTone(score: number): { label: string; bar: string; text: string } {
  if (score >= 80) return { label: 'High confidence', bar: 'bg-emerald-500', text: 'text-emerald-700' };
  if (score >= 50) return { label: 'Medium confidence', bar: 'bg-amber-500', text: 'text-amber-700' };
  if (score > 0) return { label: 'Low confidence', bar: 'bg-rose-500', text: 'text-rose-700' };
  return { label: 'No data yet', bar: 'bg-muted', text: 'text-muted-foreground' };
}

export function ICPDimensionCard({
  icon: Icon,
  title,
  description,
  confidence,
  filledCount,
  totalCount,
  isEmpty,
  lastUpdated,
  sources,
  children,
  onImprove,
  onViewEvidence,
  accent = 'violet',
  className,
}: ICPDimensionCardProps) {
  const tone = confidenceTone(confidence);

  return (
    <Card
      className={cn(
        'bg-card/60 backdrop-blur-sm border-border/50 hover:border-border transition-colors',
        className,
      )}
    >
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start gap-3 mb-3">
          <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-ds-8', ACCENT_BG[accent])}>
            <Icon className="h-4 w-4" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-[15px] font-bold tracking-tight text-foreground leading-tight">
              {title}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{description}</p>
          </div>
          {filledCount !== undefined && totalCount !== undefined && (
            <Badge
              variant="outline"
              className="text-[10px] border-border/60 bg-background/60 font-semibold shrink-0"
            >
              {filledCount}/{totalCount}
            </Badge>
          )}
        </div>

        <div className="mb-3">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground/80">
              Confidence
            </span>
            <span className={cn('text-[11px] font-bold tabular-nums', tone.text)}>
              {confidence}%
            </span>
          </div>
          <div className="relative h-1.5 rounded-full bg-corp-violet-light/40 overflow-hidden">
            <div
              className={cn('absolute inset-y-0 left-0 transition-[width] duration-500', tone.bar)}
              style={{ width: `${confidence}%` }}
            />
          </div>
        </div>

        {isEmpty ? (
          <div className="rounded-ds-12 border border-dashed border-border/60 bg-background/30 p-4 text-center mb-3">
            <p className="text-xs text-muted-foreground leading-relaxed">
              No data yet. Let Vee suggest a starting point from your connected sources.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5 mb-3">{children}</div>
        )}

        {sources && <div className="mb-3">{sources}</div>}

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-border/40">
          <span className="text-[11px] text-muted-foreground truncate">
            {lastUpdated ?? tone.label}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            {onViewEvidence && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onViewEvidence}
                className="h-7 px-2 text-[11px] text-muted-foreground hover:text-foreground"
              >
                <Eye className="h-3.5 w-3.5 mr-1" />
                Evidence
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={onImprove}
              className="h-7 px-2.5 text-[11px] font-semibold"
            >
              <Wand2 className="h-3.5 w-3.5 mr-1 text-corp-accent" />
              {isEmpty ? 'Generate' : 'Improve with AI'}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

