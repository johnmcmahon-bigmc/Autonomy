// Reporter node — types + audience/format taxonomy.
// The Reporter node synthesises upstream payloads into an audience-aware,
// destination-aware report (Slack Block Kit, HTML, Markdown, Mermaid).
import type { Segment } from '@/types/thinkNode';

export type ReporterAudience =
  | 'executive'
  | 'gtm'
  | 'technical'
  | 'customer_facing';

export type ReporterFormat =
  | 'auto'
  | 'slack_blocks'
  | 'teams_cards'
  | 'html'
  | 'markdown'
  | 'mermaid';

export type ReporterDataDensity = 'essential' | 'comprehensive';

export interface ReporterNodeData {
  label: string;
  objective: string;
  /** Pill-aware objective segments, mirroring DeliveryNodeData.messageSegments. */
  objectiveSegments: Segment[];
  audience: ReporterAudience;
  formatOverride: ReporterFormat;
  visualsEnabled: boolean;
  dataDensity: ReporterDataDensity;
  /** Optional: explicit upstream payload variable to feed in. */
  payloadToken?: string;
}

export const AUDIENCE_LABEL: Record<ReporterAudience, string> = {
  executive: 'Executive Leadership',
  gtm: 'Go-To-Market Team',
  technical: 'Technical / Engineering',
  customer_facing: 'Customer-Facing',
};

export const FORMAT_LABEL: Record<ReporterFormat, string> = {
  auto: 'Auto (sniff from destination)',
  slack_blocks: 'Slack Block Kit',
  teams_cards: 'Teams Adaptive Card',
  html: 'Responsive HTML',
  markdown: 'Markdown',
  mermaid: 'Markdown + Mermaid',
};

export const DENSITY_LABEL: Record<ReporterDataDensity, string> = {
  essential: 'Essential Visuals Only',
  comprehensive: 'Comprehensive Data',
};

export const DEFAULT_REPORTER_DATA: ReporterNodeData = {
  label: 'Reporter',
  objective: '',
  objectiveSegments: [],
  audience: 'gtm',
  formatOverride: 'auto',
  visualsEnabled: true,
  dataDensity: 'essential',
};

export function migrateReporterData(raw: Record<string, unknown>): ReporterNodeData {
  const audience = (raw.audience as ReporterAudience) ?? 'gtm';
  const format = (raw.formatOverride as ReporterFormat) ?? 'auto';
  const density = (raw.dataDensity as ReporterDataDensity) ?? 'essential';
  const segs = Array.isArray(raw.objectiveSegments) ? (raw.objectiveSegments as Segment[]) : [];
  return {
    label: (raw.label as string) ?? 'Reporter',
    objective: (raw.objective as string) ?? '',
    objectiveSegments: segs,
    audience: (['executive', 'gtm', 'technical', 'customer_facing'] as const).includes(audience) ? audience : 'gtm',
    formatOverride: (['auto', 'slack_blocks', 'teams_cards', 'html', 'markdown', 'mermaid'] as const).includes(format) ? format : 'auto',
    visualsEnabled: raw.visualsEnabled !== false,
    dataDensity: (['essential', 'comprehensive'] as const).includes(density) ? density : 'essential',
    payloadToken: (raw.payloadToken as string) ?? undefined,
  };
}
