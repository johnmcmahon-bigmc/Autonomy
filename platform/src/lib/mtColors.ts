/**
 * Made Tech green palette — JS constants mirroring the `mt` scale in
 * tailwind.config.ts. Use the Tailwind `mt-*` classes wherever a className
 * will do; reach for these only where a literal colour value is required
 * (inline `style`, SVG attributes, canvas) and a Tailwind class can't be
 * used. Keep this file and the `mt` block in tailwind.config.ts in sync —
 * they are the same palette expressed for two different consumers.
 */
export const MT = {
  accent: '#0F766E',
  accentStrong: '#065F46',
  accentFg: '#F8F8FF',
  ink: '#16241F',
  inkMuted: '#5A6B66',
  inkSubtle: '#8A9A95',
  surface: '#FFFFFF',
  surfaceSunken: '#F4F8F7',
  border: '#E3ECEA',
  warn: '#B45309',
  critical: '#B91C1C',
  info: '#0D4BA8',
} as const;
