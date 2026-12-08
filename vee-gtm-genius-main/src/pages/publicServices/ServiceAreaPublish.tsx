import { useParams } from 'react-router-dom';
import { Radio } from 'lucide-react';
import { Lock, RotateCcw, Globe } from '@/components/icons/ds';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { getServiceArea } from '@/data/serviceAreaRegistry';
import {
  deploymentsForDomain, CHANNEL_META, STATUS_META,
} from '@/data/deploymentRegistry';

export default function ServiceAreaPublish() {
  const { areaId } = useParams<{ areaId: string }>();
  const area = getServiceArea(areaId);
  if (!area) return null;
  const deployments = deploymentsForDomain(area.domain);
  const live = deployments.filter((d) => d.status === 'live').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Publish</h1>
        <p className="text-muted-foreground mt-1 max-w-2xl">
          Control where, to whom and under what assurance a procedure runs — channels, audiences,
          authentication, rollout and rollback for {area.name}.
        </p>
      </div>

      {/* Channels this area can publish to */}
      <section>
        <h2 className="text-sm font-semibold text-foreground mb-2">Channels</h2>
        <div className="flex flex-wrap gap-2">
          {area.channels.map((c) => (
            <span key={c} className="inline-flex items-center gap-1.5 text-xs font-medium rounded-full px-3 py-1 bg-white/70 border border-border/60 text-foreground">
              <Radio className="h-3 w-3" style={{ color: area.accent }} /> {c}
            </span>
          ))}
        </div>
      </section>

      <section>
        <div className="flex items-center gap-2 mb-3">
          <h2 className="text-lg font-semibold text-foreground">Deployments</h2>
          <Badge variant="outline" className="border-mt-accent/25 text-mt-accent">{live} live</Badge>
        </div>

        {deployments.length === 0 ? (
          <Card className="p-10 bg-white/70 backdrop-blur-sm border-dashed border-border/70 text-center">
            <Globe className="h-7 w-7 mx-auto text-muted-foreground/50" />
            <p className="text-sm font-medium text-foreground mt-2">Nothing published yet</p>
            <p className="text-xs text-muted-foreground mt-1">Publish a tested procedure to a channel and audience.</p>
          </Card>
        ) : (
          <div className="space-y-3">
            {deployments.map((d) => {
              const status = STATUS_META[d.status];
              return (
                <Card key={d.id} className="p-4 bg-white/70 backdrop-blur-sm border-border/60">
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-foreground">{d.procedureName} <span className="text-muted-foreground font-normal">{d.procedureVersion}</span></h3>
                        <Badge variant="outline" style={{ color: status.color, borderColor: `${status.color}40` }}>{status.label}</Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <Badge variant="outline" className="text-[10px] border-border">{CHANNEL_META[d.channel]}</Badge>
                        <Badge variant="outline" className="text-[10px] border-border">{d.audience}</Badge>
                        <Badge variant="outline" className="text-[10px] border-border capitalize">{d.environment}</Badge>
                        {d.authRequired && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground"><Lock className="h-3 w-3" /> auth required</span>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[11px] text-muted-foreground">SLA {d.sla}</p>
                      <p className="text-[11px] text-muted-foreground">→ {d.escalationRoute}</p>
                    </div>
                  </div>

                  {/* Rollout bar */}
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="text-muted-foreground">Rollout</span>
                      <span className="font-semibold text-foreground tabular-nums">{d.rolloutPct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted/60 overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${d.rolloutPct}%`, backgroundColor: status.color }} />
                    </div>
                  </div>

                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-border/40">
                    <span className="text-[11px] text-muted-foreground">Rollback to <span className="font-medium text-foreground">{d.rollbackVersion}</span></span>
                    <button
                      disabled={d.status !== 'live'}
                      className={cn(
                        'inline-flex items-center gap-1.5 text-xs font-medium rounded-ds-8 px-2.5 py-1 border transition-colors',
                        d.status === 'live' ? 'border-mt-critical/30 text-mt-critical hover:bg-mt-critical/5' : 'border-border text-muted-foreground/50 cursor-not-allowed',
                      )}
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Roll back
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
