import { useEffect, useMemo, useState } from 'react';
import type { Node } from '@xyflow/react';
import { useParams } from 'react-router-dom';
import { ShieldCheck, AlertTriangle } from 'lucide-react';
import { ConversationModalShell, MetaLabel, ModalCard, SidebarNote, TokenRow } from './conversationModalKit';
import { useServiceArea } from '@/hooks/useServiceAreas';
import { useActivePolicyDecisionModel } from '@/hooks/usePolicyPacks';
import { usePolicyGateDecisions } from '@/hooks/usePolicyGateDecisions';
import {
  defaultPolicyOutcomeLabels,
  policyDecisionKey,
  policyDecisionPresentation,
} from '@/lib/policyDecisionPresentation';

const ACCENT = '#0F766E';
interface PolicyGateCfg { label: string; targetDecision: string; minimumConfidence: number; reviewDestination: string; }
function parseLegacyOrPackBinding(raw: Record<string, unknown>): string {
  const explicit = Array.isArray(raw.targetDecisions) ? raw.targetDecisions[0] : undefined;
  if (typeof explicit === 'string') return explicit;
  const policyId = typeof raw.policyId === 'string' ? raw.policyId : '';
  const match = policyId.match(/^pack::[0-9a-f-]{36}::(.+)$/i);
  if (!match) return '';
  try { return decodeURIComponent(match[1]); } catch { return match[1]; }
}
function toCfg(raw: Record<string, unknown>): PolicyGateCfg {
  return { label: (raw.label as string) ?? 'Policy check', targetDecision: parseLegacyOrPackBinding(raw), minimumConfidence: typeof raw.minimumConfidence === 'number' ? raw.minimumConfidence : 0.9, reviewDestination: (raw.reviewDestination as string) ?? 'Human review' };
}
interface Props { node: Node | null; open: boolean; onClose: () => void; onSave: (id: string, data: Record<string, unknown>) => void; }

export function PolicyGateNodeModal({ node, open, onClose, onSave }: Props) {
  const { areaId } = useParams<{ areaId?: string }>();
  const { data: serviceArea, isLoading: loadingArea } = useServiceArea(areaId);
  const { data: activeModel, isLoading: loadingModel, error: modelError } = useActivePolicyDecisionModel(serviceArea?.id);
  const { data: availableDecisions = [], isLoading: loadingDecisions, error: decisionsError } = usePolicyGateDecisions(serviceArea?.id);
  const [cfg, setCfg] = useState<PolicyGateCfg>(() => toCfg(node?.data as Record<string, unknown> ?? {}));
  useEffect(() => { if (node) setCfg(toCfg(node.data as Record<string, unknown>)); }, [node?.id]);

  const modelDecisions = activeModel?.model?.decisions ?? [];
  const targetDecisions = useMemo(() => {
    const fromRpc = availableDecisions.map((row) => row.decision_key);
    const fromModel = modelDecisions.map(policyDecisionKey).filter((value): value is string => !!value);
    const fromRules = (activeModel?.model?.rules ?? []).flatMap((rule) => Array.isArray(rule.targetDecisions) ? rule.targetDecisions.filter((value): value is string => typeof value === 'string') : []);
    return Array.from(new Set([...fromRpc, ...fromModel, ...fromRules])).filter((value) => value && value !== '*').sort();
  }, [activeModel, availableDecisions, modelDecisions]);
  const decisionOptions = useMemo(() => targetDecisions.map((key) => policyDecisionPresentation(key, modelDecisions)), [targetDecisions, modelDecisions]);
  const selectedDecision = useMemo(() => cfg.targetDecision ? policyDecisionPresentation(cfg.targetDecision, modelDecisions) : null, [cfg.targetDecision, modelDecisions]);
  const relevantRules = useMemo(() => !cfg.targetDecision ? [] : (activeModel?.model?.rules ?? []).filter((rule) => { const targets = Array.isArray(rule.targetDecisions) ? rule.targetDecisions : []; return targets.includes(cfg.targetDecision) || targets.includes('*'); }), [activeModel, cfg.targetDecision]);
  const rawPolicyId = (node?.data as Record<string, unknown> | undefined)?.policyId;
  const isLegacyBinding = typeof rawPolicyId === 'string' && rawPolicyId.length > 0 && !rawPolicyId.startsWith('pack::');
  const loading = loadingArea || loadingModel || loadingDecisions;
  const loadFailure = (decisionsError ?? modelError) as Error | null | undefined;
  const loadFailed = !loading && !!loadFailure;
  const loadErrorMessage = (() => {
    if (!loadFailure) return 'Unknown error.';
    const raw = loadFailure as { message?: unknown; details?: unknown; hint?: unknown };
    const parts = [raw.message, raw.details, raw.hint].filter((value): value is string => typeof value === 'string' && value.length > 0);
    return parts.length ? parts.join('; ') : 'Unknown error.';
  })();

  function selectDecision(targetDecision: string) {
    const presentation = targetDecision ? policyDecisionPresentation(targetDecision, modelDecisions) : null;
    setCfg((previous) => ({
      ...previous,
      targetDecision,
      label: !previous.label || previous.label === 'Policy Gate' || previous.label === 'Policy check'
        ? presentation?.label ?? 'Policy check'
        : previous.label,
    }));
  }

  function handleSave() {
    if (!node || !serviceArea?.id || !cfg.targetDecision || !selectedDecision) return;
    const transportPolicyId = `pack::${serviceArea.id}::${encodeURIComponent(cfg.targetDecision)}`;
    onSave(node.id, {
      ...node.data,
      label: cfg.label || selectedDecision.label,
      policyId: transportPolicyId,
      targetDecisions: [cfg.targetDecision],
      decisionLabel: selectedDecision.label,
      decisionQuestion: selectedDecision.question,
      decisionDescription: selectedDecision.description,
      decisionOutcomes: selectedDecision.outcomes,
      outcomeLabels: defaultPolicyOutcomeLabels(),
      minimumConfidence: cfg.minimumConfidence,
      reviewDestination: cfg.reviewDestination,
      policyPackId: activeModel?.policy_pack_id,
      policyPackName: activeModel?.pack_name,
      policyPackVersion: activeModel?.pack_version,
      decisionModelId: activeModel?.decision_model_id,
      decisionModelName: activeModel?.model_name,
      decisionModelVersion: activeModel?.model_version,
      decisionModelHash: activeModel?.model_hash,
      policyName: activeModel?.pack_name,
      source: activeModel ? `Train policy pack ${activeModel.pack_name} v${activeModel.pack_version}` : 'Approved Train control (pack not yet published)',
      severity: undefined,
      onViolation: undefined,
      rules: undefined,
    });
  }

  return <ConversationModalShell open={open} onClose={onClose} onSave={handleSave} accent={ACCENT} icon={<ShieldCheck className="w-5 h-5" />} title="Policy check" badge="Governed decision" subtitle="Apply approved policy controls to one business decision" sidebar={<><SidebarNote accent={ACCENT} title="One decision per checkpoint">Each checkpoint answers one business question using all approved controls mapped to that decision. Controls remain governed in Train and cannot be rewritten on the Canvas.</SidebarNote>{activeModel && <ModalCard><p className="text-xs font-semibold text-foreground">{activeModel.pack_name}</p><p className="text-[10px] text-muted-foreground mt-1">Pack v{activeModel.pack_version} · model v{activeModel.model_version}</p><p className="text-[10px] text-muted-foreground font-mono mt-1 break-all">{activeModel.model_hash?.slice(0, 16)}…</p></ModalCard>}{relevantRules.length > 0 && <div><p className="text-[10px] font-black tracking-[0.12em] uppercase text-muted-foreground mb-1.5">Approved controls used</p>{relevantRules.slice(0, 8).map((rule, index) => <TokenRow key={String(rule.ruleId ?? index)} label={String(rule.name ?? rule.statement ?? rule.ruleId ?? `Control ${index + 1}`)} color={ACCENT} />)}</div>}</>}>
    <div><MetaLabel>Canvas label</MetaLabel><input value={cfg.label} onChange={(event) => setCfg((previous) => ({ ...previous, label: event.target.value }))} onKeyDown={(event) => event.stopPropagation()} className="mt-1.5 w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring" /></div>
    {isLegacyBinding && <div className="rounded-ds-8 border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 flex gap-2"><AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" /><span>This node uses a legacy Policy Library key. Select a decision from the published Train pack to migrate it.</span></div>}
    <div><MetaLabel>What should policy decide here?</MetaLabel><select value={cfg.targetDecision} onChange={(event) => selectDecision(event.target.value)} disabled={loading || targetDecisions.length === 0} className="mt-1.5 w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"><option value="">{loading ? 'Loading policy decisions…' : targetDecisions.length ? 'Choose a business decision' : loadFailed ? 'Policy decisions could not be loaded' : 'No approved policy decisions available'}</option>{decisionOptions.map((decision) => <option key={decision.key} value={decision.key}>{decision.label}</option>)}</select>
      {!loading && targetDecisions.length > 0 && !activeModel && <p className="text-[10px] text-amber-700 mt-1">Approved control targets are shown, but publish the policy pack before saving this operational check.</p>}
      {!loading && !loadFailed && targetDecisions.length === 0 && <p className="text-[10px] text-muted-foreground mt-1">Add an approved control with a target decision in Train, then compile and publish the pack.</p>}
      {loadFailed && <p className="text-[10px] text-mt-critical mt-1">Policy configuration could not be loaded: {loadErrorMessage}</p>}
    </div>
    {selectedDecision && <ModalCard><p className="text-[10px] uppercase tracking-wide text-muted-foreground">Business question</p><p className="text-sm font-semibold text-foreground mt-1">{selectedDecision.question}</p>{selectedDecision.description && <p className="text-xs leading-5 text-muted-foreground mt-1">{selectedDecision.description}</p>}<div className="mt-3 flex flex-wrap gap-2"><span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-800">Continue</span><span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-800">Needs review</span></div><details className="mt-3"><summary className="cursor-pointer text-[10px] font-semibold text-muted-foreground">Technical details</summary><p className="mt-1 break-all font-mono text-[10px] text-muted-foreground">{selectedDecision.key}</p></details></ModalCard>}
    <div className="grid grid-cols-2 gap-3"><div><MetaLabel>Minimum confidence</MetaLabel><input type="number" min={0.5} max={1} step={0.01} value={cfg.minimumConfidence} onChange={(event) => setCfg((previous) => ({ ...previous, minimumConfidence: Number(event.target.value) || 0.9 }))} className="mt-1.5 w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm" /></div><div><MetaLabel>Needs review destination</MetaLabel><input value={cfg.reviewDestination} onChange={(event) => setCfg((previous) => ({ ...previous, reviewDestination: event.target.value }))} className="mt-1.5 w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm" /></div></div>
    {cfg.targetDecision && activeModel && <ModalCard><p className="text-[10px] uppercase tracking-wide text-muted-foreground">Evaluation scope</p><p className="text-sm font-medium text-foreground mt-1">{selectedDecision?.label}</p><p className="text-[10px] text-muted-foreground mt-1">{relevantRules.length} approved control{relevantRules.length === 1 ? '' : 's'} will be evaluated at runtime.</p></ModalCard>}
  </ConversationModalShell>;
}
