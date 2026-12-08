import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import type { Edge, Node } from '@xyflow/react';
import { ShieldCheck } from 'lucide-react';
import { AlertTriangle, Check, ChevronRight, Plus, Trash2 } from '@/components/icons/ds';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { AncestorDataSidebar } from './AncestorDataSidebar';
import { NodeModalHeader, NodeModalLabel } from './NodeModalChrome';
import mountainsAsset from '@/assets/made-tech-mountains.jpg.asset.json';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  OUTCOME_AGENT_STEPS,
  OUTCOME_AGENT_DECISION_AREAS,
  OUTCOME_AGENT_AUTHORITY_LABELS,
  DEFAULT_OUTCOME_AGENT_DECISION_POLICY,
  DEFAULT_OUTCOME_AGENT_DELIVERABLES,
  outcomeAgentPolicyConflicts,
  type OutcomeAgentAuthorityLevel,
  type OutcomeAgentNodeData,
  type OutcomeAgentStep,
} from '@/types/outcomeAgentNode';
import { connectorAncestorVariables } from './connectorModalUtils';
import type { AgentContract, AgentDeliverableDefinition, CapabilityDefinition } from '@/types/agentic';
import { useAuth } from '@/contexts/AuthContext';
import { useCapabilityRegistryList } from '@/hooks/useCapabilityRegistry';
import { compileAgentContract } from '@/services/outcomeAgentCompilerService';
import { ancestorNodeIds, scopeCapabilitiesToProcedure } from '@/lib/agentic/capabilityScope';
import {
  discoverReadCapabilities,
  exposableNodes,
  toRegistrySyncPayload,
  type ExposableNode,
} from '@/lib/agentic/nodeCapabilityDiscovery';
import {
  createAgentContract,
  getAgentContract,
  publishAgentContract,
  runAgentSimulation,
  syncProcedureNodeCapabilities,
  updateAgentContract,
  type AgentSimulationOutcome,
} from '@/services/agentContractService';
import { toast } from '@/hooks/use-toast';

interface OutcomeAgentNodeModalProps {
  node: Node | null;
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: OutcomeAgentNodeData) => void;
  /** Governance scope. Without these the contract cannot be persisted. */
  organizationId?: string;
  serviceAreaId?: string;
  procedureReleaseId?: string;
  /** Canvas graph, used to establish capability provenance and ancestry. */
  nodes?: Node[];
  edges?: Edge[];
  /**
   * Marking an upstream node readable by the agent is a change to that node, so
   * the modal needs to write back to the graph as well as to itself.
   */
  onUpdateNodeData?: (id: string, patch: Record<string, unknown>) => void;
}

const STEP_LABELS: Record<OutcomeAgentStep, string> = {
  outcome: 'Outcome',
  capabilities: 'Available data',
  authority: 'Authority',
  deliverables: 'Deliverables',
  boundaries: 'Boundaries',
  completion: 'Completion',
  review: 'Review',
};

const DELIVERABLE_FORMATS: Array<{ value: AgentDeliverableDefinition['format']; label: string; hint: string }> = [
  { value: 'timeline', label: 'Timeline', hint: 'Dated events with sources and stated gaps' },
  { value: 'determination', label: 'Determination', hint: 'A finding with reasoning and evidence' },
  { value: 'markdown', label: 'Written response', hint: 'Prose for a person to review and send' },
  { value: 'json', label: 'Structured data', hint: 'Keyed values for another node to consume' },
];

function deliverableKeyFrom(label: string, taken: string[]): string {
  const base = label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'artefact';
  if (!taken.includes(base)) return base;
  let suffix = 2;
  while (taken.includes(`${base}_${suffix}`)) suffix += 1;
  return `${base}_${suffix}`;
}

export function OutcomeAgentNodeModal({
  node, open, onClose, onSave, organizationId, serviceAreaId, procedureReleaseId,
  nodes = [], edges = [], onUpdateNodeData,
}: OutcomeAgentNodeModalProps) {
  const { user } = useAuth();
  const [step, setStep] = useState<OutcomeAgentStep>('outcome');
  const [draft, setDraft] = useState<OutcomeAgentNodeData | null>(null);
  const [busy, setBusy] = useState<null | 'compile' | 'persist' | 'simulate' | 'publish' | 'sync'>(null);
  const [issues, setIssues] = useState<Array<{ path?: string; message?: string }>>([]);
  const [simulation, setSimulation] = useState<AgentSimulationOutcome | null>(null);
  const [syncReport, setSyncReport] = useState<{ synced: number; rejected: Array<{ capability_key: string; reason: string }> } | null>(null);
  const objectiveRef = useRef<HTMLTextAreaElement | null>(null);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);

  const { data: registryCapabilities, refetch: refetchRegistry } = useCapabilityRegistryList(organizationId, { enabled: true });

  const nodeId = node?.id ?? null;

  const ancestorVariables = useMemo(
    () => connectorAncestorVariables(node, nodes, edges),
    [node, nodes, edges],
  );
  const mentionMatches = useMemo(() => {
    if (mentionQuery === null) return [];
    const query = mentionQuery.toLowerCase();
    return ancestorVariables
      .filter((variable) => !query || `${variable.group} ${variable.label}`.toLowerCase().includes(query))
      .slice(0, 8);
  }, [ancestorVariables, mentionQuery]);

  // Rehydrate when a *different* node is opened. Keying on the node object
  // identity meant any parent re-render threw away in-progress configuration
  // and jumped the wizard back to step one.
  useEffect(() => {
    if (!open || !nodeId) return;
    const current = nodes.find((item) => item.id === nodeId);
    const data = (current?.data ?? {}) as unknown as OutcomeAgentNodeData;
    setDraft({
      ...data,
      deliverables: data.deliverables?.length
        ? data.deliverables
        : DEFAULT_OUTCOME_AGENT_DELIVERABLES.map((item) => ({ ...item })),
    });
    setStep('outcome');
    setIssues([]);
    setSimulation(null);
    setSyncReport(null);

    if (!data.contractId || !organizationId || !user?.id) return;
    let cancelled = false;
    void (async () => {
      const row = await getAgentContract({ organizationId, userId: user.id, id: data.contractId! });
      if (cancelled || !row) return;
      const validation = row.validation_summary ?? { valid: false, issues: [] };
      setIssues(validation.issues ?? []);
      if (row.simulation_status === 'passed') {
        setSimulation({
          status: 'passed',
          passedScenarios: 0,
          failedScenarios: 0,
          totalScenarios: 0,
          runId: row.last_simulation_run_id ?? '',
        });
      }
      setDraft((currentDraft) => currentDraft ? {
        ...currentDraft,
        draftContract: row.contract ?? currentDraft.draftContract,
        contractId: row.id,
        contractVersion: row.current_version,
        publishedVersion: row.published_version ?? undefined,
        contractStatus: row.status === 'published' ? 'published' : validation.valid ? 'valid' : 'blocked',
        validationIssueCount: validation.issues?.length ?? 0,
        deliverables: row.contract?.deliverables?.length ? row.contract.deliverables : currentDraft.deliverables,
      } : currentDraft);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the node identity only, deliberately
  }, [open, nodeId, organizationId, user?.id]);

  const scopeReady = Boolean(organizationId && serviceAreaId && procedureReleaseId && user?.id);

  // ── Upstream exposure ──────────────────────────────────────────────────────
  const ancestors = useMemo(
    () => (node ? new Set(ancestorNodeIds(node.id, edges.map((edge) => ({ source: edge.source, target: edge.target })))) : new Set<string>()),
    [node, edges],
  );
  const upstreamCandidates = useMemo<ExposableNode[]>(
    () => exposableNodes(nodes.map((item) => ({ id: item.id, type: item.type, data: item.data as Record<string, unknown> })))
      .filter((candidate) => ancestors.has(candidate.nodeId)),
    [nodes, ancestors],
  );

  const toggleExposure = (candidate: ExposableNode, exposed: boolean) => {
    if (candidate.implicit || !onUpdateNodeData) return;
    onUpdateNodeData(candidate.nodeId, { exposeToOutcomeAgent: exposed });
  };

  /** Register the canvas's read capabilities so they become grantable. */
  const syncCapabilities = useCallback(async (silent = false) => {
    if (!scopeReady) return;
    const discovered = discoverReadCapabilities(
      nodes
        .filter((item) => ancestors.has(item.id))
        .map((item) => ({ id: item.id, type: item.type, data: item.data as Record<string, unknown> })),
    );
    if (!discovered.length) {
      if (!silent) setSyncReport({ synced: 0, rejected: [] });
      return;
    }
    const result = await syncProcedureNodeCapabilities({
      organizationId: organizationId!,
      userId: user!.id,
      procedureReleaseId: procedureReleaseId!,
      capabilities: toRegistrySyncPayload(discovered),
    });
    setSyncReport({ synced: result.synced.length, rejected: result.rejected });
    await refetchRegistry();
  }, [ancestors, nodes, organizationId, procedureReleaseId, refetchRegistry, scopeReady, user]);

  // Register on open so the capabilities step reflects the canvas as it stands.
  useEffect(() => {
    if (!open || !scopeReady) return;
    void syncCapabilities(true).catch((error) => {
      console.error('[OutcomeAgentNodeModal] capability sync failed', error);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opening
  }, [open, nodeId, scopeReady]);

  const scopedCapabilities = useMemo(() => scopeCapabilitiesToProcedure({
    capabilities: registryCapabilities ?? [],
    procedureReleaseId,
    nodeIds: nodes.map((item) => item.id),
    ancestorNodeIds: [...ancestors],
  }), [registryCapabilities, procedureReleaseId, nodes, ancestors]);

  const capabilityIssues = useMemo(() => scopedCapabilities.filter((item) => item.issue), [scopedCapabilities]);

  const availableCapabilities = useMemo<CapabilityDefinition[]>(
    () => scopedCapabilities.filter((item) => !item.issue).map((item) => ({ ...item.capability })),
    [scopedCapabilities],
  );

  const index = OUTCOME_AGENT_STEPS.indexOf(step);
  const canContinue = step !== 'outcome' || Boolean(draft?.objective?.trim());
  const activeCapabilities = useMemo(
    () => draft?.capabilitySummaries?.filter((item) => item.authority !== 'prohibited') ?? [],
    [draft],
  );
  const policyConflicts = useMemo(() => draft ? outcomeAgentPolicyConflicts(draft) : [], [draft]);

  if (!node || !draft) return null;

  const update = (patch: Partial<OutcomeAgentNodeData>) => setDraft((current) => current ? { ...current, ...patch } : current);
  const decisionPolicy = { ...DEFAULT_OUTCOME_AGENT_DECISION_POLICY, ...(draft.decisionPolicy ?? {}) };
  const deliverables = draft.deliverables ?? [];

  const insertToken = (token: string) => {
    const field = objectiveRef.current;
    const value = draft.objective;
    const caret = field?.selectionStart ?? value.length;
    let start = caret;
    if (mentionQuery !== null) {
      const before = value.slice(0, caret);
      const at = before.lastIndexOf('@');
      if (at >= 0) start = at;
    }
    const nextValue = `${value.slice(0, start)}${token}${value.slice(caret)}`;
    update({ objective: nextValue });
    setMentionQuery(null);
    requestAnimationFrame(() => {
      field?.focus();
      const position = start + token.length;
      field?.setSelectionRange(position, position);
    });
  };

  const handleObjectiveChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const value = event.target.value;
    update({ objective: value });
    const before = value.slice(0, event.target.selectionStart ?? value.length);
    const match = before.match(/@([\w .-]*)$/);
    setMentionQuery(match ? match[1] : null);
  };

  const next = () => setStep(OUTCOME_AGENT_STEPS[Math.min(index + 1, OUTCOME_AGENT_STEPS.length - 1)]);
  const back = () => setStep(OUTCOME_AGENT_STEPS[Math.max(index - 1, 0)]);

  const withBusy = async (kind: NonNullable<typeof busy>, work: () => Promise<void>) => {
    setBusy(kind);
    try {
      await work();
    } catch (error) {
      toast({
        title: 'Agent Contract action failed',
        description: error instanceof Error ? error.message : String(error),
        variant: 'destructive',
      });
    } finally {
      setBusy(null);
    }
  };

  /** Everything the server needs to compile or re-clamp the contract. */
  const governanceInputs = () => ({
    policyControls: OUTCOME_AGENT_DECISION_AREAS.map((area) => ({
      id: `decision.${area.id}`,
      version: '1',
      description: area.label,
      effect: decisionPolicy[area.id],
    })),
    deliverables: deliverables.map((item) => ({ ...item })),
    humanEscalationEnabled: draft.humanEscalationEnabled,
  });

  const compile = () => withBusy('compile', async () => {
    if (!scopeReady) throw new Error('This canvas has no organisation, service area or procedure scope.');
    const proposal = await compileAgentContract({
      userId: user!.id,
      organisationId: organizationId!,
      serviceAreaId: serviceAreaId!,
      procedureReleaseId: procedureReleaseId!,
      label: draft.label,
      objective: draft.objective,
      availableCapabilities,
      ...governanceInputs(),
      existingContract: draft.draftContract,
    });
    const contract = proposal.contract;
    const byId = new Map(availableCapabilities.map((item) => [item.id, item]));
    update({
      draftContract: contract,
      capabilitySummaries: contract.capabilities.map((grant) => {
        const capability = byId.get(grant.capabilityId);
        return {
          capabilityId: grant.capabilityId,
          name: capability?.name ?? grant.capabilityId,
          sourceLabel: capability?.provider?.id ?? 'Capability registry',
          certification: capability?.certification ?? 'declared',
          authority: grant.authority,
          risk: capability?.risk ?? 'low',
          effect: capability?.effect ?? 'read',
        };
      }),
      deliverables: contract.deliverables?.length ? contract.deliverables : deliverables,
      compiledAt: new Date().toISOString(),
      contractStatus: 'draft',
      simulationStatus: 'stale',
    });
    setSimulation(null);
    setIssues([]);
    toast({ title: 'Agent Contract compiled', description: `${proposal.summary} Save, validate and test again before publishing.` });
  });

  /**
   * Persist the contract. The designer's authority choices, decision policy,
   * artefact declarations and escalation setting are all folded in here — they
   * used to be dropped on the floor, so the screen described one agent and the
   * runtime executed another.
   */
  const persist = () => withBusy('persist', async () => {
    if (!scopeReady) throw new Error('This canvas has no organisation, service area or procedure scope.');
    if (!draft.draftContract) throw new Error('Compile the outcome into an Agent Contract first.');

    const grantByCapability = new Map(draft.capabilitySummaries.map((item) => [item.capabilityId, item.authority]));
    const contract: AgentContract = {
      ...draft.draftContract,
      label: draft.label,
      objective: draft.objective,
      status: 'draft',
      capabilities: (draft.draftContract.capabilities ?? []).map((grant) => ({
        ...grant,
        authority: grantByCapability.get(grant.capabilityId) ?? grant.authority,
      })),
      controls: OUTCOME_AGENT_DECISION_AREAS.map((area) => ({
        controlId: `decision.${area.id}`,
        version: '1',
        effect: decisionPolicy[area.id],
      })),
      deliverables: deliverables.map((item) => ({ ...item })),
      escalation: {
        ...(draft.draftContract.escalation ?? {}),
        humanEscalationEnabled: draft.humanEscalationEnabled,
      },
      limits: { ...draft.draftContract.limits, maxActions: draft.maximumActions, maxCapabilityCalls: draft.maximumActions },
    };

    const row = draft.contractId
      ? await updateAgentContract({ organizationId: organizationId!, userId: user!.id, id: draft.contractId, label: draft.label, contract })
      : await createAgentContract({
          organizationId: organizationId!,
          userId: user!.id,
          serviceAreaId: serviceAreaId!,
          procedureReleaseId: procedureReleaseId!,
          canvasNodeId: node.id,
          label: draft.label,
          contract,
        });
    const validation = row.validation_summary ?? { valid: false, issues: [] };
    setIssues(validation.issues ?? []);
    setSimulation(null);
    update({
      draftContract: contract,
      contractId: row.id,
      contractVersion: row.current_version,
      publishedVersion: row.published_version ?? undefined,
      contractStatus: validation.valid ? 'valid' : 'blocked',
      simulationStatus: (row.simulation_status as OutcomeAgentNodeData['simulationStatus']) ?? 'stale',
      validationIssueCount: validation.issues?.length ?? 0,
    });
    toast({
      title: validation.valid ? 'Agent Contract saved and valid' : 'Agent Contract saved with issues',
      description: validation.valid ? 'Run the contract checks before publishing.' : `${validation.issues?.length ?? 0} validation issue(s) to resolve.`,
      variant: validation.valid ? undefined : 'destructive',
    });
  });

  const simulate = () => withBusy('simulate', async () => {
    if (!draft.contractId) throw new Error('Save the Agent Contract before checking it.');
    const outcome = await runAgentSimulation({ organizationId: organizationId!, userId: user!.id, agentContractId: draft.contractId });
    setSimulation(outcome);
    update({
      contractStatus: outcome.status === 'passed' ? 'valid' : 'blocked',
      simulationStatus: outcome.status === 'passed' ? 'passed' : 'failed',
    });
    toast({
      title: outcome.status === 'passed' ? 'Contract checks passed' : 'Contract checks failed',
      description: `${outcome.passedScenarios}/${outcome.totalScenarios} checks passed.`,
      variant: outcome.status === 'passed' ? undefined : 'destructive',
    });
  });

  const blockingConflicts = policyConflicts.filter((conflict) =>
    deliverables.find((item) => item.key === conflict.deliverableKey)?.required);
  const canPublish = scopeReady
    && Boolean(draft.contractId)
    && issues.length === 0
    && simulation?.status === 'passed'
    && blockingConflicts.length === 0;

  const publish = () => withBusy('publish', async () => {
    if (!canPublish) throw new Error('Validation, passing contract checks and no blocking policy conflicts are required before publication.');
    const row = await publishAgentContract({ organizationId: organizationId!, userId: user!.id, id: draft.contractId! });
    if (row.status !== 'published') throw new Error('The server did not confirm publication.');
    update({
      contractStatus: 'published',
      contractVersion: row.current_version,
      publishedVersion: row.published_version ?? row.current_version,
      simulationStatus: 'passed',
      validationIssueCount: 0,
    });
    toast({ title: 'Agent Contract published', description: `Version ${row.published_version ?? row.current_version} is now executable.` });
  });

  const save = () => {
    const status: OutcomeAgentNodeData['contractStatus'] = !draft.objective.trim()
      ? 'not_configured'
      : draft.contractStatus === 'published' && draft.publishedVersion === draft.contractVersion
        ? 'published'
        : draft.contractId
          ? (issues.length === 0 ? 'valid' : 'blocked')
          : 'draft';
    onSave(node.id, {
      ...draft,
      contractStatus: status,
      contractId: draft.contractId,
      contractVersion: draft.contractVersion,
      publishedVersion: draft.publishedVersion,
      simulationStatus: draft.simulationStatus ?? (simulation?.status === 'passed' ? 'passed' : 'not_run'),
      validationIssueCount: draft.objective.trim() ? issues.length : 1,
    });
  };

  // ── Deliverable editing ────────────────────────────────────────────────────
  const updateDeliverable = (key: string, patch: Partial<AgentDeliverableDefinition>) => {
    update({ deliverables: deliverables.map((item) => item.key === key ? { ...item, ...patch } : item) });
  };
  const addDeliverable = () => {
    const label = 'New artefact';
    update({
      deliverables: [...deliverables, {
        key: deliverableKeyFrom(label, deliverables.map((item) => item.key)),
        label,
        description: '',
        format: 'markdown',
        required: true,
      }],
    });
  };
  const removeDeliverable = (key: string) => {
    update({ deliverables: deliverables.filter((item) => item.key !== key) });
  };

  const unresolvedObjectiveTokens = [...draft.objective.matchAll(/\{\{([^}]+)\}\}/g)]
    .map((match) => match[0])
    .filter((token) => !ancestorVariables.some((variable) => variable.token === token));

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value) onClose(); }}>
      <DialogContent className="flex h-[92vh] max-h-[92vh] max-w-5xl flex-col overflow-hidden p-0">
        <NodeModalHeader
          logoUrl={mountainsAsset.url}
          title="Outcome Agent"
          badge="Agent"
          description="Give one bounded agent responsibility for achieving a clear outcome."
        />

        <div className="grid min-h-0 flex-1 grid-cols-[1fr_300px]">
          <main className="flex min-h-0 min-w-0 flex-col">
            <nav className="flex shrink-0 items-center gap-1 overflow-x-auto border-b px-6 py-3">
              {OUTCOME_AGENT_STEPS.map((item, itemIndex) => (
                <button
                  key={item}
                  type="button"
                  className={`flex shrink-0 items-center gap-1.5 rounded-ds-8 px-2 py-1.5 text-xs font-medium transition-colors hover:bg-[#E9F7F2] ${item === step ? 'bg-[#E9F7F2] text-[#0F766E]' : itemIndex < index ? 'text-[#0F766E]' : 'text-muted-foreground'}`}
                  onClick={() => setStep(item)}
                >
                  {itemIndex < index ? <Check className="h-3.5 w-3.5" /> : <span className="flex h-5 w-5 items-center justify-center rounded-full border text-[10px]">{itemIndex + 1}</span>}
                  {STEP_LABELS[item]}
                </button>
              ))}
            </nav>

            <section className="min-h-0 flex-1 overflow-y-auto p-7">

              {step === 'outcome' && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-xl font-semibold">What outcome should this agent achieve?</h3>
                    <p className="mt-1 text-sm text-muted-foreground">Write naturally. Autonomy will turn this into a governed Agent Contract.</p>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Agent name</label>
                    <Input value={draft.label} onChange={(event) => update({ label: event.target.value })} placeholder="Investigate Stage 1 complaint" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Outcome</label>
                    <div className="relative">
                      <Textarea
                        ref={objectiveRef}
                        className="min-h-48 resize-none text-sm leading-6"
                        value={draft.objective}
                        onChange={handleObjectiveChange}
                        onBlur={() => window.setTimeout(() => setMentionQuery(null), 120)}
                        placeholder="Build a timeline of what happened from the complaint and the tenancy, repairs and contact history retrieved earlier. Decide whether the complaint should be upheld, and draft a Stage 1 response for a case worker to review."
                      />
                      {mentionQuery !== null && mentionMatches.length > 0 && (
                        <div className="absolute bottom-2 left-2 right-2 z-20 max-h-52 overflow-y-auto rounded-ds-8 border bg-background shadow-card-lg">
                          {mentionMatches.map((variable) => (
                            <button
                              key={variable.token}
                              type="button"
                              className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs hover:bg-[#E9F7F2]"
                              onMouseDown={(event) => { event.preventDefault(); insertToken(variable.token); }}
                            >
                              <span className="truncate font-medium">{variable.label}</span>
                              <span className="shrink-0 text-[10px] uppercase tracking-wide text-muted-foreground">{variable.group}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Describe the result, not a sequence of implementation steps. Type <span className="font-medium">@</span> or click any item under Available data to reference upstream information — tokens are resolved against the live run.
                    </p>
                    {unresolvedObjectiveTokens.length > 0 && (
                      <p className="text-xs text-[#7A4E00]">
                        These tokens do not match any upstream node and will stay literal at run time: {unresolvedObjectiveTokens.join(', ')}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-ds-12 border bg-muted/20 px-4 py-3">
                    <p className="text-xs text-muted-foreground">
                      {scopeReady
                        ? `${availableCapabilities.length} approved capabilities are available to this procedure.`
                        : 'Open this canvas inside a service area so the contract can be governed and saved.'}
                    </p>
                    <Button size="sm" onClick={compile} disabled={!scopeReady || !draft.objective.trim() || busy !== null}>
                      {busy === 'compile' ? 'Compiling…' : 'Compile contract'}
                    </Button>
                  </div>
                </div>
              )}

              {step === 'capabilities' && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-xl font-semibold">What can it read?</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Choose which earlier steps this agent may read, then set how much authority it has over each. Raw APIs and credentials are never exposed.
                    </p>
                  </div>

                  <div className="space-y-3">
                    <NodeModalLabel>Earlier steps in this Procedure</NodeModalLabel>
                    {upstreamCandidates.length === 0 ? (
                      <p className="rounded-ds-12 border border-dashed p-5 text-xs leading-5 text-muted-foreground">
                        Nothing runs before this agent yet. Connect a data source, a classification step or a case record upstream, and it will appear here.
                      </p>
                    ) : upstreamCandidates.map((candidate) => (
                      <div key={candidate.nodeId} className="flex flex-wrap items-center justify-between gap-3 rounded-ds-12 border p-4">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold">{candidate.label}</p>
                          <p className="text-xs text-muted-foreground">
                            {candidate.implicit
                              ? 'Data source · always available to an agent in this Procedure'
                              : `${candidate.nodeType.replace(/Node$/, '')} · reading this step's output is a governance decision`}
                          </p>
                        </div>
                        {candidate.implicit ? (
                          <span className="flex items-center gap-1.5 text-xs text-[#0F766E]"><ShieldCheck className="h-3.5 w-3.5" /> Available</span>
                        ) : (
                          <Switch
                            checked={candidate.exposed}
                            disabled={!onUpdateNodeData}
                            onCheckedChange={(checked) => toggleExposure(candidate, checked)}
                          />
                        )}
                      </div>
                    ))}
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs text-muted-foreground">
                        {syncReport
                          ? `${syncReport.synced} capability record${syncReport.synced === 1 ? '' : 's'} registered and certified for agent reads.`
                          : 'Approved steps are registered in the capability registry before they can be granted.'}
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!scopeReady || busy !== null}
                        onClick={() => withBusy('sync', async () => { await syncCapabilities(false); })}
                      >
                        {busy === 'sync' ? 'Registering…' : 'Refresh available data'}
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <NodeModalLabel>Granted authority</NodeModalLabel>
                    {draft.capabilitySummaries.length === 0 ? (
                      <div className="space-y-3 rounded-ds-12 border border-dashed p-6">
                        <ShieldCheck className="h-7 w-7 text-[#0F766E]" />
                        <p className="text-sm font-medium">Nothing is granted yet</p>
                        <p className="text-xs leading-5 text-muted-foreground">
                          Approve the steps above, then compile the outcome. Autonomy proposes an authority for each source, and you can lower or raise it here before saving.
                        </p>
                        <Button size="sm" variant="outline" onClick={() => setStep('outcome')}>Back to the outcome</Button>
                      </div>
                    ) : draft.capabilitySummaries.map((capability) => (
                      <div key={capability.capabilityId} className="flex flex-wrap items-center justify-between gap-3 rounded-ds-12 border p-4">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold">{capability.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {capability.effect} · {capability.risk} risk · certified {capability.certification.replace(/_/g, ' ')}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {(['inspect', 'propose', 'approval_required', 'prohibited'] as OutcomeAgentAuthorityLevel[]).map((level) => {
                            const active = capability.authority === level;
                            return (
                              <button
                                key={level}
                                type="button"
                                onClick={() => update({
                                  capabilitySummaries: draft.capabilitySummaries.map((item) =>
                                    item.capabilityId === capability.capabilityId ? { ...item, authority: level } : item),
                                })}
                                className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${active ? 'border-[#0F766E] bg-[#E9F7F2] text-[#0F766E]' : 'text-muted-foreground hover:bg-muted'}`}
                              >
                                {OUTCOME_AGENT_AUTHORITY_LABELS[level]}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                    {draft.capabilitySummaries.length > 0 && (
                      <p className="text-xs text-muted-foreground">
                        Authority set here is written into the contract when you save it, and re-clamped by the server against each capability's certification.
                      </p>
                    )}
                  </div>

                  {capabilityIssues.length > 0 && (
                    <div className="space-y-2 rounded-ds-12 border border-[#E4B769]/60 bg-[#FDF6E7] p-4">
                      <p className="flex items-center gap-2 text-sm font-semibold text-[#7A4E00]">
                        <AlertTriangle className="h-4 w-4" /> Not available to this agent
                      </p>
                      {capabilityIssues.map((item) => (
                        <p key={item.capability.id} className="text-xs text-[#7A4E00]">
                          <span className="font-medium">{item.capability.name}</span> · {item.issue}
                        </p>
                      ))}
                    </div>
                  )}

                  {syncReport?.rejected.length ? (
                    <div className="space-y-2 rounded-ds-12 border border-[#E4B769]/60 bg-[#FDF6E7] p-4">
                      <p className="text-sm font-semibold text-[#7A4E00]">Not registered</p>
                      {syncReport.rejected.map((item) => (
                        <p key={item.capability_key} className="text-xs text-[#7A4E00]">{item.capability_key} · {item.reason}</p>
                      ))}
                    </div>
                  ) : null}
                </div>
              )}

              {step === 'authority' && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-xl font-semibold">What decisions can it make?</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Set the authority for each governed decision area. Every action the agent proposes is checked against these at run time, and the decision is recorded on the audit trail.
                    </p>
                  </div>
                  <div className="space-y-3">
                    {OUTCOME_AGENT_DECISION_AREAS.map((area) => (
                      <div key={area.id} className="flex flex-wrap items-center justify-between gap-3 rounded-ds-12 border p-4">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold">{area.label}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">{area.description}</p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {area.options.map((level) => {
                            const active = decisionPolicy[area.id] === level;
                            return (
                              <button
                                key={level}
                                type="button"
                                onClick={() => update({ decisionPolicy: { ...decisionPolicy, [area.id]: level } })}
                                className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${active ? 'border-[#0F766E] bg-[#E9F7F2] text-[#0F766E]' : 'text-muted-foreground hover:bg-muted'}`}
                              >
                                {OUTCOME_AGENT_AUTHORITY_LABELS[level]}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                  {policyConflicts.length > 0 && (
                    <div className="space-y-2 rounded-ds-12 border border-[#E4B769]/60 bg-[#FDF6E7] p-4">
                      <p className="flex items-center gap-2 text-sm font-semibold text-[#7A4E00]">
                        <AlertTriangle className="h-4 w-4" /> These settings block a required artefact
                      </p>
                      {policyConflicts.map((conflict) => (
                        <p key={`${conflict.deliverableKey}-${conflict.area}`} className="text-xs text-[#7A4E00]">{conflict.message}</p>
                      ))}
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Perform authority is never granted in this phase: the agent may inspect, propose or request approval, and a person decides. Writes to any connected system are prohibited by the contract's write ceiling.
                  </p>
                </div>
              )}

              {step === 'deliverables' && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-xl font-semibold">What must it hand back?</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      These are the artefacts the agent produces. A run cannot complete until every required one is drafted, and later nodes reference them by name.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {deliverables.map((deliverable) => (
                      <div key={deliverable.key} className="space-y-3 rounded-ds-12 border p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-2">
                            <Input
                              value={deliverable.label}
                              onChange={(event) => updateDeliverable(deliverable.key, { label: event.target.value })}
                              className="h-9 text-sm font-semibold"
                            />
                            <code className="text-[10px] text-muted-foreground">{`{{${node.id}.${deliverable.key}}}`}</code>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeDeliverable(deliverable.key)}
                            className="rounded-ds-8 p-2 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                            aria-label={`Remove ${deliverable.label}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <Textarea
                          value={deliverable.description}
                          onChange={(event) => updateDeliverable(deliverable.key, { description: event.target.value })}
                          placeholder="What this artefact must contain, and what it must not claim."
                          className="min-h-16 resize-none text-xs leading-5"
                        />
                        <div className="flex flex-wrap items-center gap-1.5">
                          {DELIVERABLE_FORMATS.map((format) => (
                            <button
                              key={format.value}
                              type="button"
                              title={format.hint}
                              onClick={() => updateDeliverable(deliverable.key, { format: format.value })}
                              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${deliverable.format === format.value ? 'border-[#0F766E] bg-[#E9F7F2] text-[#0F766E]' : 'text-muted-foreground hover:bg-muted'}`}
                            >
                              {format.label}
                            </button>
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center gap-5 border-t pt-3">
                          <label className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Switch
                              checked={deliverable.required}
                              onCheckedChange={(checked) => updateDeliverable(deliverable.key, { required: checked })}
                            />
                            Required to complete
                          </label>
                          <label className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Switch
                              checked={deliverable.residentFacing === true}
                              onCheckedChange={(checked) => updateDeliverable(deliverable.key, { residentFacing: checked })}
                            />
                            Written for a resident
                          </label>
                        </div>
                      </div>
                    ))}
                    <Button size="sm" variant="outline" onClick={addDeliverable}>
                      <Plus className="mr-1 h-3.5 w-3.5" /> Add an artefact
                    </Button>
                  </div>

                  {policyConflicts.length > 0 && (
                    <div className="space-y-2 rounded-ds-12 border border-[#E4B769]/60 bg-[#FDF6E7] p-4">
                      <p className="flex items-center gap-2 text-sm font-semibold text-[#7A4E00]">
                        <AlertTriangle className="h-4 w-4" /> Blocked by the current authority settings
                      </p>
                      {policyConflicts.map((conflict) => (
                        <p key={`${conflict.deliverableKey}-${conflict.area}`} className="text-xs text-[#7A4E00]">{conflict.message}</p>
                      ))}
                      <Button size="sm" variant="outline" onClick={() => setStep('authority')}>Review authority</Button>
                    </div>
                  )}

                  <p className="text-xs text-muted-foreground">
                    Everything the agent drafts is a proposal for a person to check. Nothing here is sent, and nothing here closes a case.
                  </p>
                </div>
              )}

              {step === 'boundaries' && (
                <div className="space-y-5">
                  <h3 className="text-xl font-semibold">Where must it stop?</h3>
                  <div className="rounded-ds-12 border p-5">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold">Human escalation</p>
                        <p className="text-xs text-muted-foreground">
                          When on, a run that cannot safely finish hands to a person and ends as escalated. When off, it ends blocked and the Procedure step fails.
                        </p>
                      </div>
                      <Switch checked={draft.humanEscalationEnabled} onCheckedChange={(checked) => update({ humanEscalationEnabled: checked })} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Maximum actions</label>
                    <Input type="number" min={1} max={25} value={draft.maximumActions} onChange={(event) => update({ maximumActions: Math.max(1, Math.min(25, Number(event.target.value) || 1)) })} />
                    <p className="text-xs text-muted-foreground">
                      Every read, draft, denial and completion check counts as one action. An investigation over three sources with three artefacts typically needs eight to twelve.
                    </p>
                  </div>
                </div>
              )}

              {step === 'completion' && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-xl font-semibold">How will completion be proven?</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      A run only ends when these checks are satisfied, or the agent escalates to a person. Required artefacts are enforced: the agent cannot declare success while one is undrafted.
                    </p>
                  </div>

                  {draft.draftContract?.completion?.criteria?.length ? (
                    <div className="space-y-3">
                      {draft.draftContract.completion.criteria.map((criterion) => (
                        <div key={criterion.id} className="rounded-ds-12 border p-4">
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-sm font-medium leading-6">{criterion.description}</p>
                            <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide">
                              {criterion.mandatory ? 'Required' : 'Optional'}
                            </span>
                          </div>
                          {criterion.onFailure && (
                            <p className="mt-2 text-xs text-muted-foreground">If it is not met: {criterion.onFailure.replace('_', ' ')}.</p>
                          )}
                        </div>
                      ))}
                      <div className="rounded-ds-12 border p-4">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Run can end as</p>
                        <p className="mt-2 text-sm capitalize">{(draft.draftContract.completion.terminalStates ?? []).join(' · ') || 'Completed · escalated · blocked'}</p>
                      </div>
                      {(draft.draftContract.escalation?.conditions?.length ?? 0) > 0 && (
                        <div className="rounded-ds-12 border p-4">
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">It must escalate when</p>
                          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                            {draft.draftContract!.escalation!.conditions!.map((condition) => (
                              <li key={condition}>• {condition}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3 rounded-ds-12 border border-dashed p-6">
                      <p className="text-sm font-medium">No completion checks yet</p>
                      <p className="text-xs leading-5 text-muted-foreground">
                        Describe the outcome and compile the contract. Autonomy will then propose the evidence required to call the work done, the states a run may end in, and when it must hand back to a person.
                      </p>
                      <Button size="sm" variant="outline" onClick={() => setStep('outcome')}>Back to the outcome</Button>
                    </div>
                  )}
                </div>
              )}

              {step === 'review' && (
                <div className="space-y-5">
                  <h3 className="text-xl font-semibold">Review the delegated responsibility</h3>
                  <div className="rounded-ds-12 border p-5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Outcome</p>
                    <p className="mt-2 text-sm leading-6">{draft.objective || 'No outcome described.'}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-ds-12 border p-4"><p className="text-2xl font-semibold">{activeCapabilities.length}</p><p className="text-xs text-muted-foreground">Readable sources</p></div>
                    <div className="rounded-ds-12 border p-4"><p className="text-2xl font-semibold">{deliverables.filter((item) => item.required).length}</p><p className="text-xs text-muted-foreground">Required artefacts</p></div>
                    <div className="rounded-ds-12 border p-4"><p className="text-2xl font-semibold">{draft.maximumActions}</p><p className="text-xs text-muted-foreground">Maximum actions</p></div>
                    <div className="rounded-ds-12 border p-4"><p className="text-2xl font-semibold">{draft.humanEscalationEnabled ? 'On' : 'Off'}</p><p className="text-xs text-muted-foreground">Human escalation</p></div>
                  </div>

                  {blockingConflicts.length > 0 && (
                    <div className="space-y-2 rounded-ds-12 border border-[#E4B769]/60 bg-[#FDF6E7] p-4">
                      <p className="flex items-center gap-2 text-sm font-semibold text-[#7A4E00]">
                        <AlertTriangle className="h-4 w-4" /> Resolve before publishing
                      </p>
                      {blockingConflicts.map((conflict) => (
                        <p key={`${conflict.deliverableKey}-${conflict.area}`} className="text-xs text-[#7A4E00]">{conflict.message}</p>
                      ))}
                    </div>
                  )}

                  <div className="space-y-3 rounded-ds-12 border p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold">Governance</p>
                        <p className="text-xs text-muted-foreground">Validation and passing contract checks are required before this agent can execute.</p>
                      </div>
                      <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-semibold capitalize">{draft.contractStatus.replace('_', ' ')}</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={persist} disabled={!scopeReady || !draft.draftContract || busy !== null}>
                        {busy === 'persist' ? 'Saving…' : draft.contractId ? 'Save and validate' : 'Create contract'}
                      </Button>
                      <Button size="sm" variant="outline" onClick={simulate} disabled={!draft.contractId || issues.length > 0 || busy !== null}>
                        {busy === 'simulate' ? 'Checking…' : 'Run contract checks'}
                      </Button>
                      <Button size="sm" onClick={publish} disabled={!canPublish || busy !== null}>
                        {busy === 'publish' ? 'Publishing…' : 'Publish contract'}
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Contract checks inspect the compiled contract — its grants, limits, escalation policy and artefact declarations. They do not execute the agent.
                    </p>
                    {draft.contractId && (
                      <p className="text-xs text-muted-foreground">Contract {draft.contractId.slice(0, 8)} · version {draft.contractVersion ?? 1}</p>
                    )}
                    {simulation && (
                      <p className={`text-xs ${simulation.status === 'passed' ? 'text-[#0F766E]' : 'text-destructive'}`}>
                        Contract checks {simulation.status}: {simulation.passedScenarios}/{simulation.totalScenarios} passed.
                      </p>
                    )}
                    {issues.length > 0 && (
                      <ul className="space-y-1 rounded-ds-8 bg-destructive/5 p-3 text-xs text-destructive">
                        {issues.map((issue, issueIndex) => (
                          <li key={`${issue.path ?? 'issue'}-${issueIndex}`}>{issue.path ? `${issue.path}: ` : ''}{issue.message}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </section>

            <footer className="flex items-center justify-between border-t px-6 py-4">
              <Button variant="ghost" onClick={index === 0 ? onClose : back}>{index === 0 ? 'Cancel' : 'Back'}</Button>
              {step === 'review' ? (
                <Button onClick={save}>Save Outcome Agent</Button>
              ) : (
                <Button onClick={next} disabled={!canContinue}>Continue <ChevronRight className="ml-1 h-4 w-4" /></Button>
              )}
            </footer>
          </main>

          <aside className="hidden min-h-0 min-w-0 flex-col gap-4 overflow-y-auto border-l border-border/30 bg-[#F8F8FF] px-5 py-5 lg:flex">
            <AncestorDataSidebar
              node={node}
              nodes={nodes}
              edges={edges}
              onInsertToken={(token) => { setStep('outcome'); insertToken(token); }}
            />

            <NodeModalLabel>Autonomy understands</NodeModalLabel>
            <div className="space-y-5">
              <div>
                <p className="text-xs font-semibold">Primary outcome</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{draft.objective || 'Describe the outcome to see a structured interpretation.'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold">It must hand back</p>
                {deliverables.length === 0 ? (
                  <p className="mt-2 text-xs text-muted-foreground">No artefacts declared yet.</p>
                ) : (
                  <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                    {deliverables.map((item) => (
                      <li key={item.key}>• {item.label}{item.required ? '' : ' (optional)'}</li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <p className="text-xs font-semibold">Current boundary</p>
                <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                  <li>• This procedure only</li>
                  <li>• Maximum {draft.maximumActions} actions</li>
                  <li>• No writes to any system</li>
                  <li>• Human escalation {draft.humanEscalationEnabled ? 'enabled' : 'disabled'}</li>
                </ul>
              </div>
              <div>
                <p className="text-xs font-semibold">Status</p>
                <p className="mt-2 text-xs capitalize text-muted-foreground">{draft.contractStatus.replace('_', ' ')}</p>
              </div>
            </div>
          </aside>
        </div>
      </DialogContent>
    </Dialog>
  );
}
