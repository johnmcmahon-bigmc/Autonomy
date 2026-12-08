/**
 * Whole-Service publication model.
 *
 * The Service card publishes a complete governed Service, not a component
 * artefact. This module owns the lifecycle-driven action order, the business
 * language used for release blockers, and the derivation of the live resident
 * experience URL, so the dialog, the card and the tests cannot drift.
 */

import type { AutonomyServiceRelease } from '@/hooks/useAutonomyServiceReleases';

export type ServiceLifecycle = 'draft' | 'published';

export type ServiceCardActionId =
  | 'guided-setup'
  | 'canvas'
  | 'preview-experience'
  | 'simulations'
  | 'publish'
  | 'launch-experience';

export interface ServiceCardAction {
  id: ServiceCardActionId;
  label: string;
}

const DRAFT_ACTIONS: readonly ServiceCardAction[] = [
  { id: 'guided-setup', label: 'Guided setup' },
  { id: 'canvas', label: 'Canvas' },
  { id: 'preview-experience', label: 'Preview experience' },
  { id: 'simulations', label: 'Simulations' },
  { id: 'publish', label: 'Publish Service' },
] as const;

const PUBLISHED_ACTIONS: readonly ServiceCardAction[] = [
  { id: 'guided-setup', label: 'Guided setup' },
  { id: 'canvas', label: 'Canvas' },
  { id: 'simulations', label: 'Simulations' },
  { id: 'publish', label: 'Publish changes' },
  { id: 'launch-experience', label: 'Launch experience' },
] as const;

/**
 * Ordered Service card actions. `Launch experience` sits below Publish and only
 * exists once a governed Service release has actually been published.
 */
export function serviceCardActions(lifecycle: ServiceLifecycle): ServiceCardAction[] {
  return [...(lifecycle === 'published' ? PUBLISHED_ACTIONS : DRAFT_ACTIONS)];
}

export function publishActionLabel(lifecycle: ServiceLifecycle): string {
  return lifecycle === 'published' ? 'Publish changes' : 'Publish Service';
}

/** The most recent published release, or null when the Service is not live. */
export function latestPublishedRelease(
  releases: AutonomyServiceRelease[] | undefined,
): AutonomyServiceRelease | null {
  const published = (releases ?? []).filter((release) => release.status === 'published');
  if (published.length === 0) return null;
  return published.reduce((best, release) => (release.version > best.version ? release : best));
}

export function serviceLifecycle(releases: AutonomyServiceRelease[] | undefined): ServiceLifecycle {
  return latestPublishedRelease(releases) ? 'published' : 'draft';
}

/**
 * True when a newer prepared release exists above the live one, so the officer
 * surface can distinguish the live Service from the current draft.
 */
export function hasUnpublishedChanges(releases: AutonomyServiceRelease[] | undefined): boolean {
  const live = latestPublishedRelease(releases);
  if (!live) return false;
  return (releases ?? []).some(
    (release) => release.status !== 'published' && release.status !== 'superseded'
      && release.status !== 'withdrawn' && release.version > live.version,
  );
}

/** The release the publication journey should prepare or publish next. */
export function publishableRelease(
  releases: AutonomyServiceRelease[] | undefined,
): AutonomyServiceRelease | null {
  const candidates = (releases ?? []).filter(
    (release) => release.status === 'ready' || release.status === 'review',
  );
  if (candidates.length === 0) return null;
  return candidates.reduce((best, release) => (release.version > best.version ? release : best));
}

export function releaseIsPublishable(release: AutonomyServiceRelease | null): boolean {
  if (!release) return false;
  return release.status === 'ready' && (release.validation_report?.blockers?.length ?? 0) === 0;
}

// ---------------------------------------------------------------------------
// Live experience URL
// ---------------------------------------------------------------------------

export interface ResidentExperienceTarget {
  areaId?: string | null;
  serviceId?: string | null;
  procedureId?: string | null;
}

/**
 * The real resident route registered in the app:
 * `/public-services/:areaId/resident`. Service and procedure context travel as
 * query parameters so the link always resolves.
 */
export function residentExperiencePath(target: ResidentExperienceTarget): string | null {
  if (!target.areaId) return null;
  const params = new URLSearchParams();
  if (target.serviceId) params.set('service', target.serviceId);
  if (target.procedureId) params.set('procedure', target.procedureId);
  const query = params.toString();
  return `/public-services/${target.areaId}/resident${query ? `?${query}` : ''}`;
}

export function residentExperienceUrl(target: ResidentExperienceTarget, origin: string): string | null {
  const path = residentExperiencePath(target);
  if (!path) return null;
  return `${origin.replace(/\/$/, '')}${path}`;
}

/**
 * The draft preview, used before publication. It is explicitly marked so the
 * live pinned experience and the current draft are never confused.
 */
export function previewExperiencePath(target: ResidentExperienceTarget): string | null {
  const path = residentExperiencePath(target);
  if (!path) return null;
  return `${path}${path.includes('?') ? '&' : '?'}preview=1`;
}


// ---------------------------------------------------------------------------
// Publication success
// ---------------------------------------------------------------------------

export type PublicationSuccessActionId =
  | 'launch-experience'
  | 'copy-link'
  | 'view-release'
  | 'close';

export interface PublicationSuccessAction {
  id: PublicationSuccessActionId;
  label: string;
  primary?: boolean;
}

export const PUBLICATION_SUCCESS_ACTIONS: readonly PublicationSuccessAction[] = [
  { id: 'launch-experience', label: 'Launch experience', primary: true },
  { id: 'copy-link', label: 'Copy service link' },
  { id: 'view-release', label: 'View published version' },
  { id: 'close', label: 'Return to the service' },
] as const;

export function publicationSuccessHeading(serviceName: string): string {
  return `${serviceName} is live`;
}

// ---------------------------------------------------------------------------
// Business-facing blockers
// ---------------------------------------------------------------------------

export type BlockerResolution =
  /** Resolved inside Guided setup, at the named stage. */
  | { kind: 'guided-setup'; stage: string; cta: string }
  /** Resolved on another page of the Service Area. */
  | { kind: 'route'; to: string; cta: string }
  /** Handled by the publication journey itself, with no separate user step. */
  | { kind: 'automatic'; cta: string }
  /** Needs an officer decision that publication must not bypass. */
  | { kind: 'manual'; cta: string };

export interface PresentedBlocker {
  key: string;
  label: string;
  detail: string;
  resolution: BlockerResolution;
}

interface BlockerDefinition {
  label: string;
  detail: string;
  resolution: BlockerResolution;
}

/**
 * Business language for every blocker the governed release validator emits.
 * Technical keys, counts and hashes stay behind progressive disclosure.
 */
const BLOCKERS: Record<string, BlockerDefinition> = {
  sources: {
    label: 'Add the rules and guidance for this service',
    detail: 'Autonomy needs the legislation, policy or guidance that governs the service.',
    resolution: { kind: 'guided-setup', stage: 'rules', cta: 'Open rules and guidance' },
  },
  policy_model: {
    label: 'Approve the governing policy model',
    detail: 'The controls taken from your rules and guidance have not been approved yet.',
    resolution: { kind: 'guided-setup', stage: 'rules', cta: 'Review the controls' },
  },
  systems: {
    label: 'Choose the systems this service uses',
    detail: 'Add every system that provides information or receives an update.',
    resolution: { kind: 'guided-setup', stage: 'systems', cta: 'Open systems' },
  },
  blocked_systems: {
    label: 'Some system connections cannot be used yet',
    detail: 'Each blocked system needs a supported connection or an agreed manual fallback.',
    resolution: { kind: 'guided-setup', stage: 'systems', cta: 'Open systems' },
  },
  decisions: {
    label: 'Confirm the decisions only your organisation can make',
    detail: 'Publication cannot assume an answer on your behalf.',
    resolution: { kind: 'guided-setup', stage: 'decisions', cta: 'Open decisions to confirm' },
  },
  procedures: {
    label: 'Create at least one procedure',
    detail: 'A service needs a procedure describing how the outcome is delivered.',
    resolution: { kind: 'guided-setup', stage: 'build', cta: 'Open build' },
  },
  procedure_status: {
    label: 'Finish every procedure',
    detail: 'One or more procedures are still in draft.',
    resolution: { kind: 'route', to: 'procedures', cta: 'Open procedures' },
  },
  canvas: {
    label: 'Complete the design of every procedure',
    detail: 'Each procedure needs a finished Canvas before it can go live.',
    resolution: { kind: 'guided-setup', stage: 'build', cta: 'Open build' },
  },
  resident_contract: {
    label: 'Publish the experience for every procedure',
    detail: 'Review the generated conversation and publish it so people can use it.',
    resolution: { kind: 'manual', cta: 'Review experience' },
  },
  resident_readiness: {
    label: 'Resolve the outstanding issues in the experience',
    detail: 'The generated conversation still has issues an officer must resolve.',
    resolution: { kind: 'manual', cta: 'Review experience' },
  },
  access_policies: {
    label: 'Apply the access settings for this service',
    detail: 'Autonomy applies your confirmed access settings as part of publishing this service.',
    resolution: { kind: 'automatic', cta: 'Handled during publication' },
  },
  tests: {
    label: 'Publish the assurance scenarios',
    detail: 'The service needs assurance scenarios before it can be released.',
    resolution: { kind: 'route', to: 'assurance', cta: 'Open simulations' },
  },
  scenario_status: {
    label: 'Review the assurance scenarios that still need attention',
    detail: 'Every scenario must pass or be marked ready before publication.',
    resolution: { kind: 'route', to: 'assurance', cta: 'Open simulations' },
  },
};

const WARNINGS: Record<string, BlockerDefinition> = {
  system_mappings: {
    label: 'Some system mappings have not been reviewed',
    detail: 'The service can go live, but reviewing them improves accuracy.',
    resolution: { kind: 'guided-setup', stage: 'systems', cta: 'Open systems' },
  },
  interactions: {
    label: 'No experience controls are confirmed',
    detail: 'Evidence uploads, appointments and other controls have not been confirmed.',
    resolution: { kind: 'guided-setup', stage: 'design', cta: 'Open service design' },
  },
  case_types: {
    label: 'No published case type is available in this service area',
    detail: 'Cases raised by this service will use the default handling.',
    resolution: { kind: 'route', to: 'cases', cta: 'Open cases' },
  },
};

function present(
  item: Record<string, unknown>,
  index: number,
  definitions: Record<string, BlockerDefinition>,
): PresentedBlocker {
  const key = String(item.key ?? `issue-${index}`);
  const definition = definitions[key];
  if (definition) {
    const ready = typeof item.ready === 'number' ? item.ready : null;
    const total = typeof item.total === 'number' ? item.total : null;
    const count = typeof item.count === 'number' ? item.count : null;
    const progress = ready !== null && total !== null
      ? ` ${ready} of ${total} are ready.`
      : count !== null
        ? ` ${count} need attention.`
        : '';
    return { key, ...definition, detail: `${definition.detail}${progress}` };
  }
  return {
    key,
    label: String(item.label ?? 'Something still needs attention'),
    detail: String(item.action ?? 'Open guided setup to review this service.'),
    resolution: { kind: 'manual', cta: 'Open guided setup' },
  };
}

export function presentBlockers(items: Array<Record<string, unknown>> | undefined): PresentedBlocker[] {
  return (items ?? []).map((item, index) => present(item, index, BLOCKERS));
}

export function presentWarnings(items: Array<Record<string, unknown>> | undefined): PresentedBlocker[] {
  return (items ?? []).map((item, index) => present(item, index, WARNINGS));
}

/**
 * Blockers the publication journey resolves itself. Everything else remains a
 * genuine blocker — publication never silently accepts unresolved governance.
 */
export function automaticallyResolvedBlockers(blockers: PresentedBlocker[]): PresentedBlocker[] {
  return blockers.filter((blocker) => blocker.resolution.kind === 'automatic');
}

export function blockersRequiringPeople(blockers: PresentedBlocker[]): PresentedBlocker[] {
  return blockers.filter((blocker) => blocker.resolution.kind !== 'automatic');
}
