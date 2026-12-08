import { Link } from 'react-router-dom';
import { Rocket } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  ArrowRight,
  Target,
  Users,
  Wand2,
  MessageSquare,
  Award,
  Lightbulb,
} from '@/components/icons/ds';
import { cn } from '@/lib/utils';
import type { ArtefactHealth, ArtefactKey, ArtefactStatus } from '@/hooks/useGTMStrategyHealth';
import { STATUS_LABEL, STATUS_COLOR } from '@/hooks/useGTMStrategyHealth';
import { AgentCountChip } from './AgentCountChip';
import type { VeeObjectKey } from '@/lib/veeObjects';

// ArtefactKey is a subset of VeeObjectKey — same string values, so the cast is safe.
const ARTEFACT_TO_VEE_KEY: Record<ArtefactKey, VeeObjectKey> = {
  icp: 'icp',
  personas: 'personas',
  positioning: 'positioning',
  value_proposition: 'value_proposition',
  messaging: 'messaging',
  battlecards: 'battlecards',
  launch_plans: 'launch_plans',
};

interface ArtefactHealthRowProps {
  artefact: ArtefactHealth;
  description?: string;
  connectedSources?: string[];
  owner?: string | null;
}

type IconComponent = React.ComponentType<{ className?: string }>;

const ARTEFACT_ICON: Record<ArtefactKey, IconComponent> = {
  icp: Target,
  personas: Users,
  positioning: Wand2,
  value_proposition: Lightbulb,
  messaging: MessageSquare,
  battlecards: Award,
  launch_plans: Rocket,
};

const ARTEFACT_DESCRIPTION: Record<ArtefactKey, string> = {
  icp: 'Firmographics, tech stack and buying signals for the right buyer.',
  personas: 'Buyer profiles your agents target, enrich and activate.',
  positioning: 'Category, differentiation and the story you take to market.',
  value_proposition: 'Customer pains, gains and how the product relieves them.',
  messaging: 'Propositions, value pillars and channel-ready copy.',
  battlecards: 'Threat scores, strengths, weaknesses and counter-objections.',
  launch_plans: 'Sequenced launches from first signal to GTM-wide roll-out.',
};

function actionLabel(status: ArtefactStatus): string {
  switch (status) {
    case 'missing':
      return 'Generate';
    case 'stale':
      return 'Refresh';
    case 'needs_review':
      return 'Review';
    default:
      return 'Open';
  }
}

function formatRelative(iso: string | null): string {
  if (!iso) return '—';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60 * 24));
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

export function ArtefactHealthRow({
  artefact,
  description,
  connectedSources,
  owner,
}: ArtefactHealthRowProps) {
  const Icon = ARTEFACT_ICON[artefact.key];
  const desc = description ?? ARTEFACT_DESCRIPTION[artefact.key];
  const isMissing = artefact.status === 'missing';

  return (
    <div className="flex items-start gap-3 rounded-ds-12 border border-border/40 bg-background/40 p-3">
      {/* Icon tile */}
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-ds-8 bg-corp-violet-light text-corp-accent">
        <Icon className="h-4 w-4" />
      </div>

      {/* Body */}
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-sm font-semibold text-foreground">{artefact.label}</p>
          <Badge variant="outline" className={cn('text-[10px] border', STATUS_COLOR[artefact.status])}>
            {STATUS_LABEL[artefact.status]}
          </Badge>
          <AgentCountChip objectKey={ARTEFACT_TO_VEE_KEY[artefact.key]} />
        </div>
        <p className="text-xs text-muted-foreground line-clamp-2">{desc}</p>
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground/80 flex-wrap pt-0.5">
          <span className="font-semibold text-foreground/70">
            {artefact.completeness}%
          </span>
          <span aria-hidden="true">·</span>
          <span>{isMissing ? 'Not started.' : artefact.summary}</span>
          <span aria-hidden="true">·</span>
          <span>Updated {formatRelative(artefact.lastUpdated)}</span>
          {owner && (
            <>
              <span aria-hidden="true">·</span>
              <span>Owner {owner}</span>
            </>
          )}
        </div>
        {connectedSources && connectedSources.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap pt-1">
            <span className="text-[9px] uppercase tracking-wider text-muted-foreground/60 font-semibold">
              Powered by
            </span>
            {connectedSources.map((src) => (
              <Badge
                key={src}
                variant="outline"
                className="text-[10px] font-normal border-border/60 bg-background/60"
              >
                {src}
              </Badge>
            ))}
          </div>
        )}
      </div>

      {/* Action */}
      <Button asChild variant="outline" size="sm" className="shrink-0 self-start">
        <Link to={artefact.href}>
          {actionLabel(artefact.status)}
          <ArrowRight className="w-4 h-4 ml-1" />
        </Link>
      </Button>
    </div>
  );
}
