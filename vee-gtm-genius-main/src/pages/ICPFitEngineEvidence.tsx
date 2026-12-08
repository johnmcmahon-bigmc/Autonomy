import { useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Filter, RefreshCw, AlertTriangle, ArrowRight } from '@/components/icons/ds';
import SEO from '@/components/SEO';
import { FitEngineShell } from '@/components/icp-fit-engine/FitEngineShell';
import { ConfidenceBadge } from '@/components/icp-fit-engine/ConfidenceBadge';
import { MOCK_EVIDENCE_ITEMS, FIELD_DETAILS_BY_ID } from '@/data/icpFitEngineMock';
import { useICPFitEngine } from '@/hooks/useICPFitEngine';
import type { EvidenceClassification, EvidenceStrength } from '@/types/icpFitEngine';
import { cn } from '@/lib/utils';

const CLASSIFICATION_TONE: Record<EvidenceClassification, string> = {
  direct: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  indirect: 'bg-corp-violet-light/40 text-corp-accent border-corp-violet-light',
  model_based: 'bg-sky-100 text-sky-700 border-sky-200',
  user_provided: 'bg-amber-100 text-amber-700 border-amber-200',
  assumed: 'bg-rose-100 text-rose-700 border-rose-200',
};

const STRENGTH_DOT: Record<EvidenceStrength, string> = {
  strong: 'bg-emerald-500',
  moderate: 'bg-amber-500',
  weak: 'bg-rose-500',
};

export default function ICPFitEngineEvidence() {
  const { engine: icp } = useICPFitEngine();
  const selectedFieldId = 'f-company-size';

  const items = useMemo(
    () => MOCK_EVIDENCE_ITEMS.filter((e) => e.fieldId === selectedFieldId),
    [],
  );
  const supporting = items.filter((e) => !e.conflicting);
  const conflicting = items.filter((e) => e.conflicting);

  const fieldDetail = FIELD_DETAILS_BY_ID[selectedFieldId];
  const fieldsAll = icp.sections.flatMap((s) => s.fields.map((f) => ({ ...f, section: s.title })));
  const currentField = fieldsAll.find((f) => f.id === selectedFieldId);

  return (
    <>
      <SEO title="Evidence Explorer" description="Inspect the data behind every ICP field." />
      <FitEngineShell
        title="Evidence Explorer"
        description="Explore the data behind every ICP field."
        actions={
          <>
            <Button variant="outline">
              <Filter className="h-3.5 w-3.5 mr-1.5" />
              Filter
            </Button>
            <Button variant="outline">Export</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr_320px] gap-5 items-start">
          <Card className="bg-card/60 backdrop-blur-sm border-border/50">
            <CardContent className="p-3 space-y-1">
              <p className="text-[10px] uppercase tracking-[0.1em] font-bold text-corp-violet-dark3 px-2 pb-2">
                Evidence sources
              </p>
              {icp.evidenceSources.map((source) => (
                <button
                  key={source.id}
                  type="button"
                  className="w-full text-left flex items-center justify-between gap-2 px-2 py-2 rounded-[8px] hover:bg-corp-violet-white2 transition-colors"
                >
                  <span className="text-sm font-semibold text-foreground truncate">
                    {source.name}
                  </span>
                  <Badge
                    variant="outline"
                    className="text-[10px] font-semibold border-border/60 shrink-0"
                  >
                    {source.recordCount}
                  </Badge>
                </button>
              ))}
            </CardContent>
          </Card>

          <div className="space-y-3 min-w-0">
            <Card className="bg-card/60 backdrop-blur-sm border-border/50">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-[0.1em] font-bold text-corp-violet-dark3">
                      Field evidence
                    </p>
                    <h3 className="text-base font-bold text-foreground truncate">
                      {fieldDetail?.range ?? currentField?.name ?? 'Field'}
                    </h3>
                    <p className="text-xs text-corp-violet-dark3 mt-0.5">
                      Field type: Range · Confidence: High (84%)
                    </p>
                  </div>
                  <Badge className="bg-corp-accent text-[#F8F8FF] uppercase tracking-widest text-[10px] font-bold">
                    High Impact
                  </Badge>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-card/60 backdrop-blur-sm border-border/50">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold text-foreground">Supporting evidence</h4>
                  <Badge variant="outline" className="text-[10px]">
                    {supporting.length}
                  </Badge>
                </div>
                <ul className="space-y-2">
                  {supporting.map((e) => (
                    <li
                      key={e.id}
                      className="flex items-start gap-3 p-3 rounded-[10px] border border-border/40 bg-card/40"
                    >
                      <span className={cn('mt-1.5 w-2 h-2 rounded-full shrink-0', STRENGTH_DOT[e.strength])} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-foreground">{e.summary}</p>
                        <p className="text-[11px] text-corp-violet-dark3 mt-0.5">
                          {e.sourceName} · {Math.round(e.freshness * 100)}% fresh
                        </p>
                      </div>
                      <span
                        className={cn(
                          'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest border',
                          CLASSIFICATION_TONE[e.classification],
                        )}
                      >
                        {e.classification.replace('_', ' ')}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            {conflicting.length > 0 && (
              <Card className="bg-rose-50 border-rose-200">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-rose-600" />
                    <h4 className="text-sm font-bold text-rose-700">Conflicting evidence</h4>
                    <Badge className="bg-rose-600 text-[#F8F8FF] uppercase tracking-widest text-[10px] font-bold">
                      {conflicting.length}
                    </Badge>
                  </div>
                  <ul className="space-y-2">
                    {conflicting.map((e) => (
                      <li
                        key={e.id}
                        className="flex items-start gap-3 p-3 rounded-[10px] bg-white border border-rose-200"
                      >
                        <span className={cn('mt-1.5 w-2 h-2 rounded-full shrink-0', STRENGTH_DOT[e.strength])} />
                        <div className="flex-1">
                          <p className="text-sm text-foreground">{e.summary}</p>
                          <p className="text-[11px] text-corp-violet-dark3 mt-0.5">
                            {e.sourceName}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </div>

          <Card className="bg-card/60 backdrop-blur-sm border-border/50 sticky top-4">
            <CardContent className="p-4 space-y-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.1em] font-bold text-corp-violet-dark3 mb-1">
                  Field details
                </p>
                <p className="text-sm font-bold text-foreground">
                  Company Size (200–1,000 employees)
                </p>
                <p className="text-xs text-corp-violet-dark3 mt-0.5">
                  Field type: Range · Confidence: <ConfidenceBadge value={0.84} />
                </p>
              </div>

              <div>
                <p className="text-[10px] uppercase tracking-[0.1em] font-bold text-corp-violet-dark3 mb-1">
                  Why this matters
                </p>
                <p className="text-sm text-foreground leading-relaxed">
                  {fieldDetail?.reason ??
                    'This range has the highest win-rate (43%) and biggest deal size. Outliers are infrequent and well-understood.'}
                </p>
              </div>

              <div>
                <p className="text-[10px] uppercase tracking-[0.1em] font-bold text-corp-violet-dark3 mb-1">
                  Recommended action
                </p>
                <p className="text-sm text-foreground leading-relaxed">
                  {fieldDetail?.recommendation ??
                    'Validate against closed-lost deals to lock in the range.'}
                </p>
              </div>

              <Button size="sm" className="w-full justify-between">
                <span className="flex items-center gap-1.5">
                  <RefreshCw className="h-3.5 w-3.5" />
                  Update field
                </span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        </div>
      </FitEngineShell>
    </>
  );
}
