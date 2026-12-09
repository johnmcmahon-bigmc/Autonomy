import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Wand2, ArrowRight } from '@/components/icons/ds';
import { Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLibraryAgent } from '@/hooks/useLibraryAgent';
import { toast } from 'sonner';

interface InlineAgentActionProps {
  /** Stable text id from `star_library.agent_id`, e.g. "mkt_005". */
  libraryAgentId: string;
  /** Override the catalog name with a label that matches the page context. */
  label?: string;
  /** Override the catalog description with page-specific copy. */
  description?: string;
  /** Called when the agent finishes successfully — parent can refetch its data. */
  onComplete?: () => void;
}

export function InlineAgentAction({
  libraryAgentId,
  label,
  description,
  onComplete,
}: InlineAgentActionProps) {
  const { loading, libraryAgent, isImported, status, errorMessage, run } = useLibraryAgent(libraryAgentId);

  useEffect(() => {
    if (status === 'succeeded') {
      toast.success(`${libraryAgent?.name ?? 'Agent'} finished`);
      onComplete?.();
    } else if (status === 'awaiting_review') {
      toast.info(`${libraryAgent?.name ?? 'Agent'} is awaiting review in Gatekeeper`);
    } else if (status === 'failed' && errorMessage) {
      toast.error(errorMessage);
    }
  }, [status, errorMessage, libraryAgent, onComplete]);

  if (loading) {
    return (
      <Card className="bg-card/50 border-border/50">
        <CardContent className="p-4 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading agent…
        </CardContent>
      </Card>
    );
  }

  if (!libraryAgent) {
    return null;
  }

  const displayName = label ?? libraryAgent.name;
  const displayDescription = description ?? libraryAgent.description ?? '';
  const running = status === 'running';

  return (
    <Card className="bg-card/50 border-border/50">
      <CardContent className="p-4 flex items-center justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Wand2 className="w-4 h-4 text-primary" />
            <p className="font-semibold text-sm">{displayName}</p>
          </div>
          {displayDescription && (
            <p className="text-xs text-muted-foreground line-clamp-2">{displayDescription}</p>
          )}
        </div>
        <div className="shrink-0">
          {isImported ? (
            <Button onClick={run} disabled={running} size="sm">
              {running ? (
                <>
                  <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                  Running…
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4 mr-1" />
                  Run
                </>
              )}
            </Button>
          ) : (
            <Button asChild variant="outline" size="sm">
              <Link to={`/agents/${libraryAgent.agent_id}`}>
                Add to workspace
                <ArrowRight className="w-4 h-4 ml-1" />
              </Link>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
