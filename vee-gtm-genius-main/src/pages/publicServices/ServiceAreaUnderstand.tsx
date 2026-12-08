import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Gauge, ClipboardCheck, TrendingUp } from 'lucide-react';
import { Check, X, Bell, TrendingDown, Minus } from '@/components/icons/ds';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { getServiceArea } from '@/data/serviceAreaRegistry';
import { analyticsForDomain, SEVERITY_META, type Trend } from '@/data/analyticsRegistry';
import { MT } from '@/lib/mtColors';

type Tab = 'outcomes' | 'monitors' | 'scorecards';
const TABS: { id: Tab; label: string; icon: typeof Gauge }[] = [
  { id: 'outcomes', label: 'Outcomes', icon: Gauge },
  { id: 'monitors', label: 'Monitors', icon: Bell },
  { id: 'scorecards', label: 'Scorecards', icon: ClipboardCheck },
];

// Trend colour is a reserved status signal, always paired with an arrow icon.
const TREND_META: Record<Trend, { color: string; icon: typeof TrendingUp }> = {
  good: { color: MT.accent, icon: TrendingUp },
  bad: { color: MT.critical, icon: TrendingDown },
  flat: { color: MT.inkMuted, icon: Minus },
};

export default function ServiceAreaUnderstand() {
  const { areaId } = useParams<{ areaId: string }>();
  const area = getServiceArea(areaId);
  const [tab, setTab] = useState<Tab>('outcomes');
  if (!area) return null;
  const a = analyticsForDomain(area.domain);
  const hasData = a.kpis.length > 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Understand</h1>
        <p className="text-muted-foreground mt-1 max-w-2xl">
          Public-service outcomes and assurance for {area.name} — not just automation counts.
        </p>
      </div>

      {!hasData ? (
        <Card className="p-10 bg-white/70 backdrop-blur-sm border-dashed border-border/70 text-center">
          <Gauge className="h-7 w-7 mx-auto text-muted-foreground/50" />
          <p className="text-sm font-medium text-foreground mt-2">No outcomes yet for {area.name}</p>
          <p className="text-xs text-muted-foreground mt-1">Publish and run routines to start measuring outcomes.</p>
        </Card>
      ) : (
        <>
          <div className="flex items-center gap-1 flex-wrap border-b border-border/50 pb-2">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  'flex items-center gap-1.5 rounded-ds-8 px-3 py-1.5 text-sm font-medium transition-colors',
                  tab === t.id ? 'bg-mt-accent/10 text-mt-accent' : 'text-muted-foreground hover:text-foreground hover:bg-black/[0.03]',
                )}
              >
                <t.icon className="h-3.5 w-3.5" /> {t.label}
              </button>
            ))}
          </div>

          {tab === 'outcomes' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {a.kpis.map((k) => {
                  const tm = TREND_META[k.trend];
                  return (
                    <Card key={k.label} className="p-4 bg-white/70 backdrop-blur-sm border-border/60">
                      <p className="text-2xl font-bold text-foreground tabular-nums">{k.value}</p>
                      <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{k.label}</p>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium mt-1.5" style={{ color: tm.color }}>
                        <tm.icon className="h-3 w-3" /> {k.delta}
                      </span>
                    </Card>
                  );
                })}
              </div>

              <Card className="p-5 bg-white/70 backdrop-blur-sm border-border/60">
                <h3 className="text-sm font-semibold text-foreground mb-3">Resolution rate by procedure</h3>
                <div className="space-y-3">
                  {a.resolutionByProcedure.map((r) => (
                    <div key={r.name}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-foreground">{r.name}</span>
                        <span className="font-semibold text-foreground tabular-nums">{r.pct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-muted/60 overflow-hidden">
                        <div className="h-full rounded-full bg-mt-accent" style={{ width: `${r.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}

          {tab === 'monitors' && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground mb-1">Saved queries a quality officer can define without code.</p>
              {a.monitors.map((m) => {
                const sev = SEVERITY_META[m.severity];
                return (
                  <Card key={m.name} className="p-4 bg-white/70 backdrop-blur-sm border-border/60 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: sev.color }} />
                      <span className="text-sm text-foreground truncate">{m.name}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-lg font-bold text-foreground tabular-nums">{m.count}</span>
                      <Badge variant="outline" style={{ color: sev.color, borderColor: `${sev.color}40` }}>{sev.label}</Badge>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {tab === 'scorecards' && (
            <div className="space-y-4">
              {a.scorecards.map((s) => {
                const passed = s.checks.filter((c) => c.pass).length;
                return (
                  <Card key={s.procedure} className="p-5 bg-white/70 backdrop-blur-sm border-border/60">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-semibold text-foreground">{s.procedure}</h3>
                      <Badge variant="outline" className={cn(passed === s.checks.length ? 'border-mt-accent/30 text-mt-accent' : 'border-mt-warn/30 text-mt-warn')}>
                        {passed}/{s.checks.length} passing
                      </Badge>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1.5">
                      {s.checks.map((c) => (
                        <div key={c.label} className="flex items-center gap-2">
                          {c.pass
                            ? <Check className="h-3.5 w-3.5 text-mt-accent shrink-0" />
                            : <X className="h-3.5 w-3.5 text-mt-critical shrink-0" />}
                          <span className={cn('text-sm', c.pass ? 'text-foreground' : 'text-mt-critical')}>{c.label}</span>
                        </div>
                      ))}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
