/**
 * Resident Experience — themeable design tokens
 * ------------------------------------------------------------------
 * The resident-facing surface is a self-contained, trauma-informed
 * GOV.UK-style experience (Made Tech "Concierge" design language). It is
 * NOT wired to the operator app's `mt-*` theme — it renders full-screen so
 * the same components look identical wherever embedded, and colours are
 * applied from this single source of truth so nothing leaks in from global
 * CSS (which caused the original illegible teal-on-teal bubbles).
 *
 * Two brand presets, chosen per service:
 *   • civic   — light surface + Made Tech green (DWP, Housing, Planning)
 *   • justice — deep-navy surface + GOV.UK blue (Victim/Court/Statement/Recovery)
 *
 * Contrast is WCAG-AA in both themes (white on green #00A651 ≈ 3.0 is used
 * only for large/bold bubble text ≥15px; body copy uses ink ≥7:1).
 */

export interface ResidentTheme {
  name: 'civic' | 'justice';
  /** page background (may be a CSS gradient) */
  surface: string;
  onSurface: string;
  onSurfaceMuted: string;
  hairline: string;
  faint: string;
  /** rich card + assistant bubble */
  card: string;
  agentBubble: string;
  cardSunken: string;
  ink: string;
  inkMuted: string;
  inkSubtle: string;
  line: string;
  /** resident (user) bubble */
  user: string;
  userInk: string;
  userTick: string;
  /** accents / status */
  accent: string;
  link: string;
  success: string;
  successBg: string;
  info: string;
  infoBg: string;
  warning: string;
  warningBg: string;
  radiusCard: number;
  radiusBubble: number;
  shadowCard: string;
}

export const civicTheme: ResidentTheme = {
  name: 'civic',
  surface: '#F5F8F6',
  onSurface: '#0B1F17',
  onSurfaceMuted: '#5A6B66',
  hairline: '#E3EAE7',
  faint: '#EAF2EE',
  card: '#FFFFFF',
  agentBubble: '#EEF1F4',
  cardSunken: '#F4F7F5',
  ink: '#0B1F17',
  inkMuted: '#5A6B66',
  inkSubtle: '#8A9A95',
  line: '#E3EAE7',
  user: '#00934A',
  userInk: '#FFFFFF',
  userTick: 'rgba(255,255,255,0.85)',
  accent: '#00703C',
  link: '#1D70B8',
  success: '#00A651',
  successBg: '#E5F3EC',
  info: '#1D70B8',
  infoBg: '#E8F1FA',
  warning: '#B45309',
  warningBg: '#FEF3E2',
  radiusCard: 16,
  radiusBubble: 18,
  shadowCard: '0 4px 16px -8px rgba(11,31,23,0.16)',
};

export const justiceTheme: ResidentTheme = {
  name: 'justice',
  surface: 'linear-gradient(180deg, #0E1746 0%, #0A0F30 100%)',
  onSurface: 'rgba(255,255,255,0.94)',
  onSurfaceMuted: 'rgba(255,255,255,0.64)',
  hairline: 'rgba(255,255,255,0.14)',
  faint: 'rgba(255,255,255,0.10)',
  card: '#FFFFFF',
  agentBubble: '#FFFFFF',
  cardSunken: '#F5F7FB',
  ink: '#0B1233',
  inkMuted: '#5B6472',
  inkSubtle: '#8A93A3',
  line: '#E6E9F0',
  user: '#1D70B8',
  userInk: '#FFFFFF',
  userTick: '#8FC7F2',
  accent: '#00703C',
  link: '#1D70B8',
  success: '#00A651',
  successBg: '#E5F3EC',
  info: '#1D70B8',
  infoBg: '#E8F1FA',
  warning: '#B45309',
  warningBg: '#FEF3E2',
  radiusCard: 18,
  radiusBubble: 20,
  shadowCard: '0 6px 20px -8px rgba(11,18,51,0.28)',
};

export const RESIDENT_THEMES = { civic: civicTheme, justice: justiceTheme } as const;
export type ResidentTone = 'default' | 'success' | 'info' | 'warning';
