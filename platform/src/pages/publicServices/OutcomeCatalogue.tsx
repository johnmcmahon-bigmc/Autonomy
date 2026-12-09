import { useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { MessageCircle, FileSearch, ClipboardCheck, Workflow, UserCheck } from 'lucide-react';
import { ChevronRight, Filter } from '@/components/icons/ds';
import { PageHeader } from '@/components/autonomy/shell/PageHeader';
import { SignalMetric } from '@/components/autonomy/SignalMetric';
import { StatusBadge, type StatusTone } from '@/components/autonomy/StatusBadge';
import { cn } from '@/lib/utils';
import { MT } from '@/lib/mtColors';
import { getServiceArea } from '@/data/serviceAreaRegistry';
import { templateIdForProcedure } from '@/data/publicSectorTemplates';
import {
  outcomesForService,
  outcomeTypeCounts,
  OUTCOME_TYPE_META,
  OUTCOME_STATUS_META,
  IDENTITY_REQUIREMENT_META,
  type OutcomeType,
  type ConversationOutcome,
} from '@/data/outcomeRegistry';

const TYPE_ICON: Record<OutcomeType, typeof MessageCircle> = {
  answer: MessageCircle,
  retrieve_explain: FileSearch,
  guided_transaction: ClipboardCheck,
  procedure: Workflow,
  handover: UserCheck,
};

const STATUS_TONE: Record<ConversationOutcome['status'], StatusTone> = {
  draft: 'neutral',
  testing: 'warning',
  published: 'success',
  retired: 'neutral',
};

const TYPE_ORDER: OutcomeType[] = ['answer', 'retrieve_explain', 'guided_transaction', 'procedure', 'handover'];

/**
 * Outcome Catalogue (PRD 05) — the configurable-outcome registry that gives
 * a service its fast path: approved answers, live-data retrieval and short
 * guided transactions resolve most goals; only the minority that need
 * complex or asynchronous orchestration become governed procedures.
 */
export default function OutcomeCatalogue() {
  const { areaId } = useParams<{ areaId: string }>();
  const area = getServiceArea(areaId);
  const outcomes = useMemo(() => outcomesForService(areaId ?? ''), [areaId]);
  const counts = useMemo(() => outcomeTypeCounts(areaId ?? ''), [areaId]);

  const [typeFilter, setTypeFilter] = useState<OutcomeType | 'all'>('all');
  const [query, setQuery] = useState('');

  const filtered = outcomes.filter((o) => {
    if (typeFilter !== 'all' && o.outcomeType !== typeFilter) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      o.name.toLowerCase().includes(q) ||
      o.canonicalIntent.toLowerCase().includes(q) ||
      o.positiveExamples.some((e) => e.toLowerCase().includes(q))
    );
  });

  const [selectedId, setSelectedId] = useState<string>(filtered[0]?.id ?? outcomes[0]?.id ?? '');
  const selected = outcomes.find((o) => o.id === selectedId) ?? filtered[0];

  if (!area) return null;

  const base = `/public-services/${area.id}`;
  const proceduresCount = counts.procedure;
  const nonProcedureCount = outcomes.length - proceduresCount;

  return (
    <div>
      <PageHeader
        title={`${area.name} · Outcome catalogue`}
        description="Every question, lookup, transaction and handover this service can resolve — most as a configured outcome, only a minority as a governed procedure."
      />

      <section className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
        {TYPE_ORDER.map((t) => {
          const meta = OUTCOME_TYPE_META[t];
          const Icon = TYPE_ICON[t];
          return (
            <SignalMetric
              key={t}
              label={meta.label}
              value={counts[t]}
              icon={Icon}
              tone={t === 'procedure' ? 'warning' : 'neutral'}
            />
          );
        })}
      </section>

      {outcomes.length > 0 && (
        <p className="text-xs text-mt-ink-muted mb-4">
          {nonProcedureCount} of {outcomes.length} outcomes resolve without a governed procedure — only {proceduresCount} invoke a full DAG.
        </p>
      )}

      {outcomes.length === 0 ? (
        <div className="rounded-ds-12 border border-mt-border bg-mt-surface p-12 text-center text-sm text-mt-ink-muted">
          No outcomes catalogued for this service yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-4">
          <aside className="space-y-3">
            <div className="relative">
              <Filter className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-mt-ink-subtle" aria-hidden />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search outcomes…"
                className="w-full rounded-ds-8 border border-mt-border bg-mt-surface pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-mt-accent/30"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              <TypeChip label="All" active={typeFilter === 'all'} onClick={() => setTypeFilter('all')} />
              {TYPE_ORDER.map((t) => (
                <TypeChip
                  key={t}
                  label={OUTCOME_TYPE_META[t].label}
                  active={typeFilter === t}
                  onClick={() => setTypeFilter(t)}
                  color={OUTCOME_TYPE_META[t].color}
                />
              ))}
            </div>

            <div className="rounded-ds-12 border border-mt-border bg-mt-surface overflow-hidden">
              <ul className="divide-y divide-mt-border max-h-[calc(100vh-26rem)] overflow-y-auto">
                {filtered.map((o) => {
                  const Icon = TYPE_ICON[o.outcomeType];
                  return (
                    <li key={o.id}>
                      <button
                        onClick={() => setSelectedId(o.id)}
                        className={cn(
                          'w-full text-left px-3 py-2.5 flex items-start gap-2.5 hover:bg-mt-surface-sunken transition-colors',
                          selectedId === o.id && 'bg-mt-50',
                        )}
                      >
                        <Icon
                          className="h-3.5 w-3.5 mt-0.5 shrink-0"
                          style={{ color: OUTCOME_TYPE_META[o.outcomeType].color }}
                          aria-hidden
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-mt-ink truncate">{o.name}</p>
                          <p className="text-[11px] text-mt-ink-muted mt-0.5 truncate">{o.canonicalIntent}</p>
                        </div>
                      </button>
                    </li>
                  );
                })}
                {filtered.length === 0 && (
                  <li className="px-3 py-8 text-center text-xs text-mt-ink-muted">No outcomes match this filter.</li>
                )}
              </ul>
            </div>
          </aside>

          {selected ? (
            <OutcomeDetail outcome={selected} base={base} />
          ) : (
            <div className="rounded-ds-12 border border-mt-border bg-mt-surface p-12 text-center text-sm text-mt-ink-muted">
              Select an outcome to inspect it.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function TypeChip({ label, active, onClick, color }: { label: string; active: boolean; onClick: () => void; color?: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'text-[11px] font-medium rounded-full px-2.5 py-1 border transition-colors',
        active ? 'text-[#F8F8FF]' : 'text-mt-ink-muted border-mt-border hover:bg-mt-surface-sunken',
      )}
      style={active ? { backgroundColor: color ?? MT.accent, borderColor: color ?? MT.accent } : undefined}
    >
      {label}
    </button>
  );
}

function OutcomeDetail({ outcome, base }: { outcome: ConversationOutcome; base: string }) {
  const typeMeta = OUTCOME_TYPE_META[outcome.outcomeType];
  const statusMeta = OUTCOME_STATUS_META[outcome.status];
  const templateId = outcome.procedureId ? templateIdForProcedure(outcome.procedureId) : undefined;

  return (
    <div className="rounded-ds-12 border border-mt-border bg-mt-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span
              className="text-[10px] font-semibold uppercase tracking-wide rounded px-1.5 py-0.5"
              style={{ color: typeMeta.color, backgroundColor: `${typeMeta.color}14` }}
            >
              {typeMeta.label}
            </span>
            <StatusBadge tone={STATUS_TONE[outcome.status]}>{statusMeta.label}</StatusBadge>
          </div>
          <h3 className="text-base font-semibold text-mt-ink">{outcome.name}</h3>
          <p className="text-xs text-mt-ink-subtle font-mono mt-0.5">{outcome.canonicalIntent}</p>
        </div>
        {outcome.outcomeType === 'procedure' && outcome.procedureId && (
          <Link
            to={templateId ? `${base}/canvas/${templateId}` : `${base}/procedures`}
            className="inline-flex items-center gap-1 shrink-0 rounded-ds-8 border border-mt-border bg-mt-surface px-3 py-1.5 text-xs font-medium text-mt-ink hover:bg-mt-surface-sunken"
          >
            <Workflow className="h-3.5 w-3.5" /> Open procedure <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>

      <p className="text-xs text-mt-ink-muted mt-3 max-w-2xl">{typeMeta.description}</p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-wide text-mt-accent">When to use</label>
          <p className="mt-1 text-xs leading-relaxed text-mt-ink">{outcome.whenToUse}</p>
        </div>
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-wide text-mt-critical">When not to use</label>
          <p className="mt-1 text-xs leading-relaxed text-mt-ink">{outcome.whenNotToUse}</p>
        </div>
      </div>

      <div className="mt-4">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-mt-ink-muted">Example utterances</span>
        <ul className="space-y-1 mt-1.5">
          {outcome.positiveExamples.map((e) => <li key={e} className="text-sm text-mt-ink italic">“{e}”</li>)}
        </ul>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wide text-mt-ink-muted">Identity requirement</span>
          <p className="mt-1 text-xs text-mt-ink">{IDENTITY_REQUIREMENT_META[outcome.identityRequirement]}</p>
        </div>
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wide text-mt-ink-muted">Channel support</span>
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            {outcome.channelSupport.map((c) => (
              <span key={c} className="text-xs rounded-full px-2 py-0.5 border border-mt-border text-mt-ink-muted capitalize">
                {c}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
