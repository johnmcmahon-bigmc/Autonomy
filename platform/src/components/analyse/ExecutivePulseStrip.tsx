import { useMemo } from 'react';
import { AreaChart, Area, ResponsiveContainer } from 'recharts';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useCountUp } from '@/hooks/useCountUp';
import type { PulseMetric, MomentumSeries } from './types';

interface Props {
  metrics: PulseMetric[];
  momentum: MomentumSeries;
}

function parseFormatted(value: string): { num: number; prefix: string; suffix: string; decimals: number } {
  const match = value.match(/^([^\d.\-]*)([\d.,\-]+)(.*)$/);
  if (!match) return { num: 0, prefix: '', suffix: value, decimals: 0 };
  const [, prefix, numericRaw, suffix] = match;
  const numeric = numericRaw.replace(/,/g, '');
  const decimals = (numeric.split('.')[1] ?? '').length;
  const num = Number(numeric);
  return { num: Number.isFinite(num) ? num : 0, prefix, suffix, decimals };
}

function PulseValue({ value }: { value: string }) {
  const parsed = useMemo(() => parseFormatted(value), [value]);
  const animated = useCountUp(parsed.num, { duration: 900, decimals: parsed.decimals });
  return (
    <span className="text-2xl font-bold text-foreground tabular-nums leading-none">
      {parsed.prefix}
      {animated.toLocaleString('en-GB', {
        minimumFractionDigits: parsed.decimals,
        maximumFractionDigits: parsed.decimals,
      })}
      {parsed.suffix}
    </span>
  );
}

const TONE_CLASS: Record<PulseMetric['deltaTone'], string> = {
  positive: 'text-[#52c49d]',
  negative: 'text-[#c9201d]',
  neutral: 'text-muted-foreground',
};

export default function ExecutivePulseStrip({ metrics, momentum }: Props) {
  const points = useMemo(() => momentum.points.map((v) => ({ v })), [momentum.points]);

  return (
    <Card variant="glass" className="overflow-hidden">
      <div className="px-6 py-4">
        <p className="text-[10px] font-bold tracking-[0.18em] uppercase text-[#594CE8] mb-3">
          Executive Pulse
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-6 gap-y-4">
          {metrics.map((m) => (
            <div key={m.id} className="flex flex-col gap-1.5 min-w-0">
              <p className="text-[11px] text-muted-foreground font-medium truncate">{m.label}</p>
              <div className="flex items-baseline gap-2">
                <PulseValue value={m.value} />
                <span className={`text-[11px] font-semibold whitespace-nowrap ${TONE_CLASS[m.deltaTone]}`}>
                  {m.delta}
                </span>
              </div>
            </div>
          ))}
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] text-muted-foreground font-medium">Momentum</p>
              <Badge className="text-[10px] bg-[#52c49d]/15 text-[#52c49d] border-[#52c49d]/20 hover:bg-[#52c49d]/20 shrink-0">
                {momentum.label}
              </Badge>
            </div>
            <div className="h-8 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={points} margin={{ top: 2, bottom: 2, left: 0, right: 0 }}>
                  <defs>
                    <linearGradient id="momentum-grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#594CE8" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#594CE8" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="v" stroke="#594CE8" strokeWidth={1.5} fill="url(#momentum-grad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
