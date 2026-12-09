import { useParams, Link } from 'react-router-dom';
import { Rocket, ShieldAlert } from 'lucide-react';
import { GitBranch } from '@/components/icons/ds';
import { PageHeader } from '@/components/autonomy/shell/PageHeader';
import { StatusBadge } from '@/components/autonomy/StatusBadge';
import { ReleaseGate } from '@/components/autonomy/ReleaseGate';
import { getServiceArea } from '@/data/serviceAreaRegistry';
import { proceduresForService, releasesForProcedure } from '@/data/autonomy';
import { toast } from 'sonner';

/**
 * Release Manager (PRD-09) — release candidates per procedure with gate
 * status and a promote/rollback control set. Client-only for the slice.
 */
export default function ReleaseManager() {
  const { areaId } = useParams<{ areaId: string }>();
  const area = getServiceArea(areaId);
  const procedures = proceduresForService(areaId ?? '');
  if (!area) return null;

  return (
    <div>
      <PageHeader
        title={`${area.name} · Releases`}
        description="Promote procedure versions through the release gates and roll back safely."
      />

      <div className="space-y-8">
        {procedures.map((p) => {
          const releases = releasesForProcedure(p.id);
          if (releases.length === 0) return null;
          return (
            <section key={p.id}>
              <div className="flex items-baseline justify-between mb-3">
                <div>
                  <h2 className="text-lg font-semibold text-mt-ink">{p.name}</h2>
                  <p className="text-xs text-mt-ink-muted">Live: {p.version}{p.stagedVersion ? ` · Staged: ${p.stagedVersion}` : ''}</p>
                </div>
              </div>

              <div className="space-y-3">
                {releases.map((r) => {
                  const canPromote = r.status !== 'released' && r.gates.every((g) => g.status === 'pass');
                  const isBlocked = r.status === 'blocked';
                  return (
                    <article key={r.id} className="rounded-ds-12 border border-mt-border bg-mt-surface p-4">
                      <header className="flex items-start justify-between gap-4 mb-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <GitBranch className="h-4 w-4 text-mt-ink-muted" />
                            <span className="text-sm font-semibold text-mt-ink font-mono">{r.version}</span>
                            <StatusBadge tone={
                              r.status === 'released' ? 'success' :
                              r.status === 'blocked' ? 'danger' :
                              r.status === 'staged' ? 'warning' : 'neutral'
                            }>{r.status}</StatusBadge>
                          </div>
                          <p className="text-sm text-mt-ink-muted mt-1">{r.summary}</p>
                          {r.changes.length > 0 && (
                            <ul className="mt-2 space-y-0.5">
                              {r.changes.map((c) => (
                                <li key={c} className="text-xs text-mt-ink-muted">• {c}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {r.status === 'released' ? (
                            <button
                              onClick={() => toast.info('Rollback initiated', { description: `Reverting to previous version of ${p.name}` })}
                              className="inline-flex items-center gap-1.5 rounded-ds-10 border border-mt-border px-3 py-2 text-sm text-mt-ink hover:bg-mt-surface-sunken"
                            >Rollback</button>
                          ) : (
                            <button
                              disabled={!canPromote}
                              onClick={() => toast.success('Release promoted', { description: `${p.name} → ${r.version} is now live` })}
                              className="inline-flex items-center gap-1.5 rounded-ds-10 bg-mt-accent px-3 py-2 text-sm font-medium text-mt-accent-fg hover:bg-mt-accent-strong disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              <Rocket className="h-4 w-4" /> Promote to live
                            </button>
                          )}
                        </div>
                      </header>

                      {isBlocked && (
                        <div className="flex items-start gap-2 rounded-ds-10 border border-mt-critical/25 bg-mt-critical/5 p-3 mb-3">
                          <ShieldAlert className="h-4 w-4 text-mt-critical mt-0.5" />
                          <div className="text-sm text-mt-critical">
                            Release blocked by gate failure.{' '}
                            <Link to={`/public-services/${area.id}/assurance`} className="underline">Open Assurance</Link>.
                          </div>
                        </div>
                      )}

                      <ReleaseGate gates={r.gates} />
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
