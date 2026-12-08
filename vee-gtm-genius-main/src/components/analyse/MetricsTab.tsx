import { type ComponentType, useMemo } from 'react';
import { addDays, format } from 'date-fns';
import { Target, ArrowRight, Info, ChevronRight, DollarSign, Users } from "@/components/icons/ds";
import { VeeShield, VeeTrendingUp } from '@/components/icons/VeeIcons';
import { CustomSparklesIcon } from '@/components/stars/canvas/icons/FlowIcons';
import {
  PieChart, Pie, Cell, AreaChart, Area, ResponsiveContainer,
} from 'recharts';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RevealOnScroll } from '@/components/motion/RevealOnScroll';
import { useCountUp } from '@/hooks/useCountUp';
import type { AnalyseDemoData, AnalyseFilters, KpiCard, KpiStatus, StrategicPillar } from './types';
import { ValueFlow } from './ValueFlow';

interface Props {
  data: AnalyseDemoData;
  filters: AnalyseFilters;
  onOpenValueAudit: () => void;
  onOpenPillarBreakdown: (pillarId: string) => void;
}

const PILLAR_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  'trending-up': VeeTrendingUp,
  'dollar': DollarSign,
  'shield': VeeShield,
  'users': Users,
  'sparkles': ({ className }) => <CustomSparklesIcon className={className} color="currentColor" />,
  'target': Target,
};

// ── Number parsing for counter-up ───────────────────────────────────────────────
function parseFormatted(value: string): { num: number; prefix: string; suffix: string; decimals: number } {
  const match = value.match(/^([^\d.\-]*)([\d.,\-]+)(.*)$/);
  if (!match) return { num: 0, prefix: '', suffix: value, decimals: 0 };
  const [, prefix, numericRaw, suffix] = match;
  const numeric = numericRaw.replace(/,/g, '');
  const decimals = (numeric.split('.')[1] ?? '').length;
  const num = Number(numeric);
  return {
    num: Number.isFinite(num) ? num : 0,
    prefix,
    suffix,
    decimals,
  };
}

function formatWithCommas(n: number, decimals: number): string {
  return n.toLocaleString('en-GB', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function KpiValue({ value }: { value: string }) {
  const parsed = useMemo(() => parseFormatted(value), [value]);
  const animated = useCountUp(parsed.num, { duration: 900, decimals: parsed.decimals });
  return (
    <p className="text-[34px] font-extrabold text-foreground tabular-nums leading-none">
      {parsed.prefix}{formatWithCommas(animated, parsed.decimals)}{parsed.suffix}
    </p>
  );
}

// ── Mini sparkline (KPI cards + per-pillar) ─────────────────────────────────────
function MiniSparkline({ id, data, color, width = 80, height = 40 }: {
  id: string;
  data: number[];
  color?: string;
  width?: number;
  height?: number;
}) {
  const stroke = color ?? '#594CE8';
  const points = data.map((v) => ({ v }));
  return (
    <div style={{ width, height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 2, bottom: 2, left: 0, right: 0 }}>
          <defs>
            <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={stroke} stopOpacity={0.35} />
              <stop offset="100%" stopColor={stroke} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area type="monotone" dataKey="v" stroke={stroke} strokeWidth={1.75} fill={`url(#spark-${id})`} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

const STATUS_CLASSES: Record<KpiStatus['tone'], string> = {
  strong: 'bg-[#594CE8]/12 text-[#594CE8]',
  excellent: 'bg-[#52c49d]/15 text-[#52c49d]',
  good: 'bg-[#0D4BA8]/12 text-[#0D4BA8]',
  warning: 'bg-[#F09C4B]/15 text-[#F09C4B]',
};

// ── KPI hero card ─────────────────────────────────────────────────────────────
function KpiHeroCard({ kpi, onOpen }: { kpi: KpiCard; onOpen: () => void }) {
  const sparkColor = kpi.status?.tone === 'excellent' ? '#594CE8' : '#594CE8';
  return (
    <Card variant="glass" className="overflow-hidden">
      <CardContent className="p-5">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-1.5">
            <p className="text-xs text-muted-foreground font-medium">{kpi.label}</p>
            <Info className="w-3.5 h-3.5 text-muted-foreground/60" />
          </div>
        </div>
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <KpiValue value={kpi.value} />
            {kpi.trend && (
              <p className="text-[11px] mt-2">
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#52c49d]/15 text-[#52c49d] font-semibold">
                  {kpi.trend}
                </span>
              </p>
            )}
          </div>
          <MiniSparkline id={kpi.id} data={kpi.sparklineData} color={sparkColor} width={130} height={56} />
        </div>
        {kpi.status && (
          <div className="mt-4 pt-3 border-t border-[#E1DBFF]/60 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Badge
                className={`text-[10px] font-semibold ${STATUS_CLASSES[kpi.status.tone]} border-0 hover:opacity-90`}
              >
                {kpi.status.label}
              </Badge>
              {kpi.target && (
                <span className="text-[11px] text-muted-foreground truncate">{kpi.target}</span>
              )}
            </div>
            {kpi.subtitle && (
              <button
                type="button"
                onClick={onOpen}
                className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors shrink-0"
              >
                <Target className="w-3 h-3" />
                {kpi.subtitle}
              </button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Strategic pillar row (vertical list) ────────────────────────────────────────
function StrategicPillarRow({ pillar, onOpen }: { pillar: StrategicPillar; onOpen: () => void }) {
  const Icon = PILLAR_ICONS[pillar.iconKey] ?? Target;
  const accent = pillar.accentColor ?? '#594CE8';
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group w-full flex items-center gap-4 rounded-ds-12 border border-[#E1DBFF]/50 bg-white/40 hover:bg-[#F8F8FF] px-3 py-3 transition-colors text-left"
    >
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-ds-12"
        style={{ background: `${accent}1A`, color: accent }}
      >
        <Icon className="w-5 h-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground truncate">{pillar.name}</p>
        {pillar.subtitle && (
          <p className="text-[11px] text-muted-foreground truncate">{pillar.subtitle}</p>
        )}
      </div>
      <p className="text-sm font-bold text-foreground tabular-nums shrink-0">{pillar.valueGenerated}</p>
      {pillar.trend && (
        <span className="text-[11px] font-semibold text-[#52c49d] shrink-0 px-1.5 py-0.5 rounded-full bg-[#52c49d]/12">
          ↑ {pillar.trend.replace(/^\+/, '')}
        </span>
      )}
      {pillar.sparklineData && (
        <MiniSparkline
          id={pillar.id}
          data={pillar.sparklineData}
          color={accent}
          width={80}
          height={28}
        />
      )}
      <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground shrink-0" />
    </button>
  );
}

// ── ROI benchmark bar ────────────────────────────────────────────────────────────
function RoiBenchmarkBar({ value }: { value: number }) {
  const markerPct = Math.max(2, Math.min(98, Math.round((value / 5) * 100)));
  return (
    <Card variant="glass">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center justify-between">
          <span className="flex flex-col gap-0.5">
            <span>Agentic ROI Benchmark</span>
            <span className="text-[11px] text-muted-foreground font-normal">How you compare</span>
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <div className="relative h-2.5 rounded-full bg-gradient-to-r from-[#fde4e4] via-[#fff5d0] to-[#d6f3e4] overflow-visible">
              <motion.div
                className="absolute -top-2 -translate-x-1/2 z-10"
                initial={{ left: '0%', opacity: 0 }}
                animate={{ left: `${markerPct}%`, opacity: 1 }}
                transition={{ duration: 0.9, ease: [0.2, 0, 0, 1] }}
              >
                <div className="w-3 h-6 rounded-sm bg-[#594CE8] shadow-[0_4px_12px_rgba(89,76,232,0.45)]" />
                <div className="text-[11px] text-foreground font-bold mt-1 whitespace-nowrap -translate-x-1/2 ml-1.5">{value.toFixed(1)}x</div>
              </motion.div>
            </div>
            <div className="flex justify-between text-[10px] text-muted-foreground mt-5">
              <span className="flex flex-col"><span className="font-semibold">1.0x</span><span>Bottom 25%</span></span>
              <span className="flex flex-col items-center"><span className="font-semibold">2.4x</span><span>Median</span></span>
              <span className="flex flex-col items-end"><span className="font-semibold">4.5x</span><span>Top 25%</span></span>
            </div>
          </div>
          <div className="flex flex-col items-center gap-1 shrink-0 px-3 py-2 rounded-ds-12 bg-[#F5F3FF]">
            <span className="text-[10px] uppercase tracking-widest font-bold text-[#594CE8] flex items-center gap-1">
              <span className="inline-block w-3 h-3 rounded-full bg-[#594CE8]" />
              Top Quartile
            </span>
            <span className="text-[10px] text-muted-foreground">You're in the top 25%</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ── 7-day forecast panel ─────────────────────────────────────────────────────────
function ForecastPanel({ baseValue, startDate }: { baseValue: number; startDate: Date }) {
  const series = useMemo(() => {
    const out: { day: number; date: Date; actual: number | null; projected: number | null }[] = [];
    for (let i = 0; i <= 6; i++) {
      const v = baseValue * (0.82 + i * 0.03 + (i % 2 === 0 ? 0.005 : 0.012));
      out.push({ day: i, date: addDays(startDate, i), actual: v, projected: null });
    }
    const seed = out[out.length - 1]!.actual!;
    out[out.length - 1]!.projected = seed;
    for (let i = 1; i <= 6; i++) {
      const v = seed * (1 + i * 0.025);
      out.push({ day: 6 + i, date: addDays(startDate, 6 + i), actual: null, projected: v });
    }
    return out;
  }, [baseValue, startDate]);

  const projectedFinal = series[series.length - 1]!.projected!;
  const upliftPct = Math.round(((projectedFinal - baseValue) / baseValue) * 100);
  const labels = [series[0]!.date, series[3]!.date, series[6]!.date, series[9]!.date, series[12]!.date];

  return (
    <Card variant="glass">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center justify-between">
          <span className="flex flex-col gap-0.5">
            <span>7-Day Value Forecast</span>
            <span className="text-[11px] text-muted-foreground font-normal">Projected value based on current trends</span>
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-end gap-4">
          <div className="flex-1 min-w-0">
            <div className="h-32">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
                  <defs>
                    <linearGradient id="forecast-actual" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#594CE8" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="#594CE8" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="forecast-projected" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#9D8DFF" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="#9D8DFF" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Area
                    type="monotone"
                    dataKey="actual"
                    stroke="#594CE8"
                    strokeWidth={2}
                    fill="url(#forecast-actual)"
                    connectNulls={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="projected"
                    stroke="#9D8DFF"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    fill="url(#forecast-projected)"
                    connectNulls={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
              {labels.map((d, i) => (
                <span key={i}>{format(d, 'MMM d')}</span>
              ))}
            </div>
          </div>
          <div className="shrink-0 px-3 py-3 rounded-ds-12 bg-[#F5F3FF] flex flex-col items-start gap-0.5 min-w-[120px]">
            <span className="text-[10px] uppercase tracking-widest font-semibold text-muted-foreground">Forecasted Value</span>
            <span className="text-xl font-extrabold text-foreground tabular-nums">£2.78M</span>
            <span className="text-[10px] text-[#52c49d] font-semibold">↑ {upliftPct}% vs this week</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Component ────────────────────────────────────────────────────────────────────
export default function MetricsTab({ data, filters, onOpenValueAudit, onOpenPillarBreakdown }: Props) {
  const roiKpi = data.kpis.find((k) => k.id === 'kpi-roi');
  const roiNumeric = roiKpi ? parseFormatted(roiKpi.value).num : 3.6;

  return (
    <div className="space-y-6 mt-6">
      {/* KPI Hero Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {data.kpis.map((kpi, i) => (
          <RevealOnScroll key={kpi.id} delay={i * 0.06}>
            <KpiHeroCard kpi={kpi} onOpen={onOpenValueAudit} />
          </RevealOnScroll>
        ))}
      </div>

      {/* Value Composition + Strategic Pillars (with ambient value-flow overlay) */}
      <div className="relative">
        <ValueFlow />
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 relative">
          {/* Value Composition Donut */}
          <Card variant="glass" className="lg:col-span-3">
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
                    Value Composition
                    <Info className="w-3.5 h-3.5 text-muted-foreground/60" />
                  </CardTitle>
                  <p className="text-[11px] text-muted-foreground mt-0.5">Where your agentic value comes from</p>
                </div>
                <div className="flex items-center gap-2">
                  <Select defaultValue="pillar">
                    <SelectTrigger className="h-8 w-auto text-xs bg-white/70">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pillar">By Strategic Pillar</SelectItem>
                      <SelectItem value="agent">By Agent</SelectItem>
                      <SelectItem value="team">By Team</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
                    <span className="inline-block w-3 h-3 -translate-y-px">
                      <svg viewBox="0 0 12 12" className="w-3 h-3"><path d="M2 9 L5 6 L7 8 L10 4" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </span>
                    View trend
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-6 items-center">
                <RevealOnScroll>
                  <div className="relative mx-auto" style={{ width: 220, height: 220 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data.valueComposition.slices}
                          cx="50%"
                          cy="50%"
                          innerRadius={72}
                          outerRadius={100}
                          dataKey="value"
                          strokeWidth={2}
                          stroke="#fff"
                          animationBegin={300}
                          animationDuration={900}
                        >
                          {data.valueComposition.slices.map((slice, i) => (
                            <Cell key={i} fill={slice.color} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold">Total Value</span>
                      <span className="text-[26px] font-extrabold text-foreground tabular-nums leading-none mt-0.5">{data.valueComposition.total}</span>
                      <span className="text-[10px] text-[#52c49d] font-semibold mt-1.5">{data.valueComposition.delta}</span>
                    </div>
                  </div>
                </RevealOnScroll>
                <div className="space-y-2">
                  {data.valueComposition.slices.map((slice) => (
                    <div key={slice.name} className="grid grid-cols-[auto_1fr_auto_40px] items-center gap-3 text-sm">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: slice.color }} />
                      <span className="text-muted-foreground truncate">{slice.name}</span>
                      <span className="font-semibold text-foreground tabular-nums">£{slice.value.toLocaleString('en-GB')}K</span>
                      <span className="text-muted-foreground text-right text-xs">{slice.percentage}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-5 flex items-center justify-between gap-3 rounded-ds-12 bg-[#F5F3FF] px-4 py-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <CustomSparklesIcon className="w-3.5 h-3.5 shrink-0" color="#594CE8" />
                  <p className="text-[11px] text-foreground truncate">
                    <span className="font-semibold">{data.valueComposition.topDriver}</span> is your top value driver this week.
                  </p>
                </div>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#594CE8] hover:underline shrink-0"
                >
                  View insights <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </CardContent>
          </Card>

          {/* Strategic Pillars vertical list */}
          <Card variant="glass" className="lg:col-span-2">
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <CardTitle className="text-sm font-semibold">Strategic Pillars</CardTitle>
                  <p className="text-[11px] text-muted-foreground mt-0.5">Performance against your business priorities</p>
                </div>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#594CE8] hover:underline shrink-0"
                >
                  View all pillars <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.strategicPillars.map((pillar, i) => (
                <RevealOnScroll key={pillar.id} delay={i * 0.05}>
                  <StrategicPillarRow
                    pillar={pillar}
                    onOpen={() => onOpenPillarBreakdown(pillar.id)}
                  />
                </RevealOnScroll>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ROI Benchmark + 7-Day Forecast */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <RevealOnScroll>
          <RoiBenchmarkBar value={roiNumeric} />
        </RevealOnScroll>
        <RevealOnScroll delay={0.08}>
          <ForecastPanel baseValue={roiNumeric * 1000} startDate={addDays(filters.dateRange.to, 1)} />
        </RevealOnScroll>
      </div>
    </div>
  );
}
