import { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useCountUp } from '@/hooks/useCountUp';
import type { RoiGaugeData } from './types';

interface Props {
  data: RoiGaugeData;
}

const SIZE = 180;
const STROKE = 10;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function parseValue(raw: string): { num: number; suffix: string } {
  const match = raw.match(/^([\d.]+)(.*)$/);
  if (!match) return { num: 0, suffix: raw };
  return { num: Number(match[1]) || 0, suffix: match[2] ?? '' };
}

export default function RoiGauge({ data }: Props) {
  const prefersReducedMotion = useReducedMotion();
  const { num, suffix } = useMemo(() => parseValue(data.value), [data.value]);
  const animated = useCountUp(num, { duration: 1100, decimals: 1 });
  const arcLength = CIRCUMFERENCE * Math.max(0, Math.min(1, data.arcPct));

  return (
    <div className="relative" style={{ width: SIZE, height: SIZE }}>
      <svg
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="-rotate-90"
        aria-hidden
      >
        <defs>
          <linearGradient id="roi-gauge-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#9D8DFF" />
            <stop offset="100%" stopColor="#594CE8" />
          </linearGradient>
        </defs>

        {/* Track */}
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          stroke="#E1DBFF"
          strokeWidth={STROKE}
          fill="none"
        />

        {/* Progress arc */}
        <motion.circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          stroke="url(#roi-gauge-grad)"
          strokeWidth={STROKE}
          strokeLinecap="round"
          fill="none"
          initial={{ strokeDasharray: `0 ${CIRCUMFERENCE}` }}
          animate={{ strokeDasharray: `${arcLength} ${CIRCUMFERENCE}` }}
          transition={{
            duration: prefersReducedMotion ? 0 : 1.1,
            ease: [0.2, 0, 0, 1],
          }}
        />

        {/* End cap dot */}
        <motion.circle
          cx={SIZE / 2}
          cy={STROKE / 2}
          r={STROKE / 2 + 2}
          fill="#594CE8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: prefersReducedMotion ? 0 : 1.0, duration: 0.2 }}
          style={{
            transformOrigin: `${SIZE / 2}px ${SIZE / 2}px`,
            transform: `rotate(${data.arcPct * 360}deg)`,
          }}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <p className="text-[28px] font-extrabold text-foreground tabular-nums leading-none">
          {animated.toFixed(1)}{suffix}
        </p>
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold mt-2 text-center px-4">
          {data.label}
        </p>
        <p className="text-[10px] text-[#52c49d] font-semibold mt-1">{data.trend}</p>
      </div>
    </div>
  );
}
