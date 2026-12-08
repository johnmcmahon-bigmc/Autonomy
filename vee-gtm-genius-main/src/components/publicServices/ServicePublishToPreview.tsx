import { useMemo, useState } from 'react';
import { ArrowUpRight, CheckCircle2, CircleAlert, ExternalLink, Loader2, RefreshCw, Rocket } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { AutonomyServiceRow } from '@/hooks/useAutonomyServices';
import {
  useAutonomyServiceReleases,
  usePrepareAutonomyServicePreview,
  usePublishAutonomyServicePreview,
  type AutonomyServiceRelease,
} from '@/hooks/useAutonomyServiceReleases';
import { useToast } from '@/hooks/use-toast';
import { previewExperiencePath } from '@/lib/servicePublication';
import type { ServiceSetupStageId } from '@/lib/serviceSetupLanguage';

interface Props {
  service: AutonomyServiceRow;
  serviceAreaId: string;
  procedures: Array<Record<string, unknown>>;
  onNavigate: (stage: ServiceSetupStageId) => void;
}

interface PreviewBlocker {
  key: string;
  tab: ServiceSetupStageId;
  label: string;
  action: string;
  count?: number;
  factKey?: string;
  connectorRef?: string;
  toolKey?: string;
}

const TAB_LABEL: Record<ServiceSetupStageId, string> = {
  outcome: 'Outcome',
  training: 'Training & Guidance',
  connectors: 'Connectors',
  procedure: 'Procedure',
  designer: 'Service Designer',
  resident: 'Resident Experience',
  publish: 'Publish to Preview',
};

export function ServicePublishToPreview({ service, serviceAreaId, procedures, onNavigate }: Props) {
  const releases = useAutonomyServiceReleases(service.id);
  const prepare = usePrepareAutonomyServicePreview(service.id);
  const publish = usePublishAutonomyServicePreview(service.id);
  const { toast } = useToast();
  const [candidate, setCandidate] = useState<AutonomyServiceRelease | null>(null);

  const preview = useMemo(() => {
    const values = (releases.data ?? []).filter((release) => release.status === 'preview');
    return values.length ? values.reduce((best, release) => release.version > best.version ? release : best) : null;
  }, [releases.data]);
  const primary = procedures.find((row) => row.is_primary === true) ?? procedures[0] ?? null;
  const previewPath = previewExperiencePath({
    areaId: serviceAreaId,
    serviceId: service.id,
    procedureId: primary ? String(primary.id ?? '') : null,
  });
  const pinnedPreviewPath = previewPath && preview ? `${previewPath}&release=${encodeURIComponent(preview.id)}` : previewPath;
  const blockers = normaliseBlockers(candidate?.validation_report?.blockers);
  const grouped = groupBlockers(blockers);
  const warnings = candidate?.validation_report?.warnings ?? [];
  const busy = prepare.isPending || publish.isPending;

  async function run() {
    try {
      const prepared = await prepare.mutateAsync(undefined);
      setCandidate(prepared);
      const currentBlockers = normaliseBlockers(prepared.validation_report?.blockers);
      if (prepared.status !== 'ready' || currentBlockers.length > 0) {
        toast({ title: 'Preview is not ready yet', description: `${currentBlockers.length || 1} deterministic blocker${currentBlockers.length === 1 ? '' : 's'} remain.` });
        return;
      }
      const result = await publish.mutateAsync(prepared.id);
      setCandidate(result);
      toast({ title: `${service.name} published to Preview`, description: `Preview release v${result.version} is immutable and ready to open.` });
    } catch (error) {
      toast({ title: 'Preview could not be published', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' });
    }
  }

  return (
    <div className="space-y-5">
      <div className="service-section-hero p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="service-section-hero-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-ds-10"><Rocket className="h-5 w-5" /></span>
            <div><h2 className="text-lg font-semibold text-white">Publish to Preview</h2><p className="mt-1 max-w-3xl text-sm leading-6 text-white/75">Compile the authored Service into an immutable Preview release. Valid Resident Experience drafts are published automatically; only current deterministic readiness failures block Preview.</p></div>
          </div>
          <Button className="shrink-0" onClick={() => void run()} disabled={busy || releases.isLoading}>{busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Rocket className="mr-2 h-4 w-4" />}{preview ? 'Publish new Preview' : 'Publish to Preview'}</Button>
        </div>
      </div>

      {preview && (
        <Card className="border border-mt-accent/25 bg-mt-50 p-5 shadow-card">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-mt-accent" /><div><p className="text-sm font-semibold text-mt-ink">Preview release v{preview.version} is ready</p><p className="mt-1 text-xs leading-5 text-mt-ink-muted">Manifest {preview.manifest_hash.slice(0, 12)} · this release is immutable and does not change the live Service.</p></div></div>
            {pinnedPreviewPath && <Button asChild><a href={pinnedPreviewPath} target="_blank" rel="noreferrer">Open Preview<ExternalLink className="ml-2 h-4 w-4" /></a></Button>}
          </div>
        </Card>
      )}

      {candidate && blockers.length === 0 && candidate.status === 'ready' && busy && (
        <Card className="border border-mt-border/60 bg-white p-5 shadow-card"><div className="flex items-center gap-3"><Loader2 className="h-5 w-5 animate-spin text-mt-accent" /><div><p className="text-sm font-semibold text-mt-ink">Publishing immutable Preview…</p><p className="mt-1 text-xs text-mt-ink-muted">Resident Experience and Procedure contracts are compiled before the Service manifest is pinned.</p></div></div></Card>
      )}

      {candidate && blockers.length > 0 && (
        <div className="space-y-4">
          <div>
            <h3 className="text-base font-semibold text-mt-ink">{blockers.length} blocker{blockers.length === 1 ? '' : 's'} to resolve</h3>
            <p className="mt-1 text-sm leading-6 text-mt-ink-muted">Use the action on each item to go straight to the place that resolves it. You do not need to find a separate Resident Experience publish control. Return here and choose <span className="font-semibold text-mt-ink">Check again</span> when the remaining items are complete.</p>
          </div>
          {[...grouped.entries()].map(([tab, items]) => (
            <Card key={tab} className="overflow-hidden border border-mt-border/60 bg-white shadow-card">
              <div className="border-b border-mt-border/60 bg-mt-surface-sunken px-4 py-3">
                <p className="text-sm font-semibold text-mt-ink">{TAB_LABEL[tab]}</p>
                <p className="mt-0.5 text-xs text-mt-ink-muted">{items.length} item{items.length === 1 ? '' : 's'} need attention</p>
              </div>
              <div className="divide-y divide-mt-border/60">
                {items.map((blocker, index) => (
                  <div key={`${blocker.key}-${index}`} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-mt-ink">{blocker.label}</p>
                        <p className="mt-1 text-xs leading-5 text-mt-ink-muted">{blocker.action}</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {blocker.factKey && <Badge variant="outline" className="font-mono">{blocker.factKey}</Badge>}
                          {blocker.connectorRef && <Badge variant="outline">{blocker.connectorRef}</Badge>}
                          {blocker.toolKey && <Badge variant="outline" className="font-mono">{blocker.toolKey}</Badge>}
                          {typeof blocker.count === 'number' && <Badge variant="outline">{blocker.count} affected</Badge>}
                        </div>
                      </div>
                    </div>
                    <Button variant="outline" size="sm" className="w-full shrink-0 sm:w-auto" onClick={() => onNavigate(blocker.tab)}>
                      {blockerActionLabel(blocker)}
                      <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </Card>
          ))}
          <div className="flex justify-end"><Button variant="outline" onClick={() => void run()} disabled={busy}><RefreshCw className="mr-2 h-4 w-4" />Check again</Button></div>
        </div>
      )}

      {!candidate && !preview && (
        <Card className="border border-mt-border/60 bg-white p-5 shadow-card">
          <p className="text-sm font-semibold text-mt-ink">What Publish to Preview checks</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">{[
            'Outcome and readable governing sources',
            'Linked Procedure, primary Service trigger and Canvas',
            'Required Procedure inputs and semantic mappings',
            'Resident journey, review boundary and duplicate keys',
            'Protected values after verification',
            'Required connectors and write capabilities',
            'Compilable published invocation contract',
            'No unresolved blocking Service Designer decisions',
          ].map((label) => <div key={label} className="flex items-start gap-2 rounded-ds-10 border border-mt-border/60 p-3"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-mt-accent" /><p className="text-xs leading-5 text-mt-ink">{label}</p></div>)}</div>
        </Card>
      )}

      {warnings.length > 0 && (
        <details className="rounded-ds-12 border border-mt-border/60 bg-white p-4 shadow-card"><summary className="cursor-pointer text-sm font-semibold text-mt-ink">Worth reviewing · {warnings.length}</summary><div className="mt-3 space-y-2">{warnings.map((value, index) => <p key={index} className="text-xs leading-5 text-mt-ink-muted">{String(value.label ?? value.action ?? `Warning ${index + 1}`)}</p>)}</div></details>
      )}
    </div>
  );
}

function normaliseBlockers(values: Array<Record<string, unknown>> | undefined): PreviewBlocker[] {
  return (values ?? []).map((value) => {
    const key = String(value.key ?? 'readiness');
    const action = typeof value.action === 'string' && value.action.trim()
      ? value.action
      : 'Open the indicated authoring step, resolve this requirement, then check Preview readiness again.';
    return {
      key,
      tab: resolveTab(value),
      label: String(value.label ?? 'Resolve a readiness issue'),
      action: blockerGuidance(key, action),
      count: typeof value.count === 'number' ? value.count : undefined,
      factKey: typeof value.factKey === 'string' ? value.factKey : undefined,
      connectorRef: typeof value.connectorRef === 'string' ? value.connectorRef : undefined,
      toolKey: typeof value.toolKey === 'string' ? value.toolKey : undefined,
    };
  });
}

function blockerGuidance(key: string, fallback: string) {
  if (key === 'resident_contract') return 'There is no separate Resident Experience publish step. Preview publishes the latest valid Resident Experience automatically. Open Resident Experience and resolve any blocking item shown there.';
  if (key === 'resident_readiness') return 'Open Resident Experience and resolve the blocking items shown there. Once the draft has no blocking errors, Preview will compile and publish it automatically.';
  if (key === 'service_trigger') return 'A Service with one linked Procedure is resolved automatically. If several Procedures are linked, choose the one that receives the Service submission.';
  if (key === 'decisions') return 'Resolve each outstanding business decision in Service Designer. A decision marked for governance remains deliberately unresolved and continues to block Preview.';
  return fallback;
}

function blockerActionLabel(blocker: PreviewBlocker) {
  if (blocker.key === 'service_trigger') return 'Review Procedures';
  if (blocker.tab === 'resident') return 'Resolve in Resident Experience';
  if (blocker.tab === 'designer') return 'Resolve in Service Designer';
  if (blocker.tab === 'connectors') return 'Configure Connectors';
  if (blocker.tab === 'training') return 'Review Training & Guidance';
  if (blocker.tab === 'procedure') return 'Review Procedure';
  if (blocker.tab === 'outcome') return 'Review Outcome';
  return `Open ${TAB_LABEL[blocker.tab]}`;
}

function resolveTab(value: Record<string, unknown>): ServiceSetupStageId {
  const explicit = String(value.tab ?? '');
  if (['outcome','training','connectors','procedure','designer','resident','publish'].includes(explicit)) return explicit as ServiceSetupStageId;
  const key = String(value.key ?? '');
  if (['sources','source_readability','policy_model'].includes(key)) return 'training';
  if (['systems','blocked_systems','system_mappings','required_connector','write_capability'].includes(key)) return 'connectors';
  if (['procedures','procedure_status','canvas','invocation_contract','service_trigger'].includes(key)) return 'procedure';
  if (['decisions','service_design','service_design_readiness','access_policies'].includes(key)) return 'designer';
  if (['resident_contract','resident_readiness','submission_boundary','review_boundary','duplicate_semantic_keys','semantic_key','procedure_input_mapping','procedure_input_source','protected_before_verification','condition_fact_missing'].includes(key)) return 'resident';
  return 'publish';
}

function groupBlockers(blockers: PreviewBlocker[]) {
  const map = new Map<ServiceSetupStageId, PreviewBlocker[]>();
  for (const blocker of blockers) map.set(blocker.tab, [...(map.get(blocker.tab) ?? []), blocker]);
  return map;
}
