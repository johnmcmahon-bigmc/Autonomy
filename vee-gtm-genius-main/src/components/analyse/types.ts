// ── Analyse Module Types ───────────────────────────────────────────────────────

export type RoleLens = 'ceo-coo' | 'vp-sales' | 'cs-director' | 'product-marketing';

export interface DateRange {
  from: Date;
  to: Date;
}

export interface AnalyseFilters {
  roleLens: RoleLens;
  dateRange: DateRange;
}

// ── Briefing Tab ───────────────────────────────────────────────────────────────

export interface ExecutiveSummary {
  paragraphs: string[];
}

export interface ExecutiveSummaryHighlight {
  id: string;
  title: string;
  body: string;
}

export interface PulseMetric {
  id: string;
  label: string;
  value: string;
  delta: string;
  deltaTone: 'positive' | 'negative' | 'neutral';
}

export interface MomentumSeries {
  points: number[];
  label: string;
}

export interface RoiGaugeData {
  value: string;
  trend: string;
  label: string;
  arcPct: number;
}

export interface KeyAction {
  id: string;
  agentName: string;
  description: string;
  relativeTime: string;
  status: 'success' | 'warning' | 'info';
}

export interface ObservationChart {
  kind: 'bar' | 'line';
  data: number[];
  valueLabel: string;
  valueTone: 'positive' | 'negative';
}

export interface CausalInsight {
  id: string;
  observationCategory: string;
  observationText: string;
  prescribedCategory: string;
  prescribedTitle: string;
  prescribedDescription: string;
  observationChart?: ObservationChart;
}

// ── Metrics Tab ────────────────────────────────────────────────────────────────

export interface KpiStatus {
  label: string;
  tone: 'strong' | 'excellent' | 'good' | 'warning';
}

export interface KpiCard {
  id: string;
  label: string;
  value: string;
  trend: string;
  trendDirection: 'up' | 'down' | 'flat';
  subtitle?: string;
  sparklineData: number[];
  status?: KpiStatus;
  target?: string;
}

export interface ValueCompositionSlice {
  name: string;
  value: number;
  color: string;
  percentage: string;
}

export interface StrategicPillar {
  id: string;
  iconKey: string;
  name: string;
  subtitle?: string;
  valueGenerated: string;
  tasksHandled: string;
  topAgent: string;
  /** 7–10 point series for the per-pillar mini-sparkline. */
  sparklineData?: number[];
  /** Delta vs previous timeframe (e.g. "+12%"). */
  trend?: string;
  trendDirection?: 'up' | 'down' | 'flat';
  /** Soft accent colour for the icon tile + sparkline. Mirrors donut slice colour. */
  accentColor?: string;
}

// ── Audit Sheets ───────────────────────────────────────────────────────────────

export interface ValueAuditBreakdown {
  label: string;
  value: string;
  rawValue: number;
  maxValue: number;
  color: string;
  subtitle?: string;
}

export interface ValueAuditData {
  totalAttributed: string;
  breakdowns: ValueAuditBreakdown[];
}

export interface PillarDeal {
  id: string;
  companyName: string;
  agentName: string;
  amount: string;
  status: 'SAVED' | 'REVIVED' | 'WON' | 'AT_RISK';
}

export interface PillarBreakdownData {
  pillarName: string;
  sectionTitle: string;
  deals: PillarDeal[];
}

// ── Root ───────────────────────────────────────────────────────────────────────

export interface AnalyseDemoData {
  executiveSummary: ExecutiveSummary;
  executiveSummaryHighlights: ExecutiveSummaryHighlight[];
  executivePulse: PulseMetric[];
  momentum: MomentumSeries;
  roiGauge: RoiGaugeData;
  keyActions: KeyAction[];
  causalInsights: CausalInsight[];
  kpis: KpiCard[];
  valueComposition: {
    total: string;
    delta: string;
    slices: ValueCompositionSlice[];
    topDriver: string;
  };
  strategicPillars: StrategicPillar[];
  valueAudit: ValueAuditData;
  pillarBreakdowns: Record<string, PillarBreakdownData>;
}
