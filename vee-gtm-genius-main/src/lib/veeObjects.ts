// ─────────────────────────────────────────────────────────────────────────────
// Client-side re-export of the canonical Vee object registry.
//
// The actual data lives in supabase/functions/_shared/veeObjects.ts so that
// both Deno edge functions and the React app reference one source of truth.
// We re-export verbatim — do NOT add additional registries here.
// ─────────────────────────────────────────────────────────────────────────────

export type {
  VeeObjectKey,
  WriteMode,
  SelectorSpec,
  TokenSpec,
  FilterableField,
  ReadSpec,
  WriteSpec,
  VeeObjectSpec,
} from '../../supabase/functions/_shared/veeObjects';

export {
  VEE_OBJECTS,
  VEE_OBJECT_KEYS,
  VEE_OBJECT_ALIASES,
  COMPLETENESS_SCORERS,
  getVeeObjectSpec,
  isVeeObjectKey,
  canonicalObjectKey,
  buildTokensForNode,
  lookbackToCutoffMs,
  lookbackToCutoffIso,
} from '../../supabase/functions/_shared/veeObjects';
