import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Copy,
  ExternalLink,
  Loader2,
  Rocket,
} from 'lucide-react';
import { PremiumIconTile } from '@/components/autonomy/ui/PremiumServiceComponents';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ExperienceIcon, PublishIcon } from '@/components/publicServices/ServiceActionIcons';
import { PublishServiceAccessAction } from '@/components/publicServices/PublishServiceAccessAction';
import type { AutonomyServiceRow } from '@/hooks/useAutonomyServices';
import {
  useAutonomyServiceReleases,
  usePrepareAutonomyServiceRelease,
  usePublishAutonomyServiceRelease,
  type AutonomyServiceRelease,
} from '@/hooks/useAutonomyServiceReleases';
import {
  usePublishServiceAccessPolicies,
  useServiceExperienceDesign,
} from '@/hooks/useServiceAccessDesign';
import { useToast } from '@/hooks/use-toast';
import { MOBILE_SHEET_CLASSES } from '@/lib/serviceSetupLanguage';
import {
  hasUnpublishedChanges,
  latestPublishedRelease,
  presentBlockers,
  presentWarnings,
  previewExperiencePath,

  publicationSuccessHeading,
  publishActionLabel,
  publishableRelease,
  residentExperiencePath,
  residentExperienceUrl,
  serviceLifecycle,
  type PresentedBlocker,
} from '@/lib/servicePublication';
import { orderedServiceProcedures } from '@/components/publicServices/ServiceProcedureActions';
import { cn } from '@/lib/utils';

type Phase = 'idle' | 'access' | 'preparing' | 'blocked' | 'publishing' | 'success';

interface Props {
  service: AutonomyServiceRow;
  serviceAreaId: string;
  base: string;
  /** Opens Guided setup, optionally at a named stage, to resolve a blocker. */
  onResolveInGuidedSetup: (stage: string) => void;
}

/**
 * The single whole-Service publication journey. It validates real readiness,
 * applies confirmed access settings internally, prepares and verifies the
 * immutable release, then publishes it. Governance is never weakened: any
 * blocker needing a person stops the journey.
 */
export function PublishServiceAction({ service, serviceAreaId, base, onResolveInGuidedSetup }: Props) {
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [blockers, setBlockers] = useState<PresentedBlocker[]>([]);
  const [warnings, setWarnings] = useState<PresentedBlocker[]>([]);
  const [published, setPublished] = useState<AutonomyServiceRelease | null>(null);

  const releases = useAutonomyServiceReleases(service.id);
  const prepare = usePrepareAutonomyServiceRelease(service.id);
  const publish = usePublishAutonomyServiceRelease(service.id);
  const design = useServiceExperienceDesign(service.id);
  const publishAccess = usePublishServiceAccessPolicies(service.id);
  const { toast } = useToast();

  const lifecycle = serviceLifecycle(releases.data);
  const live = published ?? latestPublishedRelease(releases.data);
  const label = publishActionLabel(lifecycle);
  const drifted = hasUnpublishedChanges(releases.data);

  const primaryProcedure = useMemo(
    () => orderedServiceProcedures(service.procedures)[0] ?? null,
    [service.procedures],
  );
  const experiencePath = residentExperiencePath({
    areaId: serviceAreaId,
    serviceId: service.id,
    procedureId: primaryProcedure?.id ?? null,
  });
  const experienceUrl = residentExperienceUrl(
    { areaId: serviceAreaId, serviceId: service.id, procedureId: primaryProcedure?.id ?? null },
    typeof window === 'undefined' ? '' : window.location.origin,
  );

  const busy = phase === 'access' || phase === 'preparing' || phase === 'publishing';

  async function applyAccessSettings() {
    const confirmed = design.data?.accessRequirements.filter(
      (requirement) => requirement.review_status === 'confirmed',
    ) ?? [];
    const outstanding = confirmed.filter((requirement) => !requirement.published_policy_id);
    if (outstanding.length === 0) return;
    await publishAccess.mutateAsync();
  }

  async function runPublication() {
    setBlockers([]);
    setWarnings([]);
    try {
      setPhase('access');
      await applyAccessSettings();

      setPhase('preparing');
      const release = await prepare.mutateAsync(undefined);
      const presented = presentBlockers(release.validation_report?.blockers);
      setWarnings(presentWarnings(release.validation_report?.warnings));

      if (presented.length > 0 || release.status !== 'ready') {
        setBlockers(presented);
        setPhase('blocked');
        return;
      }

      setPhase('publishing');
      const result = await publish.mutateAsync(release.id);
      if (result.status !== 'published') {
        setBlockers(presentBlockers(result.validation_report?.blockers));
        setPhase('blocked');
        return;
      }
      setPublished(result);
      setPhase('success');
    } catch (error) {
      setPhase('idle');
      toast({
        title: 'This service could not be published',
        description: error instanceof Error ? error.message : 'Something went wrong.',
        variant: 'destructive',
      });
    }
  }

  async function copyLink() {
    if (!experienceUrl) return;
    try {
      await navigator.clipboard.writeText(experienceUrl);
      toast({ title: 'Service link copied' });
    } catch {
      toast({ title: 'The link could not be copied', description: experienceUrl });
    }
  }

  function reset(next: boolean) {
    setOpen(next);
    if (!next) {
      setPhase('idle');
      setBlockers([]);
      setWarnings([]);
      setPublished(null);
    }
  }

  const prepared = publishableRelease(releases.data);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="autonomy-action-row flex w-full items-center gap-3 px-3.5 py-2.5 text-left"
      >
        <PremiumIconTile icon={<PublishIcon />} />
        <span className="min-w-0 flex-1 text-sm font-semibold text-mt-ink">{label}</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-mt-ink-subtle" />
      </button>

      <Dialog open={open} onOpenChange={reset}>
        <DialogContent
          data-service-surface="builder"
          className={cn('max-h-[92vh] gap-0 p-0 sm:max-w-2xl', MOBILE_SHEET_CLASSES.shell)}
        >
          <DialogHeader className={cn('border-b border-mt-border bg-white px-5 py-5 text-left sm:px-7', MOBILE_SHEET_CLASSES.header)}>
            <DialogTitle>{phase === 'success' ? publicationSuccessHeading(service.name) : label}</DialogTitle>
            <DialogDescription>
              {phase === 'success'
                ? 'The complete service is live. Everything it needs is pinned to this release.'
                : 'Autonomy checks the whole service, applies your confirmed access settings and publishes one governed release.'}
            </DialogDescription>
          </DialogHeader>

          <div className={cn('space-y-4 px-5 py-5 sm:px-7', MOBILE_SHEET_CLASSES.content)}>
            {phase === 'success' && live ? (
              <SuccessPanel
                release={live}
                experiencePath={experiencePath}
                onCopy={copyLink}
                canCopy={Boolean(experienceUrl)}
                base={base}
                onClose={() => reset(false)}
              />
            ) : (
              <>
                {lifecycle === 'published' && live && (
                  <div className="rounded-ds-12 border border-mt-accent/20 bg-mt-50 p-4">
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="mt-0.5 h-5 w-5 text-mt-accent" />
                      <div>
                        <p className="text-sm font-semibold text-mt-ink">This service is already live</p>
                        <p className="mt-1 text-xs leading-5 text-mt-ink-muted">
                          {drifted
                            ? 'People are using the live version. Your newer draft changes will only reach them when you publish again.'
                            : 'The live version matches the current design.'}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {busy && <ProgressPanel phase={phase} />}

                {phase === 'blocked' && (
                  <div className="space-y-3">
                    <p className="text-sm font-semibold text-mt-ink">
                      {blockers.length === 0
                        ? 'This service still needs review before it can go live'
                        : `${blockers.length} thing${blockers.length === 1 ? '' : 's'} still need${blockers.length === 1 ? 's' : ''} to happen before this service can go live`}
                    </p>
                    {blockers.map((blocker) => (
                      <BlockerRow
                        key={blocker.key}
                        blocker={blocker}
                        base={base}
                        onResolveInGuidedSetup={(stage) => {
                          reset(false);
                          onResolveInGuidedSetup(stage);
                        }}
                      />
                    ))}
                  </div>
                )}

                {warnings.length > 0 && phase !== 'success' && (
                  <details className="rounded-ds-12 border border-mt-border bg-white p-4">
                    <summary className="cursor-pointer text-sm font-semibold text-mt-ink">
                      Worth reviewing · {warnings.length}
                    </summary>
                    <div className="mt-3 space-y-2">
                      {warnings.map((warning) => (
                        <p key={warning.key} className="text-xs leading-5 text-mt-ink-muted">
                          <span className="font-semibold text-mt-ink">{warning.label}.</span> {warning.detail}
                        </p>
                      ))}
                    </div>
                  </details>
                )}

                {phase === 'idle' && (
                  <p className="text-xs leading-5 text-mt-ink-muted">
                    Nothing is published until every check passes. Confirmations only your organisation can give
                    remain required.
                  </p>
                )}

                <details className="rounded-ds-12 border border-mt-border bg-white p-4">
                  <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wide text-mt-ink-muted">
                    Advanced
                  </summary>
                  <div className="mt-3 space-y-3">
                    {prepared && (
                      <p className="text-[11px] leading-5 text-mt-ink-muted">
                        Prepared release version {prepared.version} · manifest {prepared.manifest_hash.slice(0, 12)}
                      </p>
                    )}
                    {live && (
                      <p className="text-[11px] leading-5 text-mt-ink-muted">
                        Live release version {live.version} · manifest {live.manifest_hash.slice(0, 12)}
                      </p>
                    )}
                    <PublishServiceAccessAction service={service} />
                  </div>
                </details>
              </>
            )}
          </div>

          {phase !== 'success' && (
            <div className={cn('flex flex-wrap justify-end gap-2', MOBILE_SHEET_CLASSES.footer)}>
              <Button variant="outline" onClick={() => reset(false)} disabled={busy}>Close</Button>
              <Button onClick={runPublication} disabled={busy || releases.isLoading}>
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PublishIcon className="mr-2 h-4 w-4" />}
                {phase === 'blocked' ? 'Check again' : label}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

const PHASE_LABEL: Record<string, string> = {
  access: 'Applying your access settings…',
  preparing: 'Checking the whole service…',
  publishing: 'Publishing the governed release…',
};

function ProgressPanel({ phase }: { phase: Phase }) {
  return (
    <div className="flex items-center gap-3 rounded-ds-12 border border-mt-border bg-white p-4">
      <Loader2 className="h-5 w-5 animate-spin text-mt-accent" />
      <p className="text-sm font-medium text-mt-ink">{PHASE_LABEL[phase] ?? 'Working…'}</p>
    </div>
  );
}

function BlockerRow({ blocker, base, onResolveInGuidedSetup }: {
  blocker: PresentedBlocker;
  base: string;
  onResolveInGuidedSetup: (stage: string) => void;
}) {
  const { resolution } = blocker;
  return (
    <div className="flex flex-col gap-3 rounded-ds-12 border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-start">
      <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-mt-ink">{blocker.label}</p>
        <p className="mt-1 text-xs leading-5 text-mt-ink-muted">{blocker.detail}</p>
      </div>
      {resolution.kind === 'guided-setup' && (
        <Button size="sm" variant="outline" className="shrink-0 bg-white" onClick={() => onResolveInGuidedSetup(resolution.stage)}>
          {resolution.cta}
        </Button>
      )}
      {resolution.kind === 'route' && (
        <Button size="sm" variant="outline" className="shrink-0 bg-white" asChild>
          <Link to={`${base}/${resolution.to}`}>{resolution.cta}<ArrowUpRight className="ml-1.5 h-3.5 w-3.5" /></Link>
        </Button>
      )}
      {(resolution.kind === 'manual' || resolution.kind === 'automatic') && (
        <Badge variant="outline" className="shrink-0 border-amber-300 bg-white text-amber-900">{resolution.cta}</Badge>
      )}
    </div>
  );
}

function SuccessPanel({ release, experiencePath, onCopy, canCopy, base, onClose }: {
  release: AutonomyServiceRelease;
  experiencePath: string | null;
  onCopy: () => void;
  canCopy: boolean;
  base: string;
  onClose: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-ds-12 border border-mt-accent/20 bg-mt-50 p-4">
        <CheckCircle2 className="mt-0.5 h-5 w-5 text-mt-accent" />
        <p className="text-xs leading-5 text-mt-ink">
          Rules, systems, procedures, the experience, access settings and assurance evidence are pinned to this
          release. Nothing can change underneath it.
        </p>
      </div>

      <div className="grid gap-2">
        {experiencePath && (
          <Button asChild className="w-full justify-center">
            <a href={experiencePath} target="_blank" rel="noreferrer">
              <Rocket className="mr-2 h-4 w-4" />Launch experience
            </a>
          </Button>
        )}
        <Button variant="outline" className="w-full justify-center" onClick={onCopy} disabled={!canCopy}>
          <Copy className="mr-2 h-4 w-4" />Copy service link
        </Button>
        <Button variant="outline" className="w-full justify-center" asChild>
          <Link to={`${base}/releases`} onClick={onClose}>
            <ExternalLink className="mr-2 h-4 w-4" />View published version
          </Link>
        </Button>
        <Button variant="ghost" className="w-full justify-center" onClick={onClose}>Return to the service</Button>
      </div>

      <details className="rounded-ds-12 border border-mt-border bg-white p-4">
        <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wide text-mt-ink-muted">
          Release details
        </summary>
        <p className="mt-3 text-[11px] leading-5 text-mt-ink-muted">
          {release.release_name} · version {release.version} · manifest {release.manifest_hash.slice(0, 12)}
          {release.published_at ? ` · published ${new Date(release.published_at).toLocaleString()}` : ''}
        </p>
      </details>
    </div>
  );
}

/** Opens the live pinned experience. Only rendered when a release is published. */
export function LaunchExperienceAction({ service, serviceAreaId }: { service: AutonomyServiceRow; serviceAreaId: string }) {
  const releases = useAutonomyServiceReleases(service.id);
  const live = latestPublishedRelease(releases.data);
  const primaryProcedure = useMemo(
    () => orderedServiceProcedures(service.procedures)[0] ?? null,
    [service.procedures],
  );
  const path = residentExperiencePath({
    areaId: serviceAreaId,
    serviceId: service.id,
    procedureId: primaryProcedure?.id ?? null,
  });

  if (!live || !path) return null;

  return (
    <a
      href={path}
      target="_blank"
      rel="noreferrer"
      className="autonomy-action-row flex w-full items-center gap-3 px-3.5 py-2.5 text-left"
    >
      <PremiumIconTile icon={<ExperienceIcon />} />
      <span className="min-w-0 flex-1 text-sm font-semibold text-mt-ink">Launch experience</span>
      <ArrowUpRight className="h-4 w-4 shrink-0 text-mt-ink-subtle" />
    </a>
  );
}

/** Opens the draft experience before publication. */
export function PreviewExperienceAction({ service, serviceAreaId }: { service: AutonomyServiceRow; serviceAreaId: string }) {
  const primaryProcedure = useMemo(
    () => orderedServiceProcedures(service.procedures)[0] ?? null,
    [service.procedures],
  );
  const path = previewExperiencePath({
    areaId: serviceAreaId,
    serviceId: service.id,
    procedureId: primaryProcedure?.id ?? null,
  });

  if (!path) return null;

  return (
    <a
      href={path}
      target="_blank"
      rel="noreferrer"
      className="autonomy-action-row flex w-full items-center gap-3 px-3.5 py-2.5 text-left"
    >
      <PremiumIconTile icon={<ExperienceIcon />} />
      <span className="min-w-0 flex-1 text-sm font-semibold text-mt-ink">Preview experience</span>
      <ArrowUpRight className="h-4 w-4 shrink-0 text-mt-ink-subtle" />
    </a>
  );
}

