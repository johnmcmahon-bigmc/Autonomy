import type { StarDefinition } from '@/types/stars';
import { directionShortLabels, getStarIntegrationIcons } from '@/components/stars/starUtils';
import { IntegrationConstellation } from '@/components/discover/IntegrationConstellation';
import { GradientHero, HeroBadge, type HeroBadgeTone } from '@/components/ui/gradient-hero';

const AUTONOMY_LABEL: Record<string, string> = {
  auto: 'Automated',
  notify: 'Notify me',
  approve: 'Needs approval',
};

const AUTONOMY_TONE: Record<string, HeroBadgeTone> = {
  auto: 'auto',
  notify: 'notify',
  approve: 'approve',
};

export interface FeaturedAgentHeroWeekStats {
  /** Successful runs in the last 7 days. */
  runs: number;
  /** Estimated hours saved. Null when no runs yet. */
  timeSavedHours: number | null;
  /** Success / total runs (both completed and failed). Null if zero runs. */
  accuracyPct: number | null;
}

interface FeaturedAgentHeroProps {
  agent: StarDefinition;
  weekStats: FeaturedAgentHeroWeekStats;
  onOpen: (id: string) => void;
  /** Optional slot — e.g. a "Change agent" picker. Rendered top-right. */
  trailing?: React.ReactNode;
}

function formatTimeSaved(hours: number | null): string {
  if (hours === null) return 'Get started';
  if (hours < 1) return `${Math.round(hours * 60)}m`;
  return `${hours.toFixed(1)}h`;
}

function formatAccuracy(pct: number | null): string {
  if (pct === null) return '—';
  return `${pct}%`;
}

export function FeaturedAgentHero({ agent, weekStats, onOpen, trailing }: FeaturedAgentHeroProps) {
  const directionLabel = directionShortLabels[agent.direction] ?? agent.direction;
  const autonomyLabel = AUTONOMY_LABEL[agent.autonomy_level] ?? agent.autonomy_level;
  const autonomyTone = AUTONOMY_TONE[agent.autonomy_level] ?? 'notify';
  const iconNames = getStarIntegrationIcons(agent).map((i) => i.name);
  const hasCoverImage = !!agent.cover_image_url;

  return (
    <GradientHero
      eyebrow="Featured agent"
      title={agent.name}
      description={agent.description}
      descriptionClampLines={2}
      ariaLabel={`Open featured agent: ${agent.name}`}
      onClick={() => onOpen(agent.id)}
      minHeight="min-h-[240px]"
      imageUrl={agent.cover_image_url}
      badges={
        <>
          <HeroBadge tone={autonomyTone}>{autonomyLabel}</HeroBadge>
          <HeroBadge>{directionLabel}</HeroBadge>
        </>
      }
      metrics={[
        { label: 'Runs this week', value: weekStats.runs.toString() },
        { label: 'Time saved', value: formatTimeSaved(weekStats.timeSavedHours) },
        { label: 'Accuracy', value: formatAccuracy(weekStats.accuracyPct) },
      ]}
      rightSlot={
        iconNames.length > 0 && !hasCoverImage ? (
          <div className="relative z-10 opacity-95 [&>div>div]:!w-12 [&>div>div]:!h-12 [&>div>div]:!bg-white/10 [&>div>div]:!border-white/20 [&>div>div_img]:!w-6 [&>div>div_img]:!h-6">
            <IntegrationConstellation integrations={iconNames.slice(0, 3)} />
          </div>
        ) : null
      }
      trailing={trailing}
    />
  );
}
