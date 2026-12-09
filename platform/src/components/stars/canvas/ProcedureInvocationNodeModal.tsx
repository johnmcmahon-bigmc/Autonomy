import { useEffect, useMemo, useState } from 'react';
import type { Node } from '@xyflow/react';
import { useParams } from 'react-router-dom';
import { Rocket, AlertTriangle, Database, FileCheck2, Loader2, RefreshCw } from 'lucide-react';
import { Check } from '@/components/icons/ds';
import { cn } from '@/lib/utils';
import {
  ConversationModalShell,
  MetaLabel,
  ModalCard,
  SidebarNote,
  TokenRow,
} from './conversationModalKit';
import { useServiceAreaProcedures } from '@/hooks/useServiceAreaProcedures';
import { useProcedureResidentExperience } from '@/hooks/useProcedureResidentExperience';
import { useServiceArea } from '@/hooks/useServiceAreas';

const ACCENT = '#0E7490';

interface Props {
  node: Node | null;
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

const START_CONDITIONS: { id: string; label: string }[] = [
  { id: 'fields_complete', label: 'Blocking facts resolved' },
  { id: 'authenticated', label: 'Required assurance achieved' },
  { id: 'property_confirmed', label: 'Property confirmed where required' },
  { id: 'consent_captured', label: 'Required consent captured' },
  { id: 'confidence_ok', label: 'Confidence above threshold' },
];

const EXECUTION_OPTS: { id: string; label: string }[] = [
  { id: 'start_async', label: 'Start asynchronous DAG' },
  { id: 'continue_in_convo', label: 'Continue updates in conversation' },
  { id: 'create_audit', label: 'Create audit event' },
  { id: 'create_case', label: 'Apply contract case behaviour' },
];

interface InvCfg {
  procedureId: string;
  contractMode: 'pinned' | 'latest_published';
  conditions: Record<string, boolean>;
  execution: Record<string, boolean>;
  handoffMessage: string;
}

function defaults(keys: { id: string }[], on = true): Record<string, boolean> {
  return Object.fromEntries(keys.map((key) => [key.id, on]));
}

function toCfg(raw: Record<string, unknown>): InvCfg {
  return {
    procedureId: String(raw.procedureId ?? raw.procedureKey ?? ''),
    contractMode: raw.contractMode === 'latest_published' ? 'latest_published' : 'pinned',
    conditions: (raw.conditions as Record<string, boolean>) ?? defaults(START_CONDITIONS),
    execution: (raw.execution as Record<string, boolean>) ?? defaults(EXECUTION_OPTS),
    handoffMessage: String(raw.handoffMessage ?? 'Thanks. Your information has been submitted and I’ll keep you updated here.'),
  };
}

function acquisitionLabel(fact: Record<string, any>) {
  const mode = fact.acquisition?.mode ?? (fact.residentAskable === false ? 'staff' : 'ask');
  return String(mode).replace(/_/g, ' ');
}

export function ProcedureInvocationNodeModal({ node, open, onClose, onSave }: Props) {
  const { areaId, procedureId: currentProcedureId } = useParams<{ areaId?: string; procedureId?: string }>();
  const { data: serviceArea } = useServiceArea(areaId);
  const { data: procedures = [], isLoading: proceduresLoading, error: proceduresError, refetch: refetchProcedures } = useServiceAreaProcedures(open ? serviceArea?.id : undefined);
  const [cfg, setCfg] = useState<InvCfg>(() => toCfg(node?.data as Record<string, unknown> ?? {}));

  useEffect(() => {
    if (node) setCfg(toCfg(node.data as Record<string, unknown>));
  }, [node?.id]);

  const eligibleProcedures = useMemo(() => procedures.filter((procedure) => {
    const available = procedure.status === 'staged' || procedure.status === 'live';
    const isCurrentProcedure = procedure.id === currentProcedureId || procedure.star_definition_id === currentProcedureId;
    return available && !isCurrentProcedure;
  }), [procedures, currentProcedureId]);
  const selected = useMemo(() => {
    return eligibleProcedures.find((procedure) => procedure.id === cfg.procedureId)
      ?? eligibleProcedures.find((procedure) => procedure.procedure_key === cfg.procedureId)
      ?? eligibleProcedures[0];
  }, [eligibleProcedures, cfg.procedureId]);

  useEffect(() => {
    if (selected && cfg.procedureId !== selected.id) setCfg((current) => ({ ...current, procedureId: selected.id }));
    if (!selected && cfg.procedureId) setCfg((current) => ({ ...current, procedureId: '' }));
  }, [selected?.id]);

  const experienceQuery = useProcedureResidentExperience(open ? selected?.id : undefined);
  const experience = experienceQuery.data;
  const contract = experience?.contract ?? {};
  const facts = experience?.facts ?? [];
  const patch = <K extends keyof InvCfg>(key: K, value: InvCfg[K]) => setCfg((current) => ({ ...current, [key]: value }));

  const payloadValidation = useMemo(() => facts.map((fact) => {
    const mode = fact.acquisition?.mode ?? (fact.residentAskable === false ? 'staff' : 'ask');
    const requiredBeforeInvocation = fact.blocking !== false && ['ask', 'confirm'].includes(mode);
    return {
      key: fact.key,
      label: fact.label || fact.key,
      mode,
      required: requiredBeforeInvocation,
      satisfiedByProcedure: ['retrieve', 'derive', 'staff', 'human_review'].includes(mode),
    };
  }), [facts]);

  function handleSave() {
    if (!node || !selected || !experience?.contractId) return;
    onSave(node.id, {
      ...node.data,
      ...cfg,
      procedureId: selected.id,
      procedureKey: selected.procedure_key,
      procedureName: selected.star_definitions?.name ?? selected.procedure_key,
      starDefinitionId: selected.star_definition_id,
      contractId: cfg.contractMode === 'pinned' ? experience.contractId : undefined,
      contractVersion: cfg.contractMode === 'pinned' ? experience.contractVersion : undefined,
      contractMode: cfg.contractMode,
      requiredAssurance: contract.requiredAssurance,
      targetDecisions: contract.targetDecisions ?? [],
      caseBehaviour: contract.caseBehaviour ?? { mode: 'none' },
      completionCondition: contract.completionCondition ?? 'procedure_started',
      source: `Published Resident Experience ${selected.procedure_key} v${experience.contractVersion}`,
    });
  }

  const loading = proceduresLoading || experienceQuery.isLoading || experienceQuery.isFetching;
  const configurationError = proceduresError ?? experienceQuery.error;

  return (
    <ConversationModalShell
      open={open}
      onClose={onClose}
      onSave={handleSave}
      accent={ACCENT}
      icon={<Rocket className="h-5 w-5" />}
      title="Start another procedure"
      badge="Procedure hand-off"
      subtitle="Hand off this case to another published procedure."
      sidebar={
        <>
          <div>
            <MetaLabel>Runtime outputs</MetaLabel>
            <div className="mt-2">
              <TokenRow label="procedure_invocation_id" color={ACCENT} />
              <TokenRow label="procedure_contract_id" color={ACCENT} />
              <TokenRow label="case_state_id" color={ACCENT} />
              <TokenRow label="conversation_id" color={ACCENT} />
              <TokenRow label="policy_context" color={ACCENT} />
              <TokenRow label="audit_event_id" color={ACCENT} />
            </div>
          </div>
          <SidebarNote accent={ACCENT} title="Published contract">
            The hand-off uses a persisted procedure and its immutable published Resident Experience contract. The current procedure cannot hand off to itself.
          </SidebarNote>
          {experience?.contractId && (
            <ModalCard>
              <p className="text-xs font-semibold text-foreground">{experience.procedureName}</p>
              <p className="mt-1 text-[10px] text-muted-foreground">Contract v{experience.contractVersion} · Canvas v{experience.canvasVersion || 'draft'}</p>
              <p className="mt-1 text-[10px] text-muted-foreground">{contract.targetDecisions?.length ?? 0} decisions · {facts.length} facts</p>
            </ModalCard>
          )}
        </>
      }
    >
      <div>
        <MetaLabel>Published procedure</MetaLabel>
        <select
          value={selected?.id ?? ''}
          onChange={(event) => patch('procedureId', event.target.value)}
          disabled={proceduresLoading || eligibleProcedures.length === 0}
          className="mt-1.5 h-9 w-full rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
        >
          {eligibleProcedures.length === 0 && <option value="">No other staged or live procedures are available.</option>}
          {eligibleProcedures.map((procedure) => (
            <option key={procedure.id} value={procedure.id}>
              {procedure.star_definitions?.name ?? procedure.procedure_key} · {procedure.status}
            </option>
          ))}
        </select>
      </div>

      {configurationError && (
        <div className="flex gap-2 rounded-ds-8 border border-red-200 bg-red-50 p-3 text-xs text-red-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-medium">Published procedure configuration could not be loaded</p>
            <p className="mt-1 leading-5">{configurationError instanceof Error ? configurationError.message : 'Unknown configuration error.'}</p>
            <button type="button" className="mt-2 inline-flex items-center font-medium text-red-800" onClick={() => { void refetchProcedures(); void experienceQuery.refetch(); }}><RefreshCw className="mr-1 h-3.5 w-3.5" /> Retry</button>
          </div>
        </div>
      )}

      {!loading && selected && !experience?.contractId && !configurationError && (
        <div className="flex gap-2 rounded-ds-8 border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>This procedure has no published Resident Experience contract. Prepare, review and publish the Resident Experience before invoking it from another flow.</span>
        </div>
      )}

      {loading && <div className="flex items-center gap-2 rounded-ds-8 border border-border/60 p-3 text-xs text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading the published procedure contract…</div>}

      {experience?.contractId && (
        <>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <MetaLabel>Contract selection</MetaLabel>
              <select value={cfg.contractMode} onChange={(event) => patch('contractMode', event.target.value as InvCfg['contractMode'])} className="mt-1.5 h-9 w-full rounded-ds-8 border border-input bg-background px-3 text-sm">
                <option value="pinned">Pin contract v{experience.contractVersion}</option>
                <option value="latest_published">Use latest published at start</option>
              </select>
              <p className="mt-1 text-[10px] leading-4 text-muted-foreground">Pinned is safer for released procedures. Latest published is useful while iterating in a draft Canvas.</p>
            </div>
            <div>
              <MetaLabel>Required assurance</MetaLabel>
              <div className="mt-1.5 flex h-9 items-center rounded-ds-8 border border-input bg-muted/30 px-3 text-sm capitalize">{String(contract.requiredAssurance ?? 'anonymous').replace(/_/g, ' ')}</div>
            </div>
          </div>

          <ModalCard>
            <div className="flex items-start gap-3">
              <FileCheck2 className="mt-0.5 h-5 w-5 text-[#0E7490]" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground">Published contract v{experience.contractVersion}</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">Completion: {String(contract.completionCondition ?? 'procedure_started').replace(/_/g, ' ')} · Case: {String(contract.caseBehaviour?.mode ?? 'none')}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">{(contract.targetDecisions ?? []).map((decision: string) => <span key={decision} className="rounded-full border border-[#0E7490]/20 bg-[#0E7490]/5 px-2 py-0.5 text-[10px] text-[#0E7490]">{decision}</span>)}</div>
              </div>
            </div>
          </ModalCard>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <MetaLabel>Start when</MetaLabel>
              <div className="mt-2 flex flex-col gap-1.5">
                {START_CONDITIONS.map((condition) => (
                  <label key={condition.id} className="flex cursor-pointer items-center gap-2">
                    <input type="checkbox" checked={cfg.conditions[condition.id] ?? false} onChange={(event) => patch('conditions', { ...cfg.conditions, [condition.id]: event.target.checked })} className="h-3.5 w-3.5 accent-[#0E7490]" />
                    <span className="text-xs text-muted-foreground">{condition.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <MetaLabel>Contract fact plan</MetaLabel>
              <div className="mt-2 max-h-48 divide-y divide-border/40 overflow-y-auto rounded-ds-8 border border-border/60 bg-white">
                {payloadValidation.map((fact) => (
                  <div key={fact.key} className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                    <div className="min-w-0"><p className="truncate text-xs text-foreground">{fact.label}</p><p className="truncate font-mono text-[9px] text-muted-foreground">{fact.key}</p></div>
                    <span className={cn('shrink-0 text-[10px] font-medium capitalize', fact.satisfiedByProcedure ? 'text-violet-700' : fact.required ? 'text-[#0E7490]' : 'text-muted-foreground')}>
                      {fact.satisfiedByProcedure ? <Database className="mr-1 inline h-3 w-3" /> : fact.required ? <Check className="mr-1 inline h-3 w-3" /> : null}{acquisitionLabel({ acquisition: { mode: fact.mode } })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div>
            <MetaLabel>Execution mode</MetaLabel>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {EXECUTION_OPTS.map((option) => {
                const enabled = cfg.execution[option.id] ?? false;
                return (
                  <button key={option.id} type="button" onClick={() => patch('execution', { ...cfg.execution, [option.id]: !enabled })} className={cn('flex items-center gap-2 rounded-ds-8 border px-3 py-2 text-left transition-colors', enabled ? 'border-[#0E7490] bg-[#0E7490]/5' : 'border-border/60 bg-white hover:bg-muted/20')}>
                    <span className={cn('flex h-4 w-4 shrink-0 items-center justify-center rounded border', enabled ? 'border-[#0E7490] bg-[#0E7490]' : 'border-border')}>{enabled && <Check className="h-3 w-3 text-[#F8F8FF]" />}</span>
                    <span className="text-xs font-medium text-foreground">{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <ModalCard>
            <MetaLabel>Resident handoff message</MetaLabel>
            <textarea value={cfg.handoffMessage} onChange={(event) => patch('handoffMessage', event.target.value)} onKeyDown={(event) => event.stopPropagation()} rows={2} className="w-full resize-y rounded-ds-8 border border-border/60 bg-[#F8F8FF]/60 px-3 py-2 text-xs leading-relaxed focus:border-[#0E7490] focus:outline-none focus:ring-2 focus:ring-[#0E7490]/30" />
          </ModalCard>
        </>
      )}
    </ConversationModalShell>
  );
}
