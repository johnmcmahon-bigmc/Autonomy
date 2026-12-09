import { useState } from 'react';
import { CheckCircle2, ChevronRight, CircleAlert, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { PremiumIconTile } from '@/components/autonomy/ui/PremiumServiceComponents';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PublishIcon } from '@/components/publicServices/ServiceActionIcons';
import type { AutonomyServiceRow } from '@/hooks/useAutonomyServices';
import { usePublishServiceAccessPolicies, useServiceExperienceDesign, type PublishedServiceAccessResult } from '@/hooks/useServiceAccessDesign';
import { useToast } from '@/hooks/use-toast';


export function PublishServiceAccessAction({ service }: { service: AutonomyServiceRow }) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<PublishedServiceAccessResult | null>(null);
  const design = useServiceExperienceDesign(service.id);
  const publish = usePublishServiceAccessPolicies(service.id);
  const { toast } = useToast();
  const confirmed = design.data?.accessRequirements.filter((requirement) => requirement.review_status === 'confirmed') ?? [];
  const alreadyPublished = confirmed.filter((requirement) => requirement.published_policy_id).length;
  const protectedRequirements = confirmed.filter((requirement) =>
    requirement.minimum_identity_assurance !== 'I0'
    || requirement.required_relationships.length > 0
    || requirement.required_resource_bindings.length > 0
    || requirement.action_confirmation_required,
  );
  const methods = design.data?.authenticationMethods ?? [];
  const ready = confirmed.length > 0 && (protectedRequirements.length === 0 || methods.length > 0);

  async function handlePublish() {
    try {
      const published = await publish.mutateAsync();
      setResult(published);
      toast({
        title: `${published.published} runtime access rule${published.published === 1 ? '' : 's'} published`,
        description: published.warnings.length ? `${published.warnings.length} warning${published.warnings.length === 1 ? '' : 's'} still need review.` : 'The Service-scoped rules are available to the runtime authorisation gateway.',
      });
    } catch (error) {
      toast({ title: 'Access rules could not be published', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' });
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="autonomy-action-row flex w-full items-center gap-3 px-3.5 py-2.5 text-left">
        <PremiumIconTile icon={<PublishIcon />} />
        <span className="min-w-0 flex-1 text-sm font-semibold text-mt-ink">Publish</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-mt-ink-subtle" />
      </button>
      <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setResult(null); }}>

        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Publish runtime access rules</DialogTitle>
            <DialogDescription>
              Convert the confirmed Service design into versioned policies enforced by the runtime capability gateway. Workspace owner or administrator permission is required.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <StatusRow label="Confirmed capability requirements" ready={confirmed.length > 0} detail={`${confirmed.length} confirmed · ${alreadyPublished} currently linked to a published policy`} />
            <StatusRow label="Protected capabilities" ready={protectedRequirements.length === 0 || methods.length > 0} detail={protectedRequirements.length ? `${protectedRequirements.length} require identity, relationship, record binding or action confirmation · ${methods.length} authentication method${methods.length === 1 ? '' : 's'} available` : 'No protected resident capability is currently configured'} />
            <StatusRow label="Service scoping" ready detail="Rules are scoped to this Service and, where configured, the individual procedure. They do not grant blanket access across the Service Area." />

            <div className="rounded-ds-12 border border-mt-accent/20 bg-mt-50 p-4">
              <div className="flex items-start gap-3"><Lock className="mt-0.5 h-5 w-5 text-mt-accent" /><div><p className="text-sm font-semibold text-mt-ink">The runtime remains default-deny</p><p className="mt-1 text-xs leading-5 text-mt-ink-muted">Publishing creates new immutable policy versions and supersedes the previous rules for the same Service capability. A request without matching Service and procedure context cannot use a Service-scoped rule.</p></div></div>
            </div>


            {result && (
              <div className="rounded-ds-12 border border-mt-border bg-mt-surface-sunken p-4">
                <p className="text-sm font-semibold text-mt-ink">Publication complete</p>
                <p className="mt-1 text-xs text-mt-ink-muted">{result.published} policy version{result.published === 1 ? '' : 's'} published at {new Date(result.publishedAt).toLocaleString()}.</p>
                {result.warnings.length > 0 && <ul className="mt-3 space-y-2">{result.warnings.map((warning, index) => <li key={index} className="flex items-start gap-2 text-xs leading-5 text-amber-950"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" />{warning.message}</li>)}</ul>}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Close</Button>
            <Button onClick={handlePublish} disabled={!ready || publish.isPending}>
              {publish.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PublishIcon className="mr-2 h-4 w-4" />}
              Publish access rules
            </Button>
          </DialogFooter>

        </DialogContent>
      </Dialog>
    </>
  );
}

function StatusRow({ label, ready, detail }: { label: string; ready: boolean; detail: string }) {
  return (
    <div className="flex items-start gap-3 rounded-ds-10 border border-mt-border bg-white p-3">
      {ready ? <CheckCircle2 className="mt-0.5 h-4 w-4 text-mt-accent" /> : <CircleAlert className="mt-0.5 h-4 w-4 text-amber-800" />}
      <div className="min-w-0 flex-1"><div className="flex items-center gap-2"><p className="text-sm font-semibold text-mt-ink">{label}</p><Badge variant="outline" className={ready ? 'border-mt-accent/25 bg-mt-50 text-mt-accent' : 'border-amber-300 bg-amber-50 text-amber-900'}>{ready ? 'Ready' : 'Required'}</Badge></div><p className="mt-1 text-xs leading-5 text-mt-ink-muted">{detail}</p></div>
    </div>
  );
}
