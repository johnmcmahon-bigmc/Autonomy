import type { ArtefactKey } from '@/hooks/useGTMStrategyHealth';

// Static mapping from each strategic artefact to the integrations that are
// expected to power it. This stays static until per-artefact source mapping
// schema lands (see PRD §6.2). Used by GTM HQ to show "Powered by" pills and
// to map the Data Sources panel back to artefacts.

export const ARTEFACT_SOURCE_MAP: Record<ArtefactKey, string[]> = {
  icp: ['hubspot', 'salesforce', 'clay', 'apollo', 'zoominfo'],
  personas: ['hubspot', 'linkedin', 'apollo'],
  positioning: ['notion', 'productboard', 'perplexity'],
  value_proposition: ['hubspot', 'productboard', 'notion'],
  messaging: ['notion', 'hubspot', 'productboard'],
  battlecards: ['hubspot', 'notion', 'perplexity'],
  launch_plans: ['productboard', 'linear', 'jira', 'notion'],
};

// Inverse mapping — for a given integration_type, which artefacts does it
// power? Computed from ARTEFACT_SOURCE_MAP so there's a single source of truth.
export const SOURCE_ARTEFACTS_MAP: Record<string, ArtefactKey[]> = (() => {
  const map: Record<string, ArtefactKey[]> = {};
  for (const [artefactKey, sources] of Object.entries(ARTEFACT_SOURCE_MAP) as [
    ArtefactKey,
    string[],
  ][]) {
    for (const src of sources) {
      if (!map[src]) map[src] = [];
      map[src].push(artefactKey);
    }
  }
  return map;
})();

// Stable artefact display labels for "Powers:" copy on connected source cards.
export const ARTEFACT_DISPLAY: Record<ArtefactKey, string> = {
  icp: 'ICP',
  personas: 'Personas',
  positioning: 'Positioning',
  value_proposition: 'Value Prop',
  messaging: 'Messaging',
  battlecards: 'Battlecards',
  launch_plans: 'Launch Plans',
};
