import type { ExperienceGap } from '@/lib/residentExperienceCompiler';

/**
 * The readiness_report stored on a Resident Experience draft is a cached
 * generation artefact. Its blocking entries describe the draft at the moment
 * the service builder generated it, so they can be stale the moment an author
 * edits a question, and several of them (Service Design projection findings,
 * journey-model heuristics) have no authoring control that could ever clear
 * them. Publication must therefore be gated only on deterministic checks that
 * are recomputed from the current draft — everything else is advisory.
 *
 * This module mirrors public._resident_experience_current_readiness in the
 * database (supabase/migrations/20260810000000_preview_current_state_blockers.sql):
 * fact-local generation errors are dropped because the Preview boundary
 * revalidates the current contract structurally, and every other cached error
 * is demoted to a warning so it stays visible without blocking. The two
 * deterministic publication invariants the publisher enforces with exceptions
 * (a resident-facing label, and an identity for every resident-askable fact)
 * are re-derived here from current state so they self-clear when fixed.
 */

const FACT_LOCAL_ERROR_KEYS = new Set([
  'facts',
  'blocking',
  'procedure_input_mapping',
  'procedure_input_source',
]);

const FACT_LOCAL_ERROR_PREFIXES = [
  'fact:',
  'semantic_key:',
  'duplicate:',
  'resident_can_know:',
  'wording:',
  'purpose:',
  'options:',
  'assurance_duplicate:',
];

export interface CurrentReadinessState {
  residentLabel?: string;
  facts?: Array<{ key?: string; label?: string; residentAskable?: boolean }>;
}

export function isFactLocalReadinessKey(key: string): boolean {
  return FACT_LOCAL_ERROR_KEYS.has(key) || FACT_LOCAL_ERROR_PREFIXES.some((prefix) => key.startsWith(prefix));
}

export function deterministicReadinessErrors(state: CurrentReadinessState): ExperienceGap[] {
  const errors: ExperienceGap[] = [];
  if (!String(state.residentLabel ?? '').trim()) {
    errors.push({
      key: 'resident_label',
      severity: 'blocking',
      label: 'Add a resident-facing service label.',
      action: 'Name this Service for residents, then check Preview readiness again.',
    });
  }
  const incomplete = (state.facts ?? []).some((fact) =>
    !String(fact.key ?? '').trim()
    || (fact.residentAskable !== false && !String(fact.label ?? '').trim()));
  if (incomplete) {
    errors.push({
      key: 'fact_identity',
      severity: 'blocking',
      label: 'Every resident question needs a semantic key and label.',
      action: 'Complete or remove the affected journey step.',
    });
  }
  return errors;
}

/**
 * Rebuild a cached readiness report against the current draft. Fact-local
 * generation errors are removed, all other cached errors become warnings
 * tagged with demotedFrom, and the deterministic publication invariants are
 * recomputed from `state`.
 */
export function currentResidentReadiness<T extends { errors: ExperienceGap[]; warnings: ExperienceGap[] }>(
  readiness: T,
  state?: CurrentReadinessState,
): T {
  const warnings = [...readiness.warnings];
  const warningKeys = new Set(warnings.map((gap) => gap.key));
  for (const gap of readiness.errors) {
    const key = String(gap.key ?? '');
    if (isFactLocalReadinessKey(key)) continue;
    if (warningKeys.has(key)) continue;
    warningKeys.add(key);
    warnings.push({ ...gap, severity: 'warning', demotedFrom: 'blocking' });
  }
  return {
    ...readiness,
    errors: state ? deterministicReadinessErrors(state) : [],
    warnings,
  };
}

/** Demoted generation findings worth surfacing to the author as suggestions. */
export function generationAdvisories(readiness: { warnings: ExperienceGap[] }): ExperienceGap[] {
  return readiness.warnings.filter((gap) => gap.demotedFrom === 'blocking');
}
