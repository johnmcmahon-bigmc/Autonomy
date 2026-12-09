import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { User, Wand2, MessageSquare } from '@/components/icons/ds';
import { Loader2 } from 'lucide-react';
import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import { useStrategicChanges, type StrategicChange } from '@/hooks/useStrategicChanges';
import { SectionHeading } from '@/components/gtm-hq/SectionHeading';
import { RecentChangesEmptyVisual } from '@/components/gtm-hq/RecentChangesEmptyVisual';
import { cn } from '@/lib/utils';

const ARTEFACT_ICON: Record<StrategicChange['artefact'], React.ComponentType<{ className?: string }>> = {
  positioning: Wand2,
  messaging: MessageSquare,
};

const ACTOR_TINT: Record<StrategicChange['actorType'], string> = {
  agent: 'bg-corp-violet-light text-corp-accent',
  user: 'bg-[#0D4BA8]/10 text-[#0D4BA8]',
  system: 'bg-muted text-muted-foreground',
};

function formatRelative(iso: string): string {
  const ageMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(ageMs / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

export function RecentChanges() {
  const { productId } = useCurrentProduct();
  const { changes, loading } = useStrategicChanges(productId ?? null);

  return (
    <Card className="bg-card/60 backdrop-blur-sm border-border/50">
      <CardContent className="p-4 sm:p-5">
        <SectionHeading index={6} title="Recent Strategic Changes" />
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground p-4">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading…
          </div>
        ) : changes.length === 0 ? (
          <div className="flex flex-col items-center text-center gap-3 py-4">
            <RecentChangesEmptyVisual />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-corp-violet-black">No changes yet</p>
              <p className="text-[11px] text-muted-foreground max-w-[24ch] mx-auto">
                Unified history of all strategy updates will appear here.
              </p>
            </div>
            <p className="text-[10px] text-muted-foreground/70 italic flex items-center gap-1">
              <span aria-hidden="true">ⓘ</span>
              Unified history is queued for a future rollout.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {changes.map((c) => {
              const Icon = ARTEFACT_ICON[c.artefact];
              const ActorIcon = c.actorType === 'agent' ? Wand2 : User;
              return (
                <div
                  key={c.id}
                  className="flex items-center gap-3 rounded-ds-12 border border-border/40 bg-background/40 p-3"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-ds-8 bg-corp-violet-light text-corp-accent">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{c.summary}</p>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <Badge variant="outline" className="text-[10px] border font-normal capitalize">
                        {c.artefact}
                      </Badge>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider',
                          ACTOR_TINT[c.actorType],
                        )}
                      >
                        <ActorIcon className="h-2.5 w-2.5" />
                        {c.actorLabel}
                      </span>
                      <span className="text-[10px] text-muted-foreground">{formatRelative(c.timestamp)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
