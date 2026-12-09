// Objective interpolation for the Outcome Agent runtime.
//
// The modal's @-mention picker inserts {{nodeId.field}} tokens into the
// objective. Nothing used to resolve them, so the planner was handed literal
// braces and told to investigate `{{node-3.tenancy_ref}}`.

import { isObject, type Json } from './agentObservation.ts';

function traversePath(context: unknown, path: string): unknown {
  let current = context;
  for (const key of path.split('.')) {
    if (!isObject(current) && !Array.isArray(current)) return undefined;
    current = (current as Json)[key];
  }
  return current;
}

export interface ResolvedObjective {
  text: string;
  /** Tokens left literal because nothing upstream supplied them. */
  unresolved: string[];
}

/**
 * Resolve upstream references in the objective against the live run context.
 * Namespaced forms are tried as well as the bare path, because the executor
 * forwards node outputs under `upstream` and procedure inputs under
 * `procedure_input`, while designers write the bare node id.
 */
export function resolveObjective(template: string, context: Json): ResolvedObjective {
  const unresolved: string[] = [];
  const text = template.replace(/\{\{([^}]+)\}\}/g, (match, rawPath: string) => {
    const path = rawPath.trim();
    const candidates = [path, `upstream.${path}`, `procedure_input.${path}`];
    for (const candidate of candidates) {
      const value = traversePath(context, candidate);
      if (value === undefined || value === null) continue;
      return typeof value === 'object' ? JSON.stringify(value) : String(value);
    }
    unresolved.push(match);
    return match;
  });
  return { text, unresolved };
}
