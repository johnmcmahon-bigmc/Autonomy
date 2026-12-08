import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Building2,
  Cpu,
  Users,
  Target,
  XCircle,
  BarChart3,
  RefreshCw,
  Plus,
  ArrowRight,
  Wand2,
  Eye,
  TrendingDown,
} from '@/components/icons/ds';
import SEO from '@/components/SEO';
import { FitEngineShell } from '@/components/icp-fit-engine/FitEngineShell';
import { MetricTile } from '@/components/icp-fit-engine/MetricTile';
import { FitScoreRing } from '@/components/icp-fit-engine/FitScoreRing';
import { ConfidenceBadge } from '@/components/icp-fit-engine/ConfidenceBadge';
import { useICPFitEngine } from '@/hooks/useICPFitEngine';
import { cn } from '@/lib/utils';

function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toString();
}

// Journey modules — kept to the four entry points that matter on the
// landing page. Evidence Explorer / Agent Impact / Next Actions were
// removed to reduce cognitive load; they're reachable from the relevant
// sub-pages instead. Each card targets one decision: create the ICP,
// understand how it scores, see who fits, or accept the latest delta.
const JOURNEY_MODULES = [
  {
    title: 'Create ICP',
    description: 'Generate or refresh your ICP from website, documents and CRM.',
    icon: Plus,
    to: '/icp-fit-engine/create',
  },
  {
    title: 'Scoring Model',
    description: 'See how accounts score against your ICP — weights, signals and evidence.',
    icon: BarChart3,
    to: '/icp-fit-engine/scoring',
  },
  {
    title: 'Matched Accounts',
    description: 'Accounts ranked by ICP fit with recommended actions and next-best targets.',
    icon: Users,
    to: '/icp-fit-engine/accounts',
  },
  {
    title: 'Delta Refresh',
    description: 'Proposed updates from the latest evidence — review and apply.',
    icon: RefreshCw,
    to: '/icp-fit-engine/refresh',
  },
] as const;

const SECTION_ICON: Record<string, typeof Building2> = {
  firmographics: Building2,
  technographics: Cpu,
  pain_motivation: Target,
  buying_committee: Users,
  buying_triggers: Wand2,
  disqualification: XCircle,
  competitive_alternatives: TrendingDown,
  channels_influence: Eye,
};

export default function ICPFitEngine() {
  const { engine: icp } = useICPFitEngine();
  const fitScore = Math.round(icp.confidenceScore * 100);
  const marketFit = Math.round(icp.marketFitScore * 100);

  return (
    <>
      <SEO
        title="ICP Fit"
        description="A living, evidence-backed ICP that powers every agent in your GTM motion."
      />
      <FitEngineShell
        title="ICP Fit"
        description="Your targeting brain for the entire GTM system."
        backTo="/icp"
        backLabel="Back to ICP"
      >
        <Card className="bg-card/60 backdrop-blur-sm border-border/50 overflow-hidden">
          <CardContent className="p-6">
            <div className="flex flex-col lg:flex-row gap-6">
              <div className="flex-1 min-w-0 space-y-4">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <div className="flex items-center gap-2 mb-1.5">
                      <h2 className="text-xl font-extrabold tracking-tight text-foreground">
                        {icp.name}
                      </h2>
                      <Badge className="bg-[#53C59D] text-[#F8F8FF] uppercase tracking-widest text-[10px] font-bold">
                        Active
                      </Badge>
                    </div>
                    <p className="text-sm text-corp-violet-dark3 max-w-xl">{icp.description}</p>
                  </div>
                  <FitScoreRing score={fitScore} size={108} label="ICP fit" />
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2">
                  <MetricTile
                    label="Addressable accounts"
                    value={formatCount(icp.addressableAccounts)}
                    caption="+18% vs last month"
                  />
                  <MetricTile
                    label="Win-rate uplift"
                    value={`+${icp.winRateUplift}%`}
                    caption="vs non-ICP accounts"
                  />
                  <MetricTile
                    label="Revenue influenced"
                    value={`£${(icp.revenueInfluenced / 1_000_000).toFixed(1)}M`}
                    caption="Last 90 days"
                  />
                  <MetricTile
                    label="Agents powered"
                    value={icp.agentsPowered}
                    caption="Across 6 categories"
                  />
                </div>
              </div>

              <aside className="lg:w-[280px] lg:border-l lg:border-border/50 lg:pl-6 space-y-3">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.1em] font-bold text-corp-violet-dark3 mb-2">
                    ICP Health
                  </p>
                  <div className="space-y-2">
                    <HealthRow label="Confidence" value={<ConfidenceBadge value={icp.confidenceScore} />} />
                    <HealthRow label="Data freshness" value={<span className="text-sm font-bold">{icp.dataFreshness}</span>} />
                    <HealthRow
                      label="Signals tracked"
                      value={<span className="text-sm font-bold tabular-nums">{formatCount(icp.signalsTracked)}</span>}
                    />
                    <HealthRow
                      label="Sources active"
                      value={<span className="text-sm font-bold tabular-nums">{icp.sourcesActive}</span>}
                    />
                    <HealthRow
                      label="Market fit"
                      value={<span className="text-sm font-bold tabular-nums">{marketFit}/100</span>}
                    />
                  </div>
                </div>
              </aside>
            </div>
          </CardContent>
        </Card>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-foreground">Journey modules</h3>
            <span className="text-[11px] uppercase tracking-[0.1em] font-bold text-corp-violet-dark3">
              {JOURNEY_MODULES.length} modules
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {JOURNEY_MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <Link
                  key={mod.title}
                  to={mod.to}
                  className="group block rounded-[14px] border border-border/60 bg-card/60 p-4 transition-colors hover:border-corp-accent/60"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="inline-flex items-center justify-center w-9 h-9 rounded-[10px] bg-corp-violet-light/40">
                      <Icon className="w-4 h-4 text-corp-accent" />
                    </span>
                    <ArrowRight className="w-4 h-4 text-corp-violet-dark3 group-hover:text-corp-accent transition-colors" />
                  </div>
                  <h4 className="text-sm font-bold text-foreground mb-1">{mod.title}</h4>
                  <p className="text-xs text-corp-violet-dark3 line-clamp-2">{mod.description}</p>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="text-base font-bold text-foreground">ICP sections</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {icp.sections.map((section) => {
              const Icon = SECTION_ICON[section.type] ?? Building2;
              return (
                <Card
                  key={section.id}
                  className="bg-card/60 backdrop-blur-sm border-border/50 p-4"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-[8px] bg-corp-violet-light/40">
                      <Icon className="w-4 h-4 text-corp-accent" />
                    </span>
                    <ConfidenceBadge value={section.confidence} />
                  </div>
                  <h4 className="text-sm font-bold text-foreground mb-1">{section.title}</h4>
                  <p className="text-xs text-corp-violet-dark3 line-clamp-2 mb-3">
                    {section.summary}
                  </p>
                  <div className="space-y-1.5">
                    <ProgressBar label="Completeness" value={section.completeness} />
                    <p className="text-[11px] text-corp-violet-dark3">
                      Impact on fit: +{Math.round(section.impactOnFitScore * 100)}%
                    </p>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        <footer className="flex items-center justify-between gap-3 flex-wrap pt-2 border-t border-border/40">
          <div className="flex items-center gap-3 text-xs text-corp-violet-dark3">
            <span>Last updated {icp.dataFreshness}</span>
            <span>·</span>
            <span>{icp.sourcesActive} active data sources</span>
            <span>·</span>
            <span>{formatCount(icp.signalsTracked)} signals tracked</span>
            <span>·</span>
            <span>{icp.modelVersion}</span>
          </div>
          <Link
            to="/icp"
            className="text-[12px] font-semibold text-corp-violet-dark3 hover:text-corp-accent"
          >
            Open classic ICP →
          </Link>
        </footer>
      </FitEngineShell>
    </>
  );
}

function HealthRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[11px] uppercase tracking-[0.1em] font-semibold text-corp-violet-dark3">
        {label}
      </span>
      {value}
    </div>
  );
}

// Brand-aligned health colours: high = #53C59D, medium = #F09C4B, low = #C91E1C.
// Matches the ConfidenceBadge palette and the design-system semantic gradients
// so completeness, confidence and badge tones all read as one decision.
function ProgressBar({ label, value }: { label: string; value: number }) {
  const pct = Math.round(value * 100);
  const fill =
    pct >= 70 ? 'bg-[#53C59D]' : pct >= 40 ? 'bg-[#F09C4B]' : 'bg-[#C91E1C]';
  return (
    <div>
      <div className="flex items-center justify-between text-[11px] text-corp-violet-dark3 mb-1">
        <span>{label}</span>
        <span className="font-bold tabular-nums">{pct}%</span>
      </div>
      <div className="relative h-1.5 rounded-full bg-corp-violet-light/40 overflow-hidden">
        <div
          className={cn('absolute inset-y-0 left-0 rounded-full', fill)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
