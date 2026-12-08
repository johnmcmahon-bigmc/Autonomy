/**
 * Analytics registry — PRD 14 (Understand).
 *
 * Public-service outcomes and assurance, not just automation counts. Mock,
 * illustrative data for the Understand dashboards, monitors and scorecards.
 */

import type { OntologyDomain } from './ontologyRegistry';
import { MT } from '@/lib/mtColors';

export type Trend = 'good' | 'bad' | 'flat';

export interface Kpi {
  label: string;
  value: string;
  delta: string;
  trend: Trend;
}

export interface ResolutionBar {
  name: string;
  pct: number;
}

export type MonitorSeverity = 'good' | 'warning' | 'critical';

export interface Monitor {
  name: string;
  count: number;
  severity: MonitorSeverity;
}

export interface Scorecard {
  procedure: string;
  checks: { label: string; pass: boolean }[];
}

export interface AreaAnalytics {
  kpis: Kpi[];
  resolutionByProcedure: ResolutionBar[];
  monitors: Monitor[];
  scorecards: Scorecard[];
}

export const SEVERITY_META: Record<MonitorSeverity, { label: string; color: string }> = {
  good: { label: 'Healthy', color: MT.accent },
  warning: { label: 'Watch', color: MT.warn },
  critical: { label: 'Action', color: MT.critical },
};

const HOUSING: AreaAnalytics = {
  kpis: [
    { label: 'Resolved cases (30d)', value: '312', delta: '+8%', trend: 'good' },
    { label: 'Avoidable contact', value: '−23%', delta: '+5pt', trend: 'good' },
    { label: 'Human escalation rate', value: '11%', delta: '−2pt', trend: 'good' },
    { label: 'Low-confidence rate', value: '7%', delta: '+1pt', trend: 'bad' },
    { label: 'Statutory clock met', value: '94%', delta: '+3pt', trend: 'good' },
    { label: 'Evidence completeness', value: '81%', delta: '−4pt', trend: 'bad' },
    { label: 'Cost per resolved case', value: '£3.10', delta: '−£0.40', trend: 'good' },
    { label: 'Case reopen rate', value: '6%', delta: '+1pt', trend: 'bad' },
  ],
  resolutionByProcedure: [
    { name: 'Emergency Repair', pct: 97 },
    { name: 'Repair Status Chase', pct: 92 },
    { name: 'Damp & Mould Report', pct: 84 },
  ],
  monitors: [
    { name: 'Damp & mould cases with a vulnerability flag', count: 18, severity: 'warning' },
    { name: 'Cases where a policy gate failed', count: 3, severity: 'critical' },
    { name: 'Escalations after low confidence', count: 7, severity: 'warning' },
    { name: 'No-access loops over two attempts', count: 5, severity: 'warning' },
    { name: 'Cases closed without evidence', count: 2, severity: 'critical' },
    { name: 'Emergency repairs resolved in SLA', count: 129, severity: 'good' },
  ],
  scorecards: [
    {
      procedure: 'Damp & Mould Report v1.4',
      checks: [
        { label: 'Correct intent selected', pass: true },
        { label: 'Required fields captured', pass: true },
        { label: 'Vulnerability handled correctly', pass: true },
        { label: 'Awaab threshold applied', pass: true },
        { label: 'Evidence requested', pass: true },
        { label: 'No prohibited promise made', pass: false },
        { label: 'Escalation correct', pass: true },
        { label: 'Resident message plain English', pass: true },
        { label: 'Audit complete', pass: true },
      ],
    },
  ],
};

const EMPTY: AreaAnalytics = { kpis: [], resolutionByProcedure: [], monitors: [], scorecards: [] };

export function analyticsForDomain(domain: OntologyDomain): AreaAnalytics {
  return domain === 'housing' ? HOUSING : EMPTY;
}
