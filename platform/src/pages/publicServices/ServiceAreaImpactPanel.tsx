import { Loader2, GitCompareArrows } from 'lucide-react';
import { Check, X } from '@/components/icons/ds';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { MT } from '@/lib/mtColors';
import {
  useChangeImpacts, useServiceDecisionModel, useSetImpactReview, useCompileDecisionModel,
  type ImpactType, type Severity, type ReviewStatus,
} from '@/hooks/useSourceImpact';

const IMPACT_LABEL: Record<ImpactType, string> = {
  new_question: 'New question', removed_question: 'Question removed', changed_deadline: 'Deadline change',
  changed_decision: 'Decision change', new_evidence: 'New evidence', new_exception: 'New exception',
  human_review: 'Human review', communication: 'Communication', other: 'Other',
};
const SEV_COLOR: Record<Severity, string> = { low: MT.inkMuted, medium: MT.info, high: MT.warn, critical: MT.critical };
const REVIEW_META: Record<ReviewStatus, { label: string; color: string }> = {
  pending: { label: 'Awaiting review', color: MT.warn },
  approved: { label: 'Approved', color: MT.accent },
  rejected: { label: 'Rejected', color: MT.inkMuted },
};

export function ServiceAreaImpactPanel({ serviceAreaId, accent }: { serviceAreaId: string | null; accent: string }) {
  const { toast } = useToast();
  const { data: impacts, isLoading } = useChangeImpacts(serviceAreaId);
  const { data: model } = useServiceDecisionModel(serviceAreaId);
  const setReview = useSetImpactReview(serviceAreaId);
  const compile = useCompileDecisionModel();

  async function recompile() {
    if (!serviceAreaId) return;
    try {
      await compile.mutateAsync(serviceAreaId);
      toast({ title: 'Draft decision model recompiled', description: 'Review it before publishing to residents.' });
    } catch (err) {
      toast({ title: 'Could not recompile', description: err instanceof Error ? err.message : 'Error', variant: 'destructive' });
    }
  }

  async function review(impactId: string, status: ReviewStatus) {
    try { await setReview.mutateAsync({ impactId, status }); }
    catch (err) { toast({ title: 'Could not update', description: err instanceof Error ? err.message : 'Error', variant: 'destructive' }); }
  }

  const report = (model?.compilation_report ?? {}) as Record<string, number | boolean>;

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground max-w-xl">
        When a source changes, Autonomy shows which procedures and resident conversations are affected —
        review each change, then recompile the draft decision model. Nothing reaches residents without approval.
      </p>

      {/* Decision model */}
      <Card className="p-4 bg-white/70 border-border/60">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <GitCompareArrows className="h-4 w-4" style={{ color: accent }} />
              <h3 className="text-sm font-semibold text-foreground">Decision model</h3>
              {model && <Badge variant="outline" className="text-[10px] capitalize border-border">{model.status} · v{model.version}</Badge>}
            </div>
            {model ? (
              <p className="text-[11px] text-muted-foreground mt-1">
                Compiled from {report.documentCount ?? 0} sources
                {typeof report.invalidRuleCount === 'number' && report.invalidRuleCount > 0
                  ? ` · ${report.invalidRuleCount} rules need a source` : ''}
                {report.requiresExpertReview ? ' · expert review required' : ''}
              </p>
            ) : (
              <p className="text-[11px] text-muted-foreground mt-1">No model compiled yet — assemble one from this area's indexed sources.</p>
            )}
          </div>
          <Button size="sm" variant="outline" disabled={compile.isPending || !serviceAreaId} onClick={recompile} className="gap-1.5 shrink-0">
            {compile.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <GitCompareArrows className="h-3.5 w-3.5" />}
            Recompile draft
          </Button>
        </div>
      </Card>

      {/* Impacts */}
      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground py-8 justify-center">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading impacts…
        </div>
      ) : !impacts || impacts.length === 0 ? (
        <Card className="p-8 bg-white/60 border-dashed border-border/70 text-center">
          <p className="text-sm font-medium text-foreground">No detected impacts yet</p>
          <p className="text-xs text-muted-foreground mt-1">Use "Analyse impact" on a source in the Knowledge tab to see how it would change the resident experience.</p>
        </Card>
      ) : (
        <div className="space-y-2">
          {impacts.map((im) => {
            const rev = REVIEW_META[im.review_status];
            return (
              <Card key={im.id} className="p-4 bg-white/70 border-border/60">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="outline" className="text-[10px] border-border">{IMPACT_LABEL[im.impact_type]}</Badge>
                      <span className="text-[11px] font-medium capitalize" style={{ color: SEV_COLOR[im.severity] }}>{im.severity}</span>
                      {im.procedure_name && <span className="text-[11px] text-muted-foreground">· {im.procedure_name}</span>}
                    </div>
                    <p className="text-sm text-foreground mt-1.5">{im.summary}</p>
                  </div>
                  <span className="text-[11px] font-medium shrink-0" style={{ color: rev.color }}>{rev.label}</span>
                </div>

                {(im.before_text || im.after_text) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3">
                    <div className="rounded-ds-8 border border-border/60 bg-muted/30 p-2.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Current</p>
                      <p className="text-xs text-foreground mt-1">{im.before_text ?? '—'}</p>
                    </div>
                    <div className="rounded-ds-8 border p-2.5" style={{ borderColor: `${accent}55`, backgroundColor: `${accent}0a` }}>
                      <p className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: accent }}>Proposed</p>
                      <p className="text-xs text-foreground mt-1">{im.after_text ?? '—'}</p>
                    </div>
                  </div>
                )}
                {im.source_ref && <p className="text-[10px] text-muted-foreground mt-2">Source: {im.source_ref}</p>}

                {im.review_status === 'pending' && (
                  <div className="flex items-center gap-2 mt-3">
                    <Button size="sm" className="h-8 gap-1.5" style={{ backgroundColor: accent }} disabled={setReview.isPending} onClick={() => review(im.id, 'approved')}>
                      <Check className="h-3.5 w-3.5" /> Approve
                    </Button>
                    <Button size="sm" variant="outline" className="h-8 gap-1.5" disabled={setReview.isPending} onClick={() => review(im.id, 'rejected')}>
                      <X className="h-3.5 w-3.5" /> Reject
                    </Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
