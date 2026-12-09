import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Eye, Edit, Wand2, Target, AlertTriangle, MessageSquare } from '@/components/icons/ds';
import { ConfidenceChip, FreshnessChip } from '@/components/gtm-hq/intelligence/ConfidenceChip';
import { derivePersonaIntelligence, PERSONA_DIRECTION_COLORS } from './personaIntelligence';
import { cn } from '@/lib/utils';

export interface PersonaIntelligenceCardProps {
  persona: Record<string, unknown>;
  onView?: () => void;
  onEdit?: () => void;
  onImprove?: () => void;
  className?: string;
}

export function PersonaIntelligenceCard({
  persona,
  onView,
  onEdit,
  onImprove,
  className,
}: PersonaIntelligenceCardProps) {
  const intel = derivePersonaIntelligence(persona);
  const name = (persona.name as string) ?? 'Unnamed';
  const roleTitle = (persona.role_title as string) ?? 'Role unspecified';
  const description = (persona.description as string) ?? '';
  const imageUrl = (persona.image_url as string | undefined) ?? undefined;
  const goals = (persona.goals as string[] | undefined) ?? [];
  const pains = (persona.pain_points as string[] | undefined) ?? [];
  const influenceWidth = `${Math.round((intel.influenceScore / 10) * 100)}%`;

  return (
    <Card className={cn('p-5 space-y-4 hover:shadow-card-lg transition-shadow', className)}>
      <header className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <Avatar className="h-12 w-12 ring-2 ring-corp-violet-light">
            <AvatarImage src={imageUrl} />
            <AvatarFallback className="bg-[#594CE8] text-[#F8F8FF] text-sm font-[700]">
              {name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <h3 className="text-base font-[700] tracking-tight text-foreground truncate">{name}</h3>
            <p className="text-xs text-corp-violet-dark3 truncate">{roleTitle}</p>
            <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[10px] font-[700] uppercase tracking-[0.06em]',
                  PERSONA_DIRECTION_COLORS[intel.buyingRole],
                )}
              >
                {intel.buyingRole}
              </span>
              <span className="text-[10px] uppercase tracking-[0.08em] font-[700] text-corp-violet-dark3">
                {intel.influenceLevel} influence
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          {onView && (
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={onView} title="View detail">
              <Eye className="h-4 w-4" />
            </Button>
          )}
          {onEdit && (
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={onEdit} title="Edit">
              <Edit className="h-4 w-4" />
            </Button>
          )}
        </div>
      </header>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] text-corp-violet-dark3">
          <span className="font-[600]">Influence score</span>
          <span className="font-[700] text-foreground">{intel.influenceScore.toFixed(1)}/10</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-corp-violet-light overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#594CE8] to-[#0D4BA8]"
            style={{ width: influenceWidth }}
          />
        </div>
      </div>

      {description && (
        <p className="text-xs text-corp-violet-dark3 leading-relaxed line-clamp-2">{description}</p>
      )}

      {pains.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <AlertTriangle className="h-3 w-3 text-[#C91E1C]" />
            <p className="text-[10px] uppercase tracking-[0.08em] font-[700] text-corp-violet-dark3">Top pains</p>
          </div>
          <ul className="space-y-1">
            {pains.slice(0, 2).map((pain, i) => (
              <li key={i} className="text-xs text-foreground leading-relaxed flex items-start gap-1.5">
                <span className="text-[#C91E1C] mt-1 text-[10px]">●</span>
                <span className="line-clamp-1">{pain}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {goals.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <Target className="h-3 w-3 text-[#53C59D]" />
            <p className="text-[10px] uppercase tracking-[0.08em] font-[700] text-corp-violet-dark3">Top goals</p>
          </div>
          <ul className="space-y-1">
            {goals.slice(0, 2).map((goal, i) => (
              <li key={i} className="text-xs text-foreground leading-relaxed flex items-start gap-1.5">
                <span className="text-[#53C59D] mt-1 text-[10px]">●</span>
                <span className="line-clamp-1">{goal}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-ds-8 bg-corp-violet-white2 dark:bg-corp-violet-black p-2.5 flex items-start gap-2">
        <MessageSquare className="h-3 w-3 text-[#594CE8] mt-0.5 shrink-0" />
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.08em] font-[700] text-corp-violet-dark3">Message angle</p>
          <p className="text-xs font-[600] text-foreground truncate">{intel.messagingAngle}</p>
        </div>
      </div>

      <footer className="flex items-center justify-between gap-2 pt-3 border-t border-border">
        <div className="flex items-center gap-1.5 flex-wrap">
          <ConfidenceChip score={intel.confidenceScore} />
          <FreshnessChip label={intel.freshnessLabel} />
        </div>
        {onImprove && (
          <Button variant="ghost" size="sm" className="h-7 text-[11px]" onClick={onImprove}>
            <Wand2 className="h-3 w-3 mr-1" />
            Improve
          </Button>
        )}
      </footer>

      <div className="flex items-center gap-1 flex-wrap pt-1">
        <span className="text-[10px] uppercase tracking-[0.08em] font-[700] text-corp-violet-dark3">Powers:</span>
        {intel.agentsPowered.slice(0, 4).map((agent) => (
          <span
            key={agent}
            className="rounded-full bg-corp-violet-light dark:bg-corp-violet-black px-2 py-0.5 text-[10px] font-[600] text-corp-violet-dark3"
          >
            {agent}
          </span>
        ))}
      </div>
    </Card>
  );
}
