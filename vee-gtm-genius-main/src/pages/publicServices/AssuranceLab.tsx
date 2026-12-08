import { useParams } from 'react-router-dom';
import { FlaskConical, ShieldCheck } from 'lucide-react';
import { Play } from '@/components/icons/ds';
import { PageHeader } from '@/components/autonomy/shell/PageHeader';
import { SignalMetric } from '@/components/autonomy/SignalMetric';
import { PolicyGateMatrix } from '@/components/autonomy/PolicyGateMatrix';
import { getServiceArea } from '@/data/serviceAreaRegistry';
import { proceduresForService, scenariosForProcedure } from '@/data/autonomy';
import { toast } from 'sonner';

/**
 * Assurance Lab (PRD-08) — scenario × gate matrix per procedure with a
 * headline pass/fail count and a run-all button (client-side toast).
 */
export default function AssuranceLab() {
  const { areaId } = useParams<{ areaId: string }>();
  const area = getServiceArea(areaId);
  const procedures = proceduresForService(areaId ?? '');
  if (!area) return null;

  return (
    <div>
      <PageHeader
        title={`${area.name} · Assurance`}
        description="Scenarios × policy gates. Every procedure change must clear this matrix before it can release."
        actions={
          <button
            onClick={() => toast.success('Assurance run queued', { description: 'Estimated 90 seconds' })}
            className="inline-flex items-center gap-1.5 rounded-ds-10 bg-mt-accent px-3.5 py-2 text-sm font-medium text-mt-accent-fg hover:bg-mt-accent-strong"
          >
            <Play className="h-4 w-4" /> Run all scenarios
          </button>
        }
      />

      <div className="space-y-8">
        {procedures.map((p) => {
          const scenarios = scenariosForProcedure(p.id);
          if (scenarios.length === 0) return null;
          const gates = scenarios.flatMap((s) => Object.values(s.gates));
          const pass = gates.filter((g) => g === 'pass').length;
          const fail = gates.filter((g) => g === 'fail').length;
          const warn = gates.filter((g) => g === 'warn').length;
          return (
            <section key={p.id}>
              <div className="flex items-baseline justify-between mb-3">
                <div>
                  <h2 className="text-lg font-semibold text-mt-ink">{p.name}</h2>
                  <p className="text-xs text-mt-ink-muted">{p.version} · {scenarios.length} scenarios</p>
                </div>
                <span className="text-xs text-mt-ink-muted">Last run 08:41 · 12 Jul</span>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
                <SignalMetric label="Scenarios" value={scenarios.length} icon={FlaskConical} />
                <SignalMetric label="Gates pass" value={pass} tone="success" icon={ShieldCheck} />
                <SignalMetric label="Warnings" value={warn} tone={warn ? 'warning' : 'neutral'} />
                <SignalMetric label="Failing" value={fail} tone={fail ? 'critical' : 'success'} />
              </div>

              <PolicyGateMatrix scenarios={scenarios} />
            </section>
          );
        })}
      </div>
    </div>
  );
}
