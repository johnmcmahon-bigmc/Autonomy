import { describe, expect, it } from 'vitest';
import {
  businessTerm, guidedReadiness, guidedReadinessText, MOBILE_SHEET_CLASSES,
  normaliseServiceSetupStage, SERVICE_DESIGN_SECTIONS, SERVICE_DESIGNER_SECTIONS, SERVICE_SETUP_STAGES,
} from './serviceSetupLanguage';

const complete = {
  hasOutcome: true,
  sourceCount: 2,
  systemCount: 1,
  hasPlan: true,
  procedureCount: 1,
  hasCanvas: true,
  unresolvedDecisionCount: 0,
  unconfirmedAccessCount: 0,
  unresolvedVerificationCount: 0,
  unconfirmedExperienceCount: 0,
  isLive: true,
};

describe('Service Authoring v2 business language', () => {
  it('uses the canonical seven stages in order', () => {
    expect(SERVICE_SETUP_STAGES.map((stage) => stage.label)).toEqual([
      'Outcome',
      'Training & Guidance',
      'Connectors',
      'Procedure',
      'Service Designer',
      'Resident Experience',
      'Publish to Preview',
    ]);
  });

  it('uses the canonical six Service Designer sections', () => {
    expect(SERVICE_DESIGNER_SECTIONS.map((section) => section.label)).toEqual([
      'Service stages',
      'Information required',
      'Decisions and rules',
      'Timers and deadlines',
      'Access & permissions',
      'Communications, exceptions and hand-offs',
    ]);
  });

  it('keeps the legacy access editor section contract stable during migration', () => {
    expect(SERVICE_DESIGN_SECTIONS.map((section) => section.id)).toEqual([
      'audience', 'dataAndActions', 'verification', 'information', 'controls',
    ]);
  });

  it('maps old deep-link stages to the canonical lifecycle', () => {
    expect(normaliseServiceSetupStage('rules')).toBe('training');
    expect(normaliseServiceSetupStage('systems')).toBe('connectors');
    expect(normaliseServiceSetupStage('build')).toBe('procedure');
    expect(normaliseServiceSetupStage('decisions')).toBe('designer');
    expect(normaliseServiceSetupStage('resident')).toBe('resident');
  });

  it('replaces technical primary-surface terminology', () => {
    expect(businessTerm('Access')).toBe('Access & permissions');
    expect(businessTerm('Rules and guidance')).toBe('Training & Guidance');
    expect(businessTerm('Resident components')).toBe('Resident Experience');
    expect(businessTerm('Test and publish')).toBe('Publish to Preview');
  });

  it('leaves unmapped terms untouched', () => {
    expect(businessTerm('Canvas')).toBe('Canvas');
  });
});

describe('Service Authoring readiness', () => {
  it('reports ready only when nothing is outstanding', () => {
    const readiness = guidedReadiness(complete);
    expect(readiness.ready).toBe(true);
    expect(readiness.complete).toBe(readiness.total);
    expect(readiness.total).toBe(7);
    expect(guidedReadinessText(readiness)).toBe('Everything required for this Service has been reviewed.');
  });

  it('keeps Service Designer incomplete while access decisions are unresolved', () => {
    const readiness = guidedReadiness({ ...complete, unconfirmedAccessCount: 2 });
    const design = readiness.stages.find((stage) => stage.id === 'designer')!;
    expect(design.complete).toBe(false);
    expect(design.outstanding).toContain('2 suggestions about access or permissions');
  });

  it('keeps Service Designer incomplete when verification cannot be satisfied', () => {
    const design = guidedReadiness({ ...complete, unresolvedVerificationCount: 1 })
      .stages.find((stage) => stage.id === 'designer')!;
    expect(design.complete).toBe(false);
    expect(design.outstanding).toContain('1 action requiring verification with no verification method');
  });

  it('keeps Resident Experience incomplete while experience controls are unconfirmed', () => {
    const resident = guidedReadiness({ ...complete, unconfirmedExperienceCount: 3 })
      .stages.find((stage) => stage.id === 'resident')!;
    expect(resident.complete).toBe(false);
    expect(resident.outstanding).toContain('3 Resident Experience controls to confirm');
  });

  it('requires a linked Procedure and authoritative Canvas before design', () => {
    const procedure = guidedReadiness({ ...complete, procedureCount: 0, hasCanvas: false })
      .stages.find((stage) => stage.id === 'procedure')!;
    expect(procedure.complete).toBe(false);
    expect(procedure.outstanding).toContain('a linked Procedure');
  });

  it('summarises everything still needed', () => {
    const readiness = guidedReadiness({
      ...complete,
      sourceCount: 0,
      unresolvedDecisionCount: 1,
      isLive: false,
    });
    expect(guidedReadinessText(readiness)).toBe(
      'Still needed: linked Training & Guidance, 1 decision to confirm, a preview release.',
    );
  });
});

describe('Mobile sheet scroll containers', () => {
  it('uses a flex column shell that cannot overflow the viewport', () => {
    expect(MOBILE_SHEET_CLASSES.shell).toContain('flex');
    expect(MOBILE_SHEET_CLASSES.shell).toContain('h-full');
    expect(MOBILE_SHEET_CLASSES.shell).toContain('flex-col');
    expect(MOBILE_SHEET_CLASSES.shell).toContain('overflow-hidden');
  });

  it('keeps the header and nav fixed', () => {
    expect(MOBILE_SHEET_CLASSES.header).toContain('shrink-0');
    expect(MOBILE_SHEET_CLASSES.nav).toContain('shrink-0');
  });

  it('scrolls only the content region', () => {
    expect(MOBILE_SHEET_CLASSES.content).toContain('min-h-0');
    expect(MOBILE_SHEET_CLASSES.content).toContain('flex-1');
    expect(MOBILE_SHEET_CLASSES.content).toContain('overflow-y-auto');
  });

  it('uses a safe-area-aware sticky footer', () => {
    expect(MOBILE_SHEET_CLASSES.footer).toContain('sticky bottom-0');
    expect(MOBILE_SHEET_CLASSES.footer).toContain('env(safe-area-inset-bottom)');
  });
});
