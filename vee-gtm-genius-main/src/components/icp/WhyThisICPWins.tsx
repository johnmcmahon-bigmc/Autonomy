import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Check, X, Wand2, TrendingDown } from '@/components/icons/ds';
import { VeeTrendingUp } from '@/components/icons/VeeIcons';
import { cn } from '@/lib/utils';

// PRD ICP Screen 2 — "Why This ICP Wins".
// Strategic rationale for the current ICP. Renders proven-outcome metrics,
// a closed-won vs non-ICP evidence comparison, and a Vee-generated AI summary
// box. Page-level Regenerate / Evidence actions live in the GTM HQ hero, not
// inside this card — when there is no data we show a single Generate CTA.

interface ProvenOutcome {
  label: string;
  value: string;
  trend: 'up' | 'down';
}

interface WhyThisICPWinsProps {
  /** AI-generated strategic narrative summary. */
  aiSummary: string | null;
  /** AI confidence percent. */
  aiConfidence: number;
  /** 4-card row of measurable lift vs non-ICP. */
  provenOutcomes: ProvenOutcome[];
  /** Closed-won pattern bullets. */
  wonPatterns: string[];
  /** Lost / non-ICP pattern bullets. */
  lostPatterns: string[];
  /** Invoked from the empty-state Generate CTA. */
  onRegenerate?: () => void;
}

export function WhyThisICPWins({
  aiSummary,
  aiConfidence,
  provenOutcomes,
  wonPatterns,
  lostPatterns,
  onRegenerate,
}: WhyThisICPWinsProps) {
  const isEmpty =
    (aiSummary == null || aiSummary.trim() === '') &&
    provenOutcomes.length === 0 &&
    wonPatterns.length === 0 &&
    lostPatterns.length === 0;

  return (
    <Card className="bg-card/60 backdrop-blur-sm border-border/50">
      <CardContent className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-corp-accent mb-1">
              Strategic Rationale
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">
              Why this ICP wins
            </h2>
            <p className="text-xs text-muted-foreground mt-1 max-w-2xl">
              This profile consistently wins because their goals, challenges and operating model
              align with what we do best.
            </p>
          </div>
          {!isEmpty && (
            <Badge
              variant="outline"
              className="border-border/60 bg-background/60 text-[10px] font-semibold uppercase shrink-0"
            >
              AI validated · {aiConfidence}%
            </Badge>
          )}
        </div>

        {isEmpty ? (
          <div className="rounded-ds-12 border border-dashed border-border/60 bg-background/30 p-6 text-center">
            <p className="text-sm text-muted-foreground leading-relaxed max-w-md mx-auto">
              No strategic rationale yet. Let Vee analyse your closed-won deals and generate the
              outcomes, pattern evidence and summary for this ICP.
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={onRegenerate}
              disabled={!onRegenerate}
              className="mt-4"
            >
              <Wand2 className="h-3.5 w-3.5 mr-1.5 text-corp-accent" />
              Generate with AI
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-5">
            {/* Left: outcomes + comparison */}
            <div className="space-y-4">
              {/* Proven outcomes */}
              {provenOutcomes.length > 0 && (
                <div>
                  <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground/80 mb-2">
                    Proven outcomes (vs non-ICP)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {provenOutcomes.map((o) => (
                      <div
                        key={o.label}
                        className="rounded-ds-12 border border-border/40 bg-background/40 p-3"
                      >
                        <div className="flex items-center justify-between mb-1">
                          {o.trend === 'up' ? (
                            <VeeTrendingUp className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <TrendingDown className="h-3.5 w-3.5 text-emerald-600" />
                          )}
                        </div>
                        <p className="text-xl font-extrabold tabular-nums text-foreground">
                          {o.value}
                        </p>
                        <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">
                          {o.label}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Evidence comparison */}
              {(wonPatterns.length > 0 || lostPatterns.length > 0) && (
                <div>
                  <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground/80 mb-2">
                    Pattern evidence
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="rounded-ds-12 border border-emerald-200/60 bg-emerald-50/40 p-3">
                      <div className="flex items-center gap-1.5 mb-2">
                        <Check className="h-3.5 w-3.5 text-emerald-700" />
                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                          Closed-won
                        </span>
                      </div>
                      <ul className="space-y-1.5">
                        {wonPatterns.map((p) => (
                          <li key={p} className="text-xs text-foreground/80 leading-snug flex gap-1.5">
                            <span className="text-emerald-600 mt-0.5">•</span>
                            <span>{p}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-ds-12 border border-rose-200/60 bg-rose-50/40 p-3">
                      <div className="flex items-center gap-1.5 mb-2">
                        <X className="h-3.5 w-3.5 text-rose-700" />
                        <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
                          Non-ICP
                        </span>
                      </div>
                      <ul className="space-y-1.5">
                        {lostPatterns.map((p) => (
                          <li key={p} className="text-xs text-foreground/80 leading-snug flex gap-1.5">
                            <span className="text-rose-600 mt-0.5">•</span>
                            <span>{p}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right: AI summary card */}
            {aiSummary && aiSummary.trim() !== '' && (
              <div>
                <div
                  className={cn(
                    'rounded-ds-16 border border-corp-accent/30 bg-gradient-to-br from-corp-accent/5 to-corp-violet-light/30 p-4 h-full flex flex-col',
                  )}
                >
                  <div className="flex items-center gap-1.5 mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-corp-accent">
                      Vee summary
                    </span>
                  </div>
                  <p className="text-sm text-foreground/85 leading-relaxed flex-1">{aiSummary}</p>

                  <div className="mt-3 pt-3 border-t border-corp-accent/20 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-muted-foreground">AI confidence</span>
                      <span className="text-[11px] font-bold text-corp-accent">{aiConfidence}%</span>
                    </div>
                    <div className="relative h-1.5 rounded-full bg-corp-violet-light/40 overflow-hidden">
                      <div
                        className="absolute inset-y-0 left-0 bg-corp-accent rounded-full"
                        style={{ width: `${aiConfidence}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
