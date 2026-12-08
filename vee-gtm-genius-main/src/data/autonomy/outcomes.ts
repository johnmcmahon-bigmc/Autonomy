/**
 * Outcome trends — 12-week rolling data per procedure (PRD-11).
 * Deterministic sparkline points for the Command Centre and Outcomes view.
 */

export interface OutcomePoint {
  weekStartIso: string;
  resolvedCount: number;
  autonomousPct: number;
  slaBreachPct: number;
  costPerResolvedGbp: number;
}

export interface OutcomeSeries {
  procedureId: string;
  procedureName: string;
  serviceId: string;
  points: OutcomePoint[];
}

const START = Date.parse('2026-04-20T00:00:00Z');
const week = (i: number) => new Date(START + i * 7 * 24 * 3600_000).toISOString();

// A gently improving series — resolutions up, breaches down, cost down.
export const OUTCOMES: OutcomeSeries[] = [
  {
    procedureId: 'proc-damp-mould',
    procedureName: 'Damp & Mould Report',
    serviceId: 'housing',
    points: Array.from({ length: 12 }, (_, i) => ({
      weekStartIso: week(i),
      resolvedCount: 42 + i * 3 + (i % 2 === 0 ? 4 : 0),
      autonomousPct: 58 + Math.round(i * 1.2),
      slaBreachPct: Math.max(2, 14 - Math.round(i * 0.9)),
      costPerResolvedGbp: +(6.4 - i * 0.18).toFixed(2),
    })),
  },
  {
    procedureId: 'proc-victim-case-update',
    procedureName: 'Victim Support and Case Update',
    serviceId: 'victim-support',
    points: Array.from({ length: 12 }, (_, i) => ({
      weekStartIso: week(i),
      resolvedCount: 28 + i * 2 + (i % 3 === 0 ? 3 : 0),
      autonomousPct: 55 + Math.round(i * 0.9),
      slaBreachPct: Math.max(3, 15 - Math.round(i * 0.8)),
      costPerResolvedGbp: +(5.2 - i * 0.12).toFixed(2),
    })),
  },
];

export function outcomeForProcedure(id: string): OutcomeSeries | undefined {
  return OUTCOMES.find((o) => o.procedureId === id);
}
