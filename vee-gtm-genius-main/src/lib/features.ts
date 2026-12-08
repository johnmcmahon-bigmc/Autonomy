// Feature flag configuration
// Export a constant object with boolean flags to enable or disable parts of the UI.
// When a flag is set to false the corresponding navigation item and route should be hidden.

const readEnvFlag = (key: string, fallback: boolean): boolean => {
  const v = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.[key];
  if (v === undefined) return fallback;
  return v !== 'false' && v !== '0';
};

export const FEATURES = {
  personas: true,
  segments: false,
  valueProposition: false,
  positioningCanvas: true,
  messaging: false,
  pitchPerfect: false,
  salesEnablement: false,
  // Enablement Hub features
  enablementHub: true,
  contentLibrary: true,
  aiPacks: true,
  buyerRooms: true,
  enablementInsights: true,

  // ── Public-sector relaunch (PRD 17) ─────────────────────────────────
  /** Serve the Made Tech Autonomy marketing site at `/`. */
  PUBLIC_SECTOR_MARKETING_SITE: readEnvFlag('VITE_PUBLIC_SECTOR_MARKETING_SITE', true),
  /** After sign-in, land users on `/public-services` instead of `/workspace`. */
  PUBLIC_SECTOR_DEFAULT_AUTH_ROUTE: readEnvFlag('VITE_PUBLIC_SECTOR_DEFAULT_AUTH_ROUTE', true),
  /** Hide GTM nav sections from the sidebar (GTM URLs still resolve). */
  HIDE_GTM_NAV: readEnvFlag('VITE_HIDE_GTM_NAV', true),
  /** Hide the GTM ↔ Public Sector mode toggle. */
  HIDE_GTM_TOGGLE: readEnvFlag('VITE_HIDE_GTM_TOGGLE', true),
  /** Apply Made Tech branding across public + product surfaces. */
  MADE_TECH_BRANDING: readEnvFlag('VITE_MADE_TECH_BRANDING', true),
  /** Show the staging/demo banner in the Public Services shell. Off by default. */
  PUBLIC_SERVICES_DEMO_BANNER: readEnvFlag('VITE_PUBLIC_SERVICES_DEMO_BANNER', false),
} as const;

export type FeatureKey = keyof typeof FEATURES;
