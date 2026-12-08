import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { ArrowRight, Wand2 } from '@/components/icons/ds';
import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { useAuth } from '@/contexts/AuthContext';
import { withRLSContext } from '@/lib/supabaseRLS';
import { SectionHeading } from '@/components/gtm-hq/SectionHeading';
import { ConnectedAgentsEmptyVisual } from '@/components/gtm-hq/ConnectedAgentsEmptyVisual';

interface ConnectedAgent {
  id: string;
  name: string;
  category: string | null;
  enabled: boolean;
}

const STRATEGY_CATEGORY_KEYWORDS = [
  'market intelligence',
  'product discovery',
  'sales orchestration',
  'asset generation',
];

export function ConnectedAgents() {
  const { user } = useAuth();
  const { workspace } = useAppBootstrap();
  const orgId = workspace?.organization_id ?? null;

  const [agents, setAgents] = useState<ConnectedAgent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!user?.id || !orgId) {
        setLoading(false);
        return;
      }
      try {
        await withRLSContext(user.id, async () => {
          const { data, error } = await supabase
            .from('star_definitions')
            .select('id, name, enabled, from_library_id, star_library:from_library_id(category)')
            .eq('organization_id', orgId)
            .order('updated_at', { ascending: false })
            .limit(40);
          if (error) throw error;
          if (cancelled) return;
          const filtered = (data ?? [])
            .map((row: { id: string; name: string; enabled: boolean; star_library?: { category?: string | null } | null }) => ({
              id: row.id,
              name: row.name,
              category: row.star_library?.category ?? null,
              enabled: row.enabled,
            }))
            .filter((a) => {
              if (!a.category) return false;
              const lower = a.category.toLowerCase();
              return STRATEGY_CATEGORY_KEYWORDS.some((kw) => lower.includes(kw));
            })
            .slice(0, 6);
          setAgents(filtered);
        });
      } catch (err) {
        console.error('Failed to load connected agents:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [user?.id, orgId]);

  return (
    <Card className="bg-card/60 backdrop-blur-sm border-border/50">
      <CardContent className="p-4 sm:p-5">
        <SectionHeading index={4} title="Connected Agents" />
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground p-4">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading agents…
          </div>
        ) : agents.length === 0 ? (
          <div className="flex flex-col items-center text-center gap-3 py-4">
            <ConnectedAgentsEmptyVisual />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-corp-violet-black">
                No strategy-related agents installed yet
              </p>
              <p className="text-[11px] text-muted-foreground max-w-[18ch] mx-auto">
                Install agents to automate and scale your GTM strategy.
              </p>
            </div>
            <Button asChild size="sm">
              <Link to="/star-registry">
                Browse Discover
              </Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            {agents.map((agent) => (
              <div
                key={agent.id}
                className="flex items-center justify-between gap-3 rounded-ds-12 border border-border/40 bg-background/40 p-3"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Wand2 className="w-4 h-4 text-primary shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{agent.name}</p>
                    {agent.category && (
                      <p className="text-xs text-muted-foreground truncate">{agent.category}</p>
                    )}
                  </div>
                </div>
                <Badge
                  variant="outline"
                  className={
                    agent.enabled
                      ? 'text-[10px] border-[#53C59D]/40 bg-[#53C59D]/15 text-[#0d7c5a]'
                      : 'text-[10px] border-muted bg-muted/40 text-muted-foreground'
                  }
                >
                  {agent.enabled ? 'Active' : 'Paused'}
                </Badge>
              </div>
            ))}
            <Button asChild variant="outline" size="sm" className="w-full">
              <Link to="/star-registry">
                All agents
                <ArrowRight className="w-4 h-4 ml-1" />
              </Link>
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
