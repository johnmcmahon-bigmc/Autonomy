import { describe, expect, it } from 'vitest';

import type { ExperienceGap } from '@/lib/residentExperienceCompiler';
import {
  currentResidentReadiness,
  deterministicReadinessErrors,
  generationAdvisories,
  isFactLocalReadinessKey,
} from '@/lib/residentExperienceReadiness';

function gap(key: string, overrides: Partial<ExperienceGap> = {}): ExperienceGap {
  return { key, severity: 'blocking', label: `Issue ${key}`, ...overrides };
}

describe('isFactLocalReadinessKey', () => {
  it('recognises fact-local generation error keys', () => {
    for (const key of [
      'facts',
      'blocking',
      'procedure_input_mapping',
      'procedure_input_source',
      'fact:resident.surname',
      'semantic_key:x',
      'duplicate:x',
      'resident_can_know:x',
      'wording:x',
      'purpose:x',
      'options:x',
      'assurance_duplicate:x',
    ]) {
      expect(isFactLocalReadinessKey(key)).toBe(true);
    }
  });

  it('treats generation-global keys as not fact-local', () => {
    for (const key of ['journey_designer', 'safety_coverage', 'target_decisions', 'case_type', 'service_design:blocking:0']) {
      expect(isFactLocalReadinessKey(key)).toBe(false);
    }
  });
});

describe('currentResidentReadiness', () => {
  it('drops fact-local errors and demotes everything else to advisory warnings', () => {
    const readiness = {
      errors: [
        gap('wording:complaint.summary'),
        gap('journey_designer', { action: 'Retry generation.' }),
        gap('service_design:blocking:0', { label: 'Capture the complaint.' }),
      ],
      warnings: [gap('question_burden', { severity: 'warning' })],
    };
    const result = currentResidentReadiness(readiness);
    expect(result.errors).toEqual([]);
    expect(result.warnings.map((item) => item.key)).toEqual([
      'question_burden',
      'journey_designer',
      'service_design:blocking:0',
    ]);
    const demoted = result.warnings.find((item) => item.key === 'journey_designer');
    expect(demoted?.severity).toBe('warning');
    expect(demoted?.demotedFrom).toBe('blocking');
    expect(demoted?.action).toBe('Retry generation.');
  });

  it('does not duplicate a warning that already exists for the same key', () => {
    const readiness = {
      errors: [gap('safety_coverage')],
      warnings: [gap('safety_coverage', { severity: 'warning' })],
    };
    const result = currentResidentReadiness(readiness);
    expect(result.warnings.filter((item) => item.key === 'safety_coverage')).toHaveLength(1);
  });

  it('recomputes deterministic errors from current state', () => {
    const readiness = { errors: [gap('resident_label')], warnings: [] as ExperienceGap[] };
    const healthy = currentResidentReadiness(readiness, {
      residentLabel: 'Report a repair',
      facts: [{ key: 'complaint.summary', label: 'What happened?', residentAskable: true }],
    });
    expect(healthy.errors).toEqual([]);

    const broken = currentResidentReadiness(readiness, {
      residentLabel: '   ',
      facts: [{ key: '', label: 'What happened?' }],
    });
    expect(broken.errors.map((item) => item.key)).toEqual(['resident_label', 'fact_identity']);
  });

  it('preserves unrelated report fields', () => {
    const readiness = { score: 90, errors: [], warnings: [], tests: [{ key: 'standard' }] };
    const result = currentResidentReadiness(readiness as never) as typeof readiness;
    expect(result.score).toBe(90);
    expect(result.tests).toEqual([{ key: 'standard' }]);
  });
});

describe('deterministicReadinessErrors', () => {
  it('accepts staff-only facts without labels', () => {
    expect(deterministicReadinessErrors({
      residentLabel: 'Report damp and mould',
      facts: [{ key: 'case.owner', label: '', residentAskable: false }],
    })).toEqual([]);
  });

  it('requires a label for resident-askable facts', () => {
    const errors = deterministicReadinessErrors({
      residentLabel: 'Report damp and mould',
      facts: [{ key: 'complaint.summary', label: ' ', residentAskable: true }],
    });
    expect(errors.map((item) => item.key)).toEqual(['fact_identity']);
  });
});

describe('generationAdvisories', () => {
  it('returns only demoted findings', () => {
    const readiness = currentResidentReadiness({
      errors: [gap('safety_coverage', { action: 'Add a safety fact.' })],
      warnings: [gap('question_burden', { severity: 'warning' })],
    });
    expect(generationAdvisories(readiness).map((item) => item.key)).toEqual(['safety_coverage']);
  });
});
