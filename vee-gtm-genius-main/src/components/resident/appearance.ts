/**
 * Resident Experience — appearance / branding
 * ------------------------------------------------------------------
 * One config controls how EVERY resident surface looks — the live service
 * conversation (/public-services/:area/resident) and the showcase alike. It
 * covers the header logo, the icon shown beside each assistant message, the
 * home-screen / favicon, the organisation name + verified label, and granular
 * custom CSS (theme variables on `.resident-root`, or the `.resident-*` class
 * hooks below).
 *
 * Persisted in localStorage (so it applies immediately without a migration).
 * Wiring this to an org-scoped DB row later lets it reach real residents on
 * their own devices — the injection point (ResidentSurface) and the config
 * contract stay the same. Image fields accept a hosted URL or a data: URL.
 */
import { createContext, useCallback, useState, useEffect } from 'react';
import type { ResidentTheme } from './theme';

const LS_KEY = 'vee_resident_appearance';
const LEGACY_CSS_KEY = 'vee_resident_custom_css';

export interface AppearanceConfig {
  /** Custom CSS injected into the surface (variables and/or `.resident-*` hooks). */
  css: string;
  /** Organisation name shown in the header (e.g. "Camden"). */
  organisationName: string;
  /** Verified-service label shown in the header popover. */
  verifiedLabel: string;
  /** Logo shown at the top-left of the header. Hosted URL or data: URL. */
  headerLogoUrl: string;
  /** Icon shown to the left of each assistant message. Hosted URL or data: URL. */
  messageIconUrl: string;
  /** Home-screen / favicon icon (used when a resident saves the page). */
  homeIconUrl: string;
}

/**
 * Default = the Camden "Concierge" showcase look, so the live service surface
 * matches the showcase out of the box. Change any field in Settings → Appearance.
 */
export const CAMDEN_PRESET: AppearanceConfig = {
  organisationName: 'Camden',
  verifiedLabel: 'Verified Camden Council service',
  headerLogoUrl: '/brands/camden-mark.svg',
  messageIconUrl: '/brands/camden-mark.svg',
  homeIconUrl: '/brands/camden-mark.svg',
  css: `/* Camden resident experience — matches the Concierge showcase.
   Override a variable or target a .resident-* class to rebrand. */
.resident-root {
  --r-accent: #0F7B3E;      /* send button / primary actions */
  --r-link: #0F7B3E;        /* links & accent icons */
  --r-success: #0F7B3E;     /* verified badge, ticks */
  --r-user: #0F7B3E;        /* resident (sent) bubble */
  --r-bubble-radius: 20px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}`,
};

export const DEFAULT_APPEARANCE: AppearanceConfig = CAMDEN_PRESET;

/** Map a theme to the `--r-*` custom properties consumed by the surface. */
export function themeToCssVars(t: ResidentTheme): Record<string, string> {
  return {
    '--r-surface': t.surface,
    '--r-on': t.onSurface,
    '--r-on-muted': t.onSurfaceMuted,
    '--r-hairline': t.hairline,
    '--r-faint': t.faint,
    '--r-card': t.card,
    '--r-agent': t.agentBubble,
    '--r-card-sunken': t.cardSunken,
    '--r-ink': t.ink,
    '--r-ink-muted': t.inkMuted,
    '--r-ink-subtle': t.inkSubtle,
    '--r-line': t.line,
    '--r-user': t.user,
    '--r-user-ink': t.userInk,
    '--r-accent': t.accent,
    '--r-link': t.link,
    '--r-success': t.success,
    '--r-bubble-radius': `${t.radiusBubble}px`,
    '--r-card-radius': `${t.radiusCard}px`,
  };
}

/** The documented surface hooks an author can target from custom CSS. */
export const RESIDENT_CSS_REFERENCE = {
  variables: [
    ['--r-surface', 'Page background (colour or gradient)'],
    ['--r-user', 'Resident (sent) bubble colour'],
    ['--r-user-ink', 'Resident bubble text colour'],
    ['--r-agent', 'Assistant bubble background'],
    ['--r-ink', 'Text colour on cards / assistant bubbles'],
    ['--r-card', 'Card & chip background'],
    ['--r-line', 'Card & chip border colour'],
    ['--r-accent', 'Primary buttons / send button'],
    ['--r-link', 'Links & accent icons'],
    ['--r-success', 'Verified badge / success / ticks'],
    ['--r-bubble-radius', 'Message bubble corner radius'],
    ['--r-card-radius', 'Card corner radius'],
  ] as const,
  classes: [
    ['.resident-root', 'The whole surface (set font-family here)'],
    ['.resident-header', 'Secure header bar'],
    ['.resident-bubble', 'Any message bubble'],
    ['.resident-bubble--user', 'Resident (sent) bubbles'],
    ['.resident-bubble--agent', 'Assistant bubbles'],
    ['.resident-card', 'Rich cards (status, officer, timeline…)'],
    ['.resident-chip', 'Quick-reply chips'],
    ['.resident-composer', 'Composer input row'],
    ['.resident-send', 'Send button'],
  ] as const,
};

function coerce(partial: Partial<AppearanceConfig> | null | undefined): AppearanceConfig {
  return { ...DEFAULT_APPEARANCE, ...(partial ?? {}) };
}

export function loadAppearance(): AppearanceConfig {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return coerce(JSON.parse(raw) as Partial<AppearanceConfig>);
    // Back-compat: promote an older CSS-only value into the new config shape.
    const legacyCss = localStorage.getItem(LEGACY_CSS_KEY);
    if (legacyCss != null) return coerce({ css: legacyCss });
  } catch { /* ignore */ }
  return DEFAULT_APPEARANCE;
}

function persist(cfg: AppearanceConfig) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(cfg));
  } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent('resident-appearance-changed'));
}

/** React hook for the Settings → Appearance editor. */
export function useResidentAppearance() {
  const [config, setConfig] = useState<AppearanceConfig>(loadAppearance);

  const save = useCallback((next: AppearanceConfig) => {
    setConfig(next);
    persist(next);
  }, []);

  const update = useCallback((patch: Partial<AppearanceConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      persist(next);
      return next;
    });
  }, []);

  const reset = useCallback(() => save(DEFAULT_APPEARANCE), [save]);

  return { config, save, update, reset };
}

/** Live appearance for the resident surface — updates when the editor saves. */
export function useResidentAppearanceValue(): AppearanceConfig {
  const [config, setConfig] = useState<AppearanceConfig>(loadAppearance);
  useEffect(() => {
    const sync = () => setConfig(loadAppearance());
    window.addEventListener('resident-appearance-changed', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('resident-appearance-changed', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  return config;
}

/** Back-compat: some callers still want just the CSS string. */
export function useResidentCssValue(): string {
  return useResidentAppearanceValue().css;
}

/**
 * Context carrying the default assistant-message avatar so every surface shows
 * the message icon without each call site passing it. ResidentSurface provides
 * it from the live appearance; ThreadRow falls back to it for agent rows.
 */
export const ResidentAvatarContext = createContext<string | undefined>(undefined);
