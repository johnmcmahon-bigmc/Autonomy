import { GradientHero, HeroBadge } from '@/components/ui/gradient-hero';
import { StrategyCommandCentre } from '@/components/gtm-hq/StrategyCommandCentre';
import type { ArtefactHealth, ArtefactStatus } from '@/hooks/useGTMStrategyHealth';

const STATUS_LABEL: Record<ArtefactStatus, string> = {
  healthy: 'Healthy',
  needs_review: 'Needs review',
  stale: 'Stale data',
  missing: 'Needs setup',
};

interface StrategyHealthHeroProps {
  completeness: number;
  status: ArtefactStatus;
  lastUpdated: string | null;
  agentCount: number;
  recommendationCount: number;
  artefacts: ArtefactHealth[];
}

function formatRelative(iso: string | null): string {
  if (!iso) return 'Never';
  const ageMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(ageMs / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

function buildTitle(status: ArtefactStatus): { line1: string; line2: string } {
  if (status === 'missing') {
    return {
      line1: 'Set up your GTM strategy to',
      line2: 'unlock clarity, alignment and execution.',
    };
  }
  if (status === 'healthy') {
    return {
      line1: 'Your GTM strategy is healthy.',
      line2: 'Keep agents aligned and pipeline predictable.',
    };
  }
  return {
    line1: 'Sharpen your GTM strategy to',
    line2: 'lift alignment and pipeline performance.',
  };
}

export function StrategyHealthHero({
  completeness,
  status,
  lastUpdated,
  agentCount,
  recommendationCount,
  artefacts,
}: StrategyHealthHeroProps) {
  const { line1, line2 } = buildTitle(status);

  return (
    <GradientHero
      eyebrow="GTM Strategy Health"
      title={
        <>
          <span className="block">{line1}</span>
          <span className="block">{line2}</span>
        </>
      }
      ariaLabel="GTM Strategy Health"
      badges={<HeroBadge tone={status}>{STATUS_LABEL[status]}</HeroBadge>}
      metricsVariant="cards"
      metrics={[
        { label: 'Completeness', value: `${completeness}%` },
        { label: 'Last update', value: formatRelative(lastUpdated) },
        { label: 'Active agents', value: agentCount.toString() },
        { label: 'Recommendations', value: recommendationCount.toString() },
      ]}
      rightSlot={<StrategyCommandCentre artefacts={artefacts} score={completeness} />}
      minHeight="min-h-[320px]"
    />
  );
}
