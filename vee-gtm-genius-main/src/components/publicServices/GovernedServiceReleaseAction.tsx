import { useState } from 'react';
import {
  CheckCircle2,
  CircleAlert,
  FileCheck2,
  Loader2,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { AutonomyServiceRow } from '@/hooks/useAutonomyServices';
import {
  useAutonomyServiceReleases,
  usePrepareAutonomyServiceRelease,
  usePublishAutonomyServiceRelease,
  type AutonomyServiceRelease,
} from '@/hooks/useAutonomyServiceReleases';
import { useToast } from '@/hooks/use-toast';

export function GovernedServiceReleaseAction({ service }: { service: AutonomyServiceRow }) {
  const [open, setOpen] = useState(false);
  const [releaseName, setReleaseName] = useState('');
  const releases = useAutonomyServiceReleases(service.id);
  const prepare = usePrepareAutonomyServiceRelease(service.id);
  const publish = usePublishAutonomyServiceRelease(service.id);
  const { toast } = useToast();
  const current = releases.data?.find((release) => release.status === 'ready' || release.status === 'review')
    ?? releases.data?.[0]
    ?? null;

  async function handlePrepare() {
    try {
      const release = await prepare.mutateAsync(releaseName);
      setReleaseName('');
      const blockers = release.validation_report?.blockers?.length ?? 0;
      toast({
        title: release.status === 'ready' ? 'Service release is ready' : 'Service release prepared for review',
        description: blockers ? `${blockers} blocking issue${blockers === 1 ? '' : 's'} must be resolved.` : 'The immutable manifest can now be published by an administrator.',
      });
    } catch (error) {
      toast({ title: 'Service release could not be prepared', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' });
    }
  }

  async function handlePublish(release: AutonomyServiceRelease) {
    try {
      const published = await publish.mutateAsync(release.id);
      toast({ title: `${published.release_name} published`, description: 'Policy, procedures, Resident Experiences, access rules, systems and assurance evidence are now pinned as one governed Service release.' });
    } catch (error) {
      toast({ title: 'Service release could not be published', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' });
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex min-h-11 items-center gap-2 rounded-ds-10 border border-mt-border bg-white px-3 text-sm font-medium text-mt-ink hover:border-mt-accent/30 hover:bg-mt-50">
        <PackageCheck className="h-4 w-4 text-mt-accent" />Service release
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Prepare and publish the Service</DialogTitle>
            <DialogDescription>
              Create one immutable release that pins the current policy model, every Procedure and Canvas, published Resident Experiences, systems, cases, access policies, authentication methods and assurance scenarios.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-2">
            <div className="rounded-ds-12 border border-mt-accent/20 bg-mt-50 p-4">
              <div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 h-5 w-5 text-mt-accent" /><div><p className="text-sm font-semibold text-mt-ink">No hidden publication</p><p className="mt-1 text-xs leading-5 text-mt-ink-muted">Preparing a Service release does not approve or publish any underlying artefact. Every Procedure, Resident Experience and runtime access policy must already be governed and ready.</p></div></div>
            </div>

            <div>
              <Label htmlFor="service-release-name">Release name <span className="font-normal text-mt-ink-muted">Optional</span></Label>
              <div className="mt-2 flex gap-2"><Input id="service-release-name" value={releaseName} onChange={(event) => setReleaseName(event.target.value)} placeholder={`${service.name} release`} /><Button onClick={handlePrepare} disabled={prepare.isPending}>{prepare.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : current ? <RefreshCw className="mr-2 h-4 w-4" /> : <FileCheck2 className="mr-2 h-4 w-4" />}{current ? 'Refresh readiness' : 'Prepare release'}</Button></div>
            </div>

            {releases.isLoading ? <div className="flex min-h-44 items-center justify-center gap-3 text-sm text-mt-ink-muted"><Loader2 className="h-5 w-5 animate-spin text-mt-accent" />Loading Service releases…</div> : current ? (
              <ReleaseReadiness release={current} onPublish={() => handlePublish(current)} publishing={publish.isPending} />
            ) : (
              <Card className="border border-dashed border-mt-border bg-white/70 px-6 py-12 text-center"><PackageCheck className="mx-auto h-8 w-8 text-mt-accent" /><p className="mt-3 text-sm font-semibold text-mt-ink">No Service release prepared</p><p className="mx-auto mt-2 max-w-xl text-xs leading-5 text-mt-ink-muted">Prepare the release to see readiness across policy, procedures, Resident Experience, systems, access and assurance.</p></Card>
            )}

            {(releases.data?.length ?? 0) > 1 && (
              <details className="rounded-ds-12 border border-mt-border bg-white p-4"><summary className="cursor-pointer text-sm font-semibold text-mt-ink">Release history · {releases.data?.length}</summary><div className="mt-4 space-y-2">{releases.data?.map((release) => <div key={release.id} className="flex items-center justify-between rounded-ds-8 border border-mt-border px-3 py-2"><div><p className="text-xs font-semibold text-mt-ink">{release.release_name}</p><p className="mt-0.5 text-[11px] text-mt-ink-muted">Version {release.version} · {release.published_at ? new Date(release.published_at).toLocaleString() : new Date(release.updated_at).toLocaleString()}</p></div><Badge variant="outline" className={release.status === 'published' ? 'border-mt-accent/25 bg-mt-50 text-mt-accent' : ''}>{release.status}</Badge></div>)}</div></details>
            )}
          </div>

          <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function ReleaseReadiness({ release, onPublish, publishing }: { release: AutonomyServiceRelease; onPublish: () => void; publishing: boolean }) {
  const blockers = release.validation_report?.blockers ?? [];
  const warnings = release.validation_report?.warnings ?? [];
  const counts = release.validation_report?.counts ?? {};
  const ready = release.status === 'ready' && blockers.length === 0;
  return (
    <Card className="overflow-hidden border border-mt-border bg-white shadow-card">
      <div className={ready ? 'border-b border-mt-accent/20 bg-mt-50 p-5' : 'border-b border-amber-300 bg-amber-50 p-5'}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">{ready ? <CheckCircle2 className="mt-0.5 h-5 w-5 text-mt-accent" /> : <CircleAlert className="mt-0.5 h-5 w-5 text-amber-800" />}<div><div className="flex flex-wrap items-center gap-2"><p className="text-base font-semibold text-mt-ink">{release.release_name}</p><Badge variant="outline" className={ready ? 'border-mt-accent/25 bg-white text-mt-accent' : 'border-amber-400 bg-white text-amber-900'}>{ready ? 'Ready' : 'Review required'}</Badge></div><p className="mt-1 text-xs text-mt-ink-muted">Version {release.version} · Manifest {release.manifest_hash.slice(0, 12)}</p></div></div>
          <Button onClick={onPublish} disabled={!ready || publishing}>{publishing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PackageCheck className="mr-2 h-4 w-4" />}Publish Service</Button>
        </div>
      </div>

      <div className="grid grid-cols-3 divide-x divide-mt-border border-b border-mt-border sm:grid-cols-6">
        <Count label="Sources" value={counts.sources ?? 0} />
        <Count label="Systems" value={counts.systems ?? 0} />
        <Count label="Procedures" value={counts.procedures ?? 0} />
        <Count label="Experiences" value={counts.publishedResidentExperiences ?? 0} />
        <Count label="Access rules" value={counts.publishedAccessRequirements ?? 0} />
        <Count label="Scenarios" value={counts.scenarios ?? 0} />
      </div>

      <div className="space-y-4 p-5">
        {blockers.length > 0 && <IssueList title="Blocking issues" items={blockers} blocking />}
        {warnings.length > 0 && <IssueList title="Warnings" items={warnings} />}
        {blockers.length === 0 && warnings.length === 0 && <div className="flex items-start gap-3 rounded-ds-10 border border-mt-accent/20 bg-mt-50 p-3"><CheckCircle2 className="mt-0.5 h-4 w-4 text-mt-accent" /><p className="text-xs leading-5 text-mt-ink">All governed artefacts and assurance scenarios are ready. Publication will verify the manifest hash again to ensure nothing changed after preparation.</p></div>}
      </div>
    </Card>
  );
}

function IssueList({ title, items, blocking = false }: { title: string; items: Array<Record<string, unknown>>; blocking?: boolean }) {
  return <div><p className="text-xs font-semibold uppercase tracking-wide text-mt-ink-muted">{title}</p><ul className="mt-2 space-y-2">{items.map((item, index) => <li key={`${String(item.key ?? index)}-${index}`} className={blocking ? 'flex items-start gap-3 rounded-ds-10 border border-red-200 bg-red-50 p-3' : 'flex items-start gap-3 rounded-ds-10 border border-amber-200 bg-amber-50 p-3'}><CircleAlert className={blocking ? 'mt-0.5 h-4 w-4 shrink-0 text-red-700' : 'mt-0.5 h-4 w-4 shrink-0 text-amber-800'} /><div><p className="text-xs font-semibold text-mt-ink">{String(item.label ?? 'Readiness issue')}</p>{item.action && <p className="mt-1 text-[11px] leading-5 text-mt-ink-muted">{String(item.action)}</p>}</div></li>)}</ul></div>;
}
function Count({ label, value }: { label: string; value: number }) { return <div className="px-3 py-3 text-center"><p className="text-lg font-semibold text-mt-ink">{value}</p><p className="text-[10px] text-mt-ink-muted">{label}</p></div>; }
