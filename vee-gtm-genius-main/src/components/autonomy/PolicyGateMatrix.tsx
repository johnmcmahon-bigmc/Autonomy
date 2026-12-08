import { cn } from '@/lib/utils';
import { ASSURANCE_GATES, type AssuranceScenario } from '@/data/autonomy';

/**
 * PolicyGateMatrix — canonical assurance scenario × policy-gate matrix
 * (PRD-08). Deterministic, one row per scenario, one column per gate.
 */
const CELL = {
  pass: 'bg-mt-accent/15 text-mt-accent-strong',
  warn: 'bg-mt-warn/15 text-mt-warn',
  fail: 'bg-mt-critical/15 text-mt-critical',
  skip: 'bg-mt-surface-sunken text-mt-ink-subtle',
} as const;

const SYMBOL = { pass: '✓', warn: '!', fail: '✗', skip: '·' } as const;

export function PolicyGateMatrix({ scenarios }: { scenarios: AssuranceScenario[] }) {
  return (
    <div className="rounded-ds-12 border border-mt-border bg-mt-surface overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-mt-surface-sunken border-b border-mt-border">
          <tr>
            <th className="text-left px-4 py-2.5 font-medium text-mt-ink">Scenario</th>
            {ASSURANCE_GATES.map((g) => (
              <th key={g} className="text-center px-2 py-2.5 font-medium text-mt-ink-muted text-xs">{g}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-mt-border">
          {scenarios.map((s) => (
            <tr key={s.id} className="hover:bg-mt-surface-sunken/50">
              <td className="px-4 py-2.5">
                <p className="text-sm font-medium text-mt-ink">{s.name}</p>
                <p className="text-xs text-mt-ink-muted mt-0.5">{s.description}</p>
              </td>
              {ASSURANCE_GATES.map((g) => {
                const v = s.gates[g] ?? 'skip';
                return (
                  <td key={g} className="text-center px-2 py-2.5">
                    <span
                      className={cn('inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold', CELL[v])}
                      aria-label={`${g}: ${v}`}
                    >
                      {SYMBOL[v]}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
