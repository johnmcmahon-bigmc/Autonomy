/**
 * TrendSpark — minimal deterministic sparkline (PRD-11). Plain SVG, no deps.
 */
export function TrendSpark({
  points,
  width = 220,
  height = 56,
  tone = 'accent',
}: {
  points: number[];
  width?: number;
  height?: number;
  tone?: 'accent' | 'warn' | 'critical' | 'neutral';
}) {
  if (points.length === 0) return null;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const step = width / Math.max(points.length - 1, 1);
  const path = points
    .map((p, i) => {
      const x = i * step;
      const y = height - ((p - min) / range) * (height - 6) - 3;
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const fill = `${path} L${width.toFixed(1)},${height} L0,${height} Z`;
  // SVG `stroke` needs a literal colour, not a Tailwind class — these mirror
  // the `mt` scale in tailwind.config.ts (there is no `--mt-*` CSS variable).
  const stroke =
    tone === 'warn' ? '#B45309' :
    tone === 'critical' ? '#B91C1C' :
    tone === 'neutral' ? '#5A6B66' :
    '#0F766E';
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block">
      <path d={fill} fill={stroke} opacity={0.12} />
      <path d={path} fill="none" stroke={stroke} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
