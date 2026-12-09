import { Link } from 'react-router-dom';
import {
  GradientHero,
  HeroBadge,
  HERO_LIGHT_PRIMARY,
  HERO_LIGHT_SECONDARY,
} from '@/components/ui/gradient-hero';
import { Wand2, ArrowRight } from '@/components/icons/ds';
import type { ArtefactHealth, ArtefactStatus } from '@/hooks/useGTMStrategyHealth';

// Hero for the GTM Readiness Command Centre. Light AgentStore-styled banner
// with the strategic diagnosis ("Your GTM system is N% ready" + status +
// CTAs) on the left and the metric card row at the foot. Execution signal:
// artefacts complete, agents unlocked, critical gaps, data freshness.

const STATUS_LABEL: Record<ArtefactStatus, string> = {
  healthy: 'Healthy',
  needs_review: 'Needs review',
  stale: 'Stale data',
  missing: 'Needs setup',
};

interface GTMReadinessHeroProps {
  completeness: number;
  status: ArtefactStatus;
  artefacts: ArtefactHealth[];
  agentsUnlocked: number;
  agentsBlocked: number;
  criticalGaps: number;
  recommendedActions: number;
  dataFreshness: number;
  topActionHref: string | null;
  topActionLabel: string;
}

function buildHeadline(completeness: number, status: ArtefactStatus): {
  line1: React.ReactNode;
  description: string;
} {
  const number = (
    <span className="bg-gradient-to-r from-[#7B6CFF] to-[#594CE8] bg-clip-text text-transparent">
      {completeness}%
    </span>
  );
  if (status === 'missing' || completeness < 25) {
    return {
      line1: <>Your GTM system is {number} ready</>,
      description:
        'Vee has analysed your strategy, data and agent dependencies to highlight what’s blocking execution and what to fix first.',
    };
  }
  if (status === 'healthy' && completeness >= 80) {
    return {
      line1: <>Your GTM system is {number} ready</>,
      description:
        'Your strategy artefacts are aligned and your agents have the context they need. Keep refreshing data to stay sharp.',
    };
  }
  return {
    line1: <>Your GTM system is {number} ready</>,
    description:
      'Vee has analysed your strategy artefacts, data freshness and agent dependencies to identify the highest-impact next move.',
  };
}

export function GTMReadinessHero({
  completeness,
  status,
  artefacts,
  agentsUnlocked,
  agentsBlocked,
  criticalGaps,
  recommendedActions,
  dataFreshness,
  topActionHref,
  topActionLabel,
}: GTMReadinessHeroProps) {
  const { line1, description } = buildHeadline(completeness, status);
  const artefactsComplete = artefacts.filter(
    (a) => a.status === 'healthy' || a.status === 'needs_review',
  ).length;

  return (
    <GradientHero
      variant="light"
      eyebrow="GTM HQ · Readiness Command Centre"
      title={line1}
      description={description}
      ariaLabel="GTM Readiness Command Centre"
      badges={
        <>
          <HeroBadge tone={status}>{STATUS_LABEL[status]}</HeroBadge>
          <HeroBadge tone="neutral">
            {agentsBlocked} agents blocked · {agentsUnlocked} active
          </HeroBadge>
        </>
      }
      actions={
        <>
          <Link
            to={topActionHref ?? '#'}
            aria-disabled={!topActionHref}
            className={topActionHref ? HERO_LIGHT_PRIMARY : `${HERO_LIGHT_PRIMARY} pointer-events-none opacity-60`}
          >
            {topActionLabel}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            className={HERO_LIGHT_SECONDARY}
            onClick={() => {
              document.getElementById('strategy-pack-section')?.scrollIntoView({
                behavior: 'smooth',
                block: 'start',
              });
            }}
          >
            <Wand2 className="h-3.5 w-3.5" />
            Generate strategy pack
          </button>
        </>
      }
      metricsVariant="cards"
      metrics={[
        {
          label: 'Artefacts complete',
          value: `${artefactsComplete}/${artefacts.length || 7}`,
        },
        { label: 'Agents unlocked', value: agentsUnlocked.toString() },
        {
          label: 'Critical gaps',
          value: criticalGaps.toString(),
        },
        {
          label: 'Next actions',
          value: recommendedActions.toString(),
        },
        {
          label: 'Data freshness',
          value: `${dataFreshness}%`,
        },
      ]}
      minHeight="min-h-[340px]"
    />
  );
}
