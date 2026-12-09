import { useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { BookText, ShieldCheck, Boxes, GitCompareArrows } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getServiceArea } from '@/data/serviceAreaRegistry';
import { useServiceArea } from '@/hooks/useServiceAreas';
import { PageHeader } from '@/components/autonomy/shell/PageHeader';
import { OntologyExplorer } from './OntologyExplorer';
import { TrainKnowledgePanel } from './TrainKnowledgePanel';
import { TrainPolicyPanel } from './TrainPolicyPanel';
import { ServiceAreaImpactPanel } from './ServiceAreaImpactPanel';

type TrainTab = 'knowledge' | 'impact' | 'policies' | 'ontology';

const TABS: { id: TrainTab; label: string; icon: typeof BookText }[] = [
  { id: 'knowledge', label: 'Sources', icon: BookText },
  { id: 'policies', label: 'Policies', icon: ShieldCheck },
  { id: 'ontology', label: 'Ontology', icon: Boxes },
  { id: 'impact', label: 'Change impact', icon: GitCompareArrows },
];

const VALID_TABS = new Set<TrainTab>(TABS.map((item) => item.id));

export default function ServiceAreaTrain() {
  const { areaId } = useParams<{ areaId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const area = getServiceArea(areaId);
  const { data: realArea } = useServiceArea(areaId);
  const tab = useMemo<TrainTab>(() => {
    const value = searchParams.get('tab') as TrainTab | null;
    return value && VALID_TABS.has(value) ? value : 'knowledge';
  }, [searchParams]);

  if (!area) return null;

  const selectTab = (next: TrainTab) => {
    const updated = new URLSearchParams(searchParams);
    if (next === 'knowledge') updated.delete('tab');
    else updated.set('tab', next);
    setSearchParams(updated, { replace: true });
  };

  return (
    <div>
      <PageHeader
        title={`${area.name} · Knowledge sources`}
        description={`Control the approved sources used by ${area.name} procedures and conversations.`}
      />

      <div className="-mx-4 mb-6 overflow-x-auto border-b border-mt-border px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0" role="tablist" aria-label="Train workspace">
        <div className="flex min-w-max items-center gap-1 sm:gap-2 lg:gap-6">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectTab(item.id)}
                className={cn(
                  'relative inline-flex min-h-12 shrink-0 items-center gap-2 rounded-t-xl px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-mt-accent lg:rounded-none lg:px-1',
                  active ? 'bg-mt-50/75 text-mt-accent lg:bg-transparent' : 'text-mt-ink-muted hover:bg-white/65 hover:text-mt-ink lg:hover:bg-transparent',
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
                {active && <span className="absolute inset-x-2 bottom-0 h-0.5 bg-mt-accent lg:inset-x-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {tab === 'knowledge' && <TrainKnowledgePanel domain={area.domain} accent={area.accent} areaSlug={areaId} />}
      {tab === 'impact' && <ServiceAreaImpactPanel serviceAreaId={realArea?.id ?? null} accent={area.accent} />}
      {tab === 'policies' && <TrainPolicyPanel area={area} />}
      {tab === 'ontology' && (
        <div>
          <p className="mb-4 max-w-3xl text-sm leading-6 text-mt-ink-muted">
            The Public Services Ontology makes fields, procedures, connectors and policies interoperable across the service.
          </p>
          <OntologyExplorer domain={area.domain} accent={area.accent} />
        </div>
      )}
    </div>
  );
}
