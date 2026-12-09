import { describe, expect, it } from 'vitest';
import {
  PUBLICATION_SUCCESS_ACTIONS,
  automaticallyResolvedBlockers,
  blockersRequiringPeople,
  hasUnpublishedChanges,
  latestPublishedRelease,
  presentBlockers,
  presentWarnings,
  previewExperiencePath,
  publicationSuccessHeading,
  publishActionLabel,
  publishableRelease,
  releaseIsPublishable,
  residentExperiencePath,
  residentExperienceUrl,
  serviceCardActions,
  serviceLifecycle,
} from '@/lib/servicePublication';
import { MOBILE_SHEET_CLASSES } from '@/lib/serviceSetupLanguage';
import type { AutonomyServiceRelease } from '@/hooks/useAutonomyServiceReleases';

function release(overrides: Partial<AutonomyServiceRelease>): AutonomyServiceRelease {
  return {
    id: overrides.id ?? 'release-1',
    organization_id: 'org',
    service_area_id: 'area',
    service_id: 'service',
    version: 1,
    status: 'ready',
    release_name: 'Damp and mould v1',
    manifest: {},
    manifest_hash: 'abcdef0123456789',
    validation_report: {},
    scenario_summary: {},
    created_by: null,
    approved_by: null,
    approved_at: null,
    published_by: null,
    published_at: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('service card lifecycle actions', () => {
  it('orders draft actions with Publish Service last', () => {
    expect(serviceCardActions('draft').map((action) => action.label)).toEqual([
      'Guided setup',
      'Canvas',
      'Preview experience',
      'Simulations',
      'Publish Service',
    ]);
  });

  it('orders published actions with Launch experience below Publish changes', () => {
    const labels = serviceCardActions('published').map((action) => action.label);
    expect(labels).toEqual([
      'Guided setup',
      'Canvas',
      'Simulations',
      'Publish changes',
      'Launch experience',
    ]);
    expect(labels.indexOf('Launch experience')).toBeGreaterThan(labels.indexOf('Publish changes'));
  });

  it('never offers Launch experience while the service is a draft', () => {
    expect(serviceCardActions('draft').some((action) => action.id === 'launch-experience')).toBe(false);
  });

  it('never offers component-level access publication as a card action', () => {
    const labels = [...serviceCardActions('draft'), ...serviceCardActions('published')].map((a) => a.label);
    expect(labels).not.toContain('Publish runtime access rules');
  });

  it('uses whole-Service publication terminology', () => {
    expect(publishActionLabel('draft')).toBe('Publish Service');
    expect(publishActionLabel('published')).toBe('Publish changes');
  });
});

describe('release lifecycle derivation', () => {
  it('treats a service without a published release as a draft', () => {
    expect(serviceLifecycle([release({ status: 'ready' })])).toBe('draft');
    expect(serviceLifecycle([])).toBe('draft');
    expect(serviceLifecycle(undefined)).toBe('draft');
  });

  it('treats a service with a published release as published', () => {
    expect(serviceLifecycle([release({ status: 'published', published_at: 'x' })])).toBe('published');
  });

  it('picks the highest published version as the live release', () => {
    const live = latestPublishedRelease([
      release({ id: 'a', version: 1, status: 'published' }),
      release({ id: 'b', version: 3, status: 'published' }),
      release({ id: 'c', version: 4, status: 'ready' }),
    ]);
    expect(live?.id).toBe('b');
  });

  it('distinguishes live from newer draft work', () => {
    expect(hasUnpublishedChanges([
      release({ id: 'a', version: 1, status: 'published' }),
      release({ id: 'b', version: 2, status: 'ready' }),
    ])).toBe(true);
    expect(hasUnpublishedChanges([release({ id: 'a', version: 1, status: 'published' })])).toBe(false);
  });

  it('only treats a verified release with no blockers as publishable', () => {
    expect(releaseIsPublishable(release({ status: 'ready', validation_report: { blockers: [] } }))).toBe(true);
    expect(releaseIsPublishable(release({ status: 'review' }))).toBe(false);
    expect(releaseIsPublishable(release({ status: 'ready', validation_report: { blockers: [{ key: 'sources' }] } }))).toBe(false);
    expect(releaseIsPublishable(null)).toBe(false);
  });

  it('publishes the newest prepared release', () => {
    expect(publishableRelease([
      release({ id: 'a', version: 1, status: 'ready' }),
      release({ id: 'b', version: 2, status: 'review' }),
    ])?.id).toBe('b');
    expect(publishableRelease([release({ status: 'published' })])).toBeNull();
  });
});

describe('experience URL derivation', () => {
  const target = { areaId: 'housing', serviceId: 'svc-1', procedureId: 'proc-1' };

  it('uses the real resident route with service and procedure context', () => {
    expect(residentExperiencePath(target)).toBe(
      '/public-services/housing/resident?service=svc-1&procedure=proc-1',
    );
  });

  it('still resolves without a procedure', () => {
    expect(residentExperiencePath({ areaId: 'housing', serviceId: 'svc-1' })).toBe(
      '/public-services/housing/resident?service=svc-1',
    );
  });

  it('returns nothing when there is no service area to route to', () => {
    expect(residentExperiencePath({ areaId: null })).toBeNull();
    expect(residentExperienceUrl({ areaId: null }, 'https://example.org')).toBeNull();
  });

  it('builds an absolute copyable link', () => {
    expect(residentExperienceUrl(target, 'https://autonomy.example.org/')).toBe(
      'https://autonomy.example.org/public-services/housing/resident?service=svc-1&procedure=proc-1',
    );
  });

  it('marks the pre-publication preview distinctly from the live link', () => {
    expect(previewExperiencePath(target)).toBe(
      '/public-services/housing/resident?service=svc-1&procedure=proc-1&preview=1',
    );
    expect(previewExperiencePath(target)).not.toBe(residentExperiencePath(target));
  });
});

describe('publication success', () => {
  it('announces the live service by name', () => {
    expect(publicationSuccessHeading('Report damp and mould')).toBe('Report damp and mould is live');
  });

  it('offers launch, copy, release details and return', () => {
    expect(PUBLICATION_SUCCESS_ACTIONS.map((action) => action.label)).toEqual([
      'Launch experience',
      'Copy service link',
      'View published version',
      'Return to the service',
    ]);
    expect(PUBLICATION_SUCCESS_ACTIONS[0].primary).toBe(true);
  });
});

describe('business-facing blockers', () => {
  it('translates validator keys into business language with a way to resolve them', () => {
    const [blocker] = presentBlockers([{ key: 'sources', label: 'Link governing material to the Service' }]);
    expect(blocker.label).toBe('Add the rules and guidance for this service');
    expect(blocker.resolution).toEqual({ kind: 'guided-setup', stage: 'rules', cta: 'Open rules and guidance' });
  });

  it('routes procedure and assurance work to the right page', () => {
    expect(presentBlockers([{ key: 'procedure_status' }])[0].resolution).toEqual({
      kind: 'route', to: 'procedures', cta: 'Open procedures',
    });
    expect(presentBlockers([{ key: 'scenario_status' }])[0].resolution).toEqual({
      kind: 'route', to: 'assurance', cta: 'Open simulations',
    });
  });

  it('includes progress without exposing technical identifiers', () => {
    const [blocker] = presentBlockers([{ key: 'canvas', ready: 1, total: 3 }]);
    expect(blocker.detail).toContain('1 of 3 are ready.');
    expect(blocker.label).not.toMatch(/canvas_ready|manifest|hash/i);
  });

  it('handles unknown blocker keys without losing the message', () => {
    const [blocker] = presentBlockers([{ key: 'brand_new', label: 'Something new', action: 'Do the thing' }]);
    expect(blocker.label).toBe('Something new');
    expect(blocker.resolution.kind).toBe('manual');
  });

  it('handles access settings internally rather than asking for a separate publication', () => {
    const blockers = presentBlockers([{ key: 'access_policies', ready: 0, total: 2 }, { key: 'decisions', count: 1 }]);
    expect(automaticallyResolvedBlockers(blockers).map((b) => b.key)).toEqual(['access_policies']);
    expect(blockersRequiringPeople(blockers).map((b) => b.key)).toEqual(['decisions']);
  });

  it('keeps officer confirmations as genuine blockers', () => {
    const blockers = presentBlockers([{ key: 'decisions' }, { key: 'resident_readiness' }]);
    expect(automaticallyResolvedBlockers(blockers)).toHaveLength(0);
  });

  it('presents warnings in business language too', () => {
    expect(presentWarnings([{ key: 'interactions' }])[0].label).toBe('No experience controls are confirmed');
  });
});

describe('mobile scroll containers', () => {
  it('gives the publication dialog a flex shell, scrolling body and safe-area footer', () => {
    expect(MOBILE_SHEET_CLASSES.shell).toContain('flex');
    expect(MOBILE_SHEET_CLASSES.shell).toContain('flex-col');
    expect(MOBILE_SHEET_CLASSES.header).toContain('shrink-0');
    expect(MOBILE_SHEET_CLASSES.content).toContain('min-h-0');
    expect(MOBILE_SHEET_CLASSES.content).toContain('overflow-y-auto');
    expect(MOBILE_SHEET_CLASSES.footer).toContain('sticky');
    expect(MOBILE_SHEET_CLASSES.footer).toContain('env(safe-area-inset-bottom)');
  });
});
