import { AlertTriangle, Info, Lightbulb, ArrowRight } from "@/components/icons/ds";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { CustomSparklesIcon, CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ResponsiveContainer, BarChart, Bar, LineChart, Line } from 'recharts';
import ExecutivePulseStrip from './ExecutivePulseStrip';
import RoiGauge from './RoiGauge';
import type { AnalyseDemoData, ObservationChart } from './types';

interface Props {
  data: AnalyseDemoData;
}

const STATUS_ICON = {
  success: <VeeCircleCheck className="w-4 h-4 text-[#52c49d] shrink-0 mt-0.5" />,
  warning: <AlertTriangle className="w-4 h-4 text-[#F09C4B] shrink-0 mt-0.5" />,
  info: <Info className="w-4 h-4 text-[#0D4BA8] shrink-0 mt-0.5" />,
} as const;

function ObservationPreview({ chart }: { chart: ObservationChart }) {
  const data = chart.data.map((v) => ({ v }));
  const tone = chart.valueTone === 'negative' ? '#c9201d' : '#52c49d';
  return (
    <div className="flex items-center gap-3 mt-2">
      <div className="flex-1 h-10">
        <ResponsiveContainer width="100%" height="100%">
          {chart.kind === 'bar' ? (
            <BarChart data={data} margin={{ top: 2, bottom: 2, left: 0, right: 0 }}>
              <Bar dataKey="v" fill={tone} radius={[2, 2, 0, 0]} />
            </BarChart>
          ) : (
            <LineChart data={data} margin={{ top: 2, bottom: 2, left: 0, right: 0 }}>
              <Line type="monotone" dataKey="v" stroke={tone} strokeWidth={2} dot={false} />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
      <span className={`text-sm font-bold tabular-nums shrink-0 ${chart.valueTone === 'negative' ? 'text-[#c9201d]' : 'text-[#52c49d]'}`}>
        {chart.valueLabel}
      </span>
    </div>
  );
}

export default function BriefingTab({ data }: Props) {
  return (
    <div className="space-y-6 mt-6">
      {/* Executive Pulse strip */}
      <ExecutivePulseStrip metrics={data.executivePulse} momentum={data.momentum} />

      {/* Executive Summary */}
      <Card>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-6 items-center">
            <div>
              <div className="flex items-start gap-3 mb-4">
                <span className="p-2 rounded-ds-12 bg-[#F5F3FF] shrink-0">
                  <CustomSparklesIcon className="w-5 h-5" color="#594CE8" />
                </span>
                <div>
                  <h2 className="text-[22px] font-extrabold text-foreground leading-tight">Executive Summary</h2>
                  <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
                    In the last 90 days, your active agent fleet generated{' '}
                    <span className="font-semibold text-[#52c49d]">£312K in Gross Value</span> across 14,208 automated tasks.
                    This represents a Net Agentic ROI of 17.1x against platform compute costs.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                {data.executiveSummaryHighlights.map((h) => (
                  <div key={h.id} className="flex items-start gap-2">
                    <VeeCircleCheck className="w-4 h-4 text-[#52c49d] shrink-0 mt-0.5" />
                    <p className="text-[13px] leading-relaxed">
                      <span className="font-bold text-foreground">{h.title}</span>{' '}
                      <span className="text-muted-foreground">{formatHighlight(h.body)}</span>
                    </p>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-center lg:justify-end">
              <RoiGauge data={data.roiGauge} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Two-column: Key Actions + Causal Intelligence */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Key Actions Taken */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <CustomBoltIcon className="w-4 h-4" color="#594CE8" />
              Key Actions Taken
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border">
              {data.keyActions.map((action) => (
                <div key={action.id} className="flex gap-3 px-6 py-3">
                  {STATUS_ICON[action.status]}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">
                      <span className="font-semibold text-foreground">{action.agentName}:</span>{' '}
                      <span className="text-muted-foreground">{action.description}</span>
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground/60 shrink-0 self-start mt-0.5">{action.relativeTime}</p>
                </div>
              ))}
            </div>
            <div className="px-6 py-3 border-t border-border">
              <button
                type="button"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#594CE8] hover:underline"
              >
                View all actions <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </CardContent>
        </Card>

        {/* Derived Intelligence & Prescribed Actions */}
        <Card className="lg:col-span-3">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Lightbulb className="w-4 h-4 text-[#594CE8]" />
                Derived Intelligence &amp; Prescribed Actions
                <Info className="w-3.5 h-3.5 text-muted-foreground/60" />
              </CardTitle>
              <span className="text-xs text-primary hover:underline cursor-pointer font-medium">
                Causal Analysis
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.causalInsights.map((insight) => (
              <div key={insight.id} className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-ds-12 border border-border p-4">
                {/* Observation */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-bold tracking-[0.1em] uppercase text-muted-foreground">
                      Observation
                    </span>
                    <Badge variant="outline" className="text-[10px] font-medium">
                      {insight.observationCategory}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {insight.observationText}
                  </p>
                  {insight.observationChart && (
                    <ObservationPreview chart={insight.observationChart} />
                  )}
                </div>

                {/* Prescribed Action */}
                <div className="space-y-2 md:border-l md:border-border md:pl-4">
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-bold tracking-[0.1em] uppercase text-primary">
                      Prescribed Action
                    </span>
                    <Badge className="text-[10px] font-medium bg-primary/10 text-primary border-primary/20 hover:bg-primary/15">
                      {insight.prescribedCategory}
                    </Badge>
                  </div>
                  <p className="text-sm font-semibold text-foreground">{insight.prescribedTitle}</p>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {insight.prescribedDescription}
                  </p>
                  <Button size="sm" className="mt-1 gap-1.5">
                    Execute <CustomBoltIcon className="w-3.5 h-3.5" color="currentColor" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ── Helpers ──────────────────────────────────────────────────────────────────────

function formatHighlight(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i} className="text-[#52c49d]">{part.slice(2, -2)}</strong>;
    }
    return <span key={i}>{part}</span>;
  });
}
