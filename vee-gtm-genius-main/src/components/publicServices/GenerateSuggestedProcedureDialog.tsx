import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Database, Loader2, Sparkles, Workflow } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useActivePolicyDecisionModel } from '@/hooks/usePolicyPacks';
import { usePolicyPackAnalysis } from '@/hooks/usePolicyPackAnalysis';
import { useApplySuggestedProcedureCanvas } from '@/hooks/useSuggestedProcedureCanvas';
import { generateSuggestedProcedureCanvas, type SuggestedCapabilityRequirement } from '@/lib/suggestedProcedureCanvas';
import type { CanvasData } from '@/lib/procedureCanvas';
import { useToast } from '@/hooks/use-toast';

interface Props {
  procedureId: string;
  procedureName: string;
  serviceAreaId: string;
  currentCanvas: CanvasData | null | undefined;
  onApplied?: () => void;
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function firstText(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

function capabilityKey(value: unknown): string {
  const row = object(value);
  return firstText(row.capabilityKey, row.capability_key, row.key, row.id, row.name, row.capability);
}

function capabilityLabel(value: unknown, key: string): string {
  const row = object(value);
  return firstText(row.label, row.name, row.title, row.description)
    || key.split('.').pop()?.replace(/[_-]+/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase())
    || key;
}

function normaliseCapabilities(values: unknown[]): any[] {
  return values.map((value, index) => {
    const row = object(value);
    const key = capabilityKey(value);
    return {
      id: firstText(row.id, row.requirementId, row.requirement_id) || `analysis-capability-${index + 1}`,
      capabilityKey: key,
      label: capabilityLabel(value, key),
      description: firstText(row.description, row.purpose),
      required: row.required !== false,
      direction: row.direction === 'write' || row.direction === 'invoke' || row.direction === 'read'
        ? row.direction
        : undefined,
      operation: firstText(row.operation, row.action),
      inputs: Array.isArray(row.inputs) ? row.inputs : [],
      outputs: Array.isArray(row.outputs) ? row.outputs : [],
      // The initial generator creates reviewable connector placeholders from
      // policy requirements. The node remains configured:false until a service
      // designer binds it to a connected capability on the Canvas.
      available: true,
      permitted: true,
    };
  }).filter((value) => value.capabilityKey);
}

export function GenerateSuggestedProcedureDialog({
  procedureId,
  procedureName,
  serviceAreaId,
  currentCanvas,
  onApplied,
}: Props) {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();
  const activeModel = useActivePolicyDecisionModel(serviceAreaId);
  const analysis = usePolicyPackAnalysis(activeModel.data?.policy_pack_id);
  const apply = useApplySuggestedProcedureCanvas(serviceAreaId);
  const hasCanvas = Boolean(currentCanvas?.nodes?.length);

  const proposal = useMemo(() => {
    const integrationRequirements = analysis.data?.run?.blueprint?.integrationRequirements ?? [];
    const capabilities = normaliseCapabilities(integrationRequirements);
    const communication = capabilities.find((item) => /communication|notify|send_confirmation|send_update/i.test(item.capabilityKey ?? ''));
    const caseCapability = capabilities.find((item) => /(^|\.)case\.(create|open)|autonomy.*case/i.test(item.capabilityKey ?? ''));
    const operationalCapabilities = capabilities.filter((item) => item !== communication && item !== caseCapability);

    return generateSuggestedProcedureCanvas({
      procedureId,
      procedureName,
      serviceAreaId,
      policyPack: activeModel.data ? {
        id: activeModel.data.policy_pack_id,
        name: activeModel.data.pack_name,
        version: activeModel.data.pack_version,
        modelId: activeModel.data.decision_model_id,
        modelVersion: activeModel.data.model_version,
        modelHash: activeModel.data.model_hash,
      } : undefined,
      decisions: activeModel.data?.model?.decisions ?? [],
      rules: activeModel.data?.model?.rules ?? [],
      stages: analysis.data?.run?.blueprint?.procedureStages ?? [],
      capabilities: operationalCapabilities,
      caseBehaviour: caseCapability ? {
        enabled: true,
        connectorId: 'autonomy_cases',
        capabilityKey: caseCapability.capabilityKey,
        label: caseCapability.label || 'Create service case',
      } : undefined,
      communication: communication ? {
        enabled: true,
        channel: 'govuk_notify',
        capabilityKey: communication.capabilityKey,
        label: communication.label || 'Send confirmation and next steps',
      } : undefined,
    });
  }, [activeModel.data, analysis.data, procedureId, procedureName, serviceAreaId]);

  const loading = activeModel.isLoading || analysis.isLoading;
  const blockingGaps = proposal.gaps.filter((gap) => gap.severity === 'blocking');
  const sourceCount = analysis.data?.run?.source_count ?? 0;

  async function applyProposal() {
    try {
      await apply.mutateAsync({
        procedureId,
        canvas: proposal.canvas,
        inputManifest: proposal.inputManifest,
        summary: proposal.summary,
        gaps: proposal.gaps,
        sourceManifestHash: analysis.data?.run?.source_manifest_hash,
      });
      toast({
        title: 'Suggested procedure added to Canvas',
        description: 'Review every suggested node, bind connector capabilities and make the local operating choices before publication.',
      });
      setOpen(false);
      onApplied?.();
    } catch (error) {
      toast({
        title: 'Could not generate the procedure',
        description: error instanceof Error ? error.message : 'Something went wrong.',
        variant: 'destructive',
      });
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-11"
        onClick={() => setOpen(true)}
        disabled={hasCanvas}
        title={hasCanvas ? 'This procedure already has a Canvas. Controlled improvement proposals are delivered separately.' : undefined}
      >
        <Sparkles className="mr-2 h-4 w-4" />
        Generate suggested procedure
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Generate a suggested procedure</DialogTitle>
            <DialogDescription>
              Autonomy will create a reviewable first flow on the existing Procedure Canvas. It will not publish the service or replace the Canvas.
            </DialogDescription>
          </DialogHeader>

          {loading ? (
            <div className="flex items-center gap-3 rounded-ds-12 border border-mt-border bg-mt-surface-sunken p-5 text-sm text-mt-ink-muted">
              <Loader2 className="h-5 w-5 animate-spin text-mt-accent" />
              Resolving policy decisions and service requirements…
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-ds-12 border border-mt-border bg-mt-surface-sunken p-4">
                <div className="flex items-start gap-3">
                  <Workflow className="mt-0.5 h-5 w-5 text-mt-accent" />
                  <div>
                    <p className="text-sm font-semibold text-mt-ink">{procedureName}</p>
                    <p className="mt-1 text-xs leading-5 text-mt-ink-muted">
                      {activeModel.data
                        ? `${activeModel.data.pack_name} v${activeModel.data.pack_version} · ${sourceCount} governed source${sourceCount === 1 ? '' : 's'}`
                        : 'No active published policy model was resolved.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Summary value={proposal.summary.policyChecks} label="Policy checks" />
                <Summary value={proposal.summary.dataReads} label="Data reads" />
                <Summary value={proposal.summary.systemUpdates} label="System actions" />
                <Summary value={proposal.summary.humanReviews} label="Review routes" />
                <Summary value={proposal.summary.communications} label="Communications" />
                <Summary value={proposal.summary.nodes} label="Canvas nodes" />
              </div>

              <div className="rounded-ds-12 border border-mt-accent/20 bg-mt-50 p-4 text-sm text-mt-ink">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-mt-accent" />
                  <p className="leading-5">
                    Generated nodes are marked <strong>Suggested</strong>. Connector actions remain unconfigured until a designer selects an approved connection and reviews semantic mappings.
                  </p>
                </div>
              </div>

              {(proposal.gaps.length > 0 || !activeModel.data) && (
                <div className="rounded-ds-12 border border-amber-300 bg-amber-50 p-4">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" />
                    <div>
                      <p className="text-sm font-semibold text-amber-950">Review required</p>
                      <ul className="mt-2 space-y-1 text-xs leading-5 text-amber-900">
                        {!activeModel.data && <li>Publish an active policy pack to configure executable Policy checks.</li>}
                        {proposal.gaps.map((gap) => <li key={gap.key}>{gap.label}</li>)}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-2 rounded-ds-12 border border-mt-border p-4 text-xs leading-5 text-mt-ink-muted">
                <Database className="mt-0.5 h-4 w-4 shrink-0" />
                The initial generation action is available only for an empty draft. Existing procedures use the governed change-proposal and Canvas diff workflow rather than destructive regeneration.
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              onClick={applyProposal}
              disabled={loading || apply.isPending || proposal.canvas.nodes.length < 2 || blockingGaps.length > 0}
            >
              {apply.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Add suggestion to Canvas
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Summary({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-ds-10 border border-mt-border bg-white p-3">
      <p className="font-serif text-2xl text-mt-ink">{value}</p>
      <p className="mt-1 text-[11px] text-mt-ink-muted">{label}</p>
    </div>
  );
}
