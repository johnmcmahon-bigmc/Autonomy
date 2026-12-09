import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Target,
  Users,
  Megaphone,
  BarChart3,
  Trophy,
  Send,
  RefreshCw,
  Play,
  ArrowRight,
} from '@/components/icons/ds';
import SEO from '@/components/SEO';
import { FitEngineShell } from '@/components/icp-fit-engine/FitEngineShell';
import { MetricTile } from '@/components/icp-fit-engine/MetricTile';
import { useICPFitEngine } from '@/hooks/useICPFitEngine';
import type { PoweredAgent } from '@/types/icpFitEngine';
import { cn } from '@/lib/utils';

const CATEGORY_ICON: Record<PoweredAgent['category'], typeof Target> = {
  targeting: Target,
  persona: Users,
  messaging: Megaphone,
  sales: Trophy,
  ops: RefreshCw,
  analysis: BarChart3,
};

const STATUS_TONE: Record<PoweredAgent['status'], string> = {
  active: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  available: 'bg-corp-violet-light/40 text-corp-accent border-corp-violet-light',
  paused: 'bg-amber-100 text-amber-700 border-amber-200',
};

export default function ICPFitEngineAgents() {
  const { engine: icp } = useICPFitEngine();
  const agents = icp.agents;
  const activeAgents = agents.filter((a) => a.status === 'active').length;

  return (
    <>
      <SEO title="Agent Impact" description="How the ICP powers agents across Vee." />
      <FitEngineShell
        title="Agents Powered by this ICP"
        description="See how your ICP powers every agent in Vee."
        actions={
          <Button variant="outline">
            <Send className="h-3.5 w-3.5 mr-1.5" />
            Export report
          </Button>
        }
      >
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <MetricTile label="Agents powered" value={String(agents.length)} caption="across categories" />
          <MetricTile label="Active" value={String(activeAgents)} caption="running now" />
          <MetricTile label="ICP coverage" value="92%" caption="fields used" />
          <MetricTile label="Impact uplift" value="+34%" caption="vs baseline" />
          <MetricTile label="Pipeline influence" value="£4.2M" caption="this quarter" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {agents.map((agent) => {
            const Icon = CATEGORY_ICON[agent.category];
            return (
              <Card
                key={agent.id}
                className="bg-card/60 backdrop-blur-sm border-border/50"
              >
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="inline-flex items-center justify-center w-9 h-9 rounded-[10px] bg-corp-violet-light/40 shrink-0">
                        <Icon className="w-4 h-4 text-corp-accent" />
                      </span>
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-foreground truncate">
                          {agent.name}
                        </h4>
                        <p className="text-[11px] uppercase tracking-[0.1em] font-bold text-corp-violet-dark3 capitalize">
                          {agent.category}
                        </p>
                      </div>
                    </div>
                    <span
                      className={cn(
                        'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest border shrink-0',
                        STATUS_TONE[agent.status],
                      )}
                    >
                      {agent.status}
                    </span>
                  </div>
                  <p className="text-sm text-corp-violet-dark3 line-clamp-3">
                    {agent.description}
                  </p>
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.1em] font-bold text-corp-violet-dark3 mb-1">
                      ICP fields used
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {agent.fieldsUsed.map((f) => (
                        <Badge
                          key={f}
                          variant="outline"
                          className="text-[10px] font-normal border-border/60 bg-background/60"
                        >
                          {f}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-border/40">
                    <span className="text-[11px] font-bold text-emerald-600">
                      {agent.expectedValue}
                    </span>
                    {agent.status === 'available' ? (
                      <Button size="sm">
                        <Play className="h-3 w-3 mr-1.5" />
                        Activate
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline">
                        Manage
                        <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </FitEngineShell>
    </>
  );
}
