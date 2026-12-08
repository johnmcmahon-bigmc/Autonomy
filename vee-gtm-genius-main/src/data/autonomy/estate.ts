/**
 * Autonomy estate — deterministic mock topology of the tenant.
 *
 * Powers the Command Centre (PRD-01) and the Service Control Room header
 * (PRD-02). One organisation (Camden Council), five service areas, one live
 * primary procedure per area (damp & mould is the golden slice).
 */

export type ServiceStatus = 'live' | 'pilot' | 'configuring' | 'paused';

export interface EstateService {
  id: string;
  name: string;
  status: ServiceStatus;
  domainPack: string;
  overlay: string;
  liveProcedures: number;
  openExecutions: number;
  autonomousResolutionPct: number;   // 0-100
  humanExceptionRatePct: number;     // 0-100
  slaPerformancePct: number;         // 0-100
  costPerResolvedGbp: number;
  attentionCount: number;
  primaryProcedureId: string | null;
}

export interface EstateOrg {
  id: string;
  name: string;
  services: EstateService[];
}

export const ESTATE: EstateOrg = {
  id: 'camden',
  name: 'Camden Council',
  services: [
    {
      id: 'victim-support',
      name: 'Victims of Crime Support',
      status: 'live',
      domainPack: 'Justice v1.0',
      overlay: 'MoJ v0.3',
      liveProcedures: 4,
      openExecutions: 38,
      autonomousResolutionPct: 64,
      humanExceptionRatePct: 18,
      slaPerformancePct: 92,
      costPerResolvedGbp: 3.80,
      attentionCount: 3,
      primaryProcedureId: 'proc-victim-case-update',
    },
    {
      id: 'housing',
      name: 'Housing',
      status: 'live',
      domainPack: 'Housing v1.4',
      overlay: 'Camden v0.6',
      liveProcedures: 3,
      openExecutions: 47,
      autonomousResolutionPct: 71,
      humanExceptionRatePct: 12,
      slaPerformancePct: 88,
      costPerResolvedGbp: 4.20,
      attentionCount: 5,
      primaryProcedureId: 'proc-damp-mould',
    },
    {
      id: 'benefits',
      name: 'Revenues & Benefits',
      status: 'pilot',
      domainPack: 'Benefits v0.9',
      overlay: 'Camden v0.2',
      liveProcedures: 1,
      openExecutions: 14,
      autonomousResolutionPct: 54,
      humanExceptionRatePct: 19,
      slaPerformancePct: 82,
      costPerResolvedGbp: 6.10,
      attentionCount: 2,
      primaryProcedureId: null,
    },
    {
      id: 'planning',
      name: 'Planning',
      status: 'configuring',
      domainPack: 'Planning v0.4',
      overlay: '—',
      liveProcedures: 0,
      openExecutions: 0,
      autonomousResolutionPct: 0,
      humanExceptionRatePct: 0,
      slaPerformancePct: 0,
      costPerResolvedGbp: 0,
      attentionCount: 0,
      primaryProcedureId: null,
    },
    {
      id: 'waste',
      name: 'Waste',
      status: 'live',
      domainPack: 'Waste v1.1',
      overlay: 'Camden v0.3',
      liveProcedures: 2,
      openExecutions: 22,
      autonomousResolutionPct: 78,
      humanExceptionRatePct: 8,
      slaPerformancePct: 94,
      costPerResolvedGbp: 2.80,
      attentionCount: 1,
      primaryProcedureId: null,
    },
    {
      id: 'adult-social-care',
      name: 'Adult Social Care',
      status: 'paused',
      domainPack: 'ASC v0.6',
      overlay: '—',
      liveProcedures: 0,
      openExecutions: 0,
      autonomousResolutionPct: 0,
      humanExceptionRatePct: 0,
      slaPerformancePct: 0,
      costPerResolvedGbp: 0,
      attentionCount: 1,
      primaryProcedureId: null,
    },
  ],
};

export function estateService(id: string): EstateService | undefined {
  return ESTATE.services.find((s) => s.id === id);
}

export function estateTotals() {
  const s = ESTATE.services;
  const live = s.filter((x) => x.status === 'live' || x.status === 'pilot');
  const openExecutions = s.reduce((a, x) => a + x.openExecutions, 0);
  const attention = s.reduce((a, x) => a + x.attentionCount, 0);
  const autonomousResolutionPct = Math.round(
    live.reduce((a, x) => a + x.autonomousResolutionPct, 0) / Math.max(live.length, 1),
  );
  const slaPerformancePct = Math.round(
    live.reduce((a, x) => a + x.slaPerformancePct, 0) / Math.max(live.length, 1),
  );
  const humanExceptionRatePct = Math.round(
    live.reduce((a, x) => a + x.humanExceptionRatePct, 0) / Math.max(live.length, 1),
  );
  const liveProcedures = s.reduce((a, x) => a + x.liveProcedures, 0);
  return {
    openExecutions,
    attention,
    autonomousResolutionPct,
    slaPerformancePct,
    humanExceptionRatePct,
    liveProcedures,
    liveServices: live.length,
  };
}
