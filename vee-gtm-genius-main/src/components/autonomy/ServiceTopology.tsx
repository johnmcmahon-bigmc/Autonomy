import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import type { EstateService, ServiceStatus } from '@/data/autonomy';

/**
 * ServiceTopology — Command Centre view of the service estate (PRD-01
 * CMD-001). Each service is a card showing status, live procedures,
 * execution volume, outcome health and attention count, and drills down
 * to the Service Control Room.
 */

const STATUS: Record<ServiceStatus, { label: string; dot: string; text: string }> = {
  live:        { label: 'Live',        dot: 'bg-mt-accent',      text: 'text-mt-accent-strong' },
  pilot:       { label: 'Pilot',       dot: 'bg-[hsl(var(--corp-blu))]', text: 'text-[hsl(var(--corp-blu))]' },
  configuring: { label: 'Configuring', dot: 'bg-mt-ink-subtle',  text: 'text-mt-ink-muted' },
  paused:      { label: 'Paused',      dot: 'bg-mt-warn',        text: 'text-mt-warn' },
};

export function ServiceTopology({ services }: { services: EstateService[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {services.map((s) => {
        const st = STATUS[s.status];
        const health =
          s.slaPerformancePct >= 90 ? 'ok' :
          s.slaPerformancePct >= 80 ? 'watch' : 'risk';
        return (
          <Link
            key={s.id}
            to={`/public-services/${s.id}`}
            className="group rounded-ds-12 border border-mt-border bg-mt-surface p-4 hover:border-mt-accent/40 hover:shadow-card transition-all"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={cn('h-2 w-2 rounded-full', st.dot)} aria-hidden />
                <span className={cn('text-[11px] uppercase tracking-wide font-medium', st.text)}>{st.label}</span>
              </div>
              {s.attentionCount > 0 && (
                <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-mt-warn/10 text-mt-warn border border-mt-warn/25">
                  {s.attentionCount} to review
                </span>
              )}
            </div>

            <h3 className="mt-2 text-base font-semibold text-mt-ink">{s.name}</h3>
            <p className="text-xs text-mt-ink-muted mt-0.5">
              {s.domainPack}{s.overlay !== '—' ? ` · ${s.overlay}` : ''}
            </p>

            <dl className="grid grid-cols-3 gap-2 mt-4 text-xs">
              <div>
                <dt className="text-mt-ink-subtle">Live</dt>
                <dd className="font-medium text-mt-ink tabular-nums">{s.liveProcedures}</dd>
              </div>
              <div>
                <dt className="text-mt-ink-subtle">Open</dt>
                <dd className="font-medium text-mt-ink tabular-nums">{s.openExecutions}</dd>
              </div>
              <div>
                <dt className="text-mt-ink-subtle">Autonomous</dt>
                <dd className="font-medium text-mt-ink tabular-nums">
                  {s.status === 'configuring' || s.status === 'paused' ? '—' : `${s.autonomousResolutionPct}%`}
                </dd>
              </div>
            </dl>

            <div className="mt-3 flex items-center gap-2 text-xs">
              <span className="text-mt-ink-subtle">SLA</span>
              <div className="flex-1 h-1.5 rounded-full bg-mt-surface-sunken overflow-hidden">
                <div
                  className={cn(
                    'h-full transition-all',
                    health === 'ok' ? 'bg-mt-accent' : health === 'watch' ? 'bg-mt-warn' : 'bg-mt-critical',
                  )}
                  style={{ width: `${Math.max(s.slaPerformancePct, s.status === 'configuring' || s.status === 'paused' ? 0 : 5)}%` }}
                  aria-hidden
                />
              </div>
              <span className="tabular-nums text-mt-ink-muted">
                {s.status === 'configuring' || s.status === 'paused' ? '—' : `${s.slaPerformancePct}%`}
              </span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
