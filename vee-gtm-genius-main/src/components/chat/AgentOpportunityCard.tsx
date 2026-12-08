import { ArrowRight, MessageSquare, Repeat } from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { AgentOpportunity } from '@/hooks/useWorkspaceSessions';
import { ChatAppsStrip } from './ChatAppsStrip';

interface AgentOpportunityCardProps {
  /**
   * Top opportunity surfaced by `workspace_agent_opportunities`. When
   * undefined the card falls back to the original generic CTA — keeps
   * the slot meaningful for first-time users with no chat history yet.
   */
  opportunity?: AgentOpportunity | null;
  onCreate: (sessionId?: string) => void;
}

/**
 * "Turn a thread into an agent" CTA. Phase 1 was a static prompt; Phase 2
 * surfaces a specific thread when one looks like a good candidate, plus the
 * heuristic reason ("Asked similar questions 3 times") so the user
 * understands why we're suggesting it.
 */
export function AgentOpportunityCard({ opportunity, onCreate }: AgentOpportunityCardProps) {
  const hasOpportunity = !!opportunity;

  return (
    <Card
      interactive
      onClick={() => onCreate(opportunity?.session_id)}
      className="relative overflow-hidden cursor-pointer flex-1 border-corp-accent/20 bg-gradient-to-br from-corp-violet-light/40 via-white to-white"
    >
      <div
        className="absolute -top-12 -right-12 h-40 w-40 rounded-full opacity-25 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle, rgba(89,76,232,0.55) 0%, rgba(89,76,232,0) 70%)',
        }}
        aria-hidden="true"
      />
      <div className="relative p-5 flex flex-col gap-3 h-full">
        <div className="flex items-center gap-2">
          <span className="ds-eyebrow text-corp-accent tracking-[0.14em]">Agent opportunity</span>
          {hasOpportunity && opportunity.confidence === 'high' && (
            <span className="ml-auto inline-flex items-center rounded-full bg-corp-accent/12 text-corp-accent px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
              High match
            </span>
          )}
        </div>

        {hasOpportunity ? (
          <>
            <h3 className="text-base font-semibold text-foreground leading-tight line-clamp-2">
              {opportunity.title}
            </h3>
            <p className="text-[12px] text-muted-foreground leading-relaxed flex-1 line-clamp-3">
              {opportunity.preview ||
                'Open the agent builder pre-filled with this thread to schedule the answer.'}
            </p>
            <div className="flex items-center gap-3 text-[11px] text-muted-foreground flex-wrap">
              <span className="inline-flex items-center gap-1">
                {opportunity.similar_session_count > 0 ? (
                  <>
                    <Repeat className="h-3 w-3" />
                    {opportunity.similar_session_count + 1}× asked
                  </>
                ) : (
                  <>
                    <MessageSquare className="h-3 w-3" />
                    {opportunity.message_count} messages
                  </>
                )}
              </span>
              {opportunity.apps_used.length > 0 && (
                <ChatAppsStrip apps={opportunity.apps_used} max={3} size={14} />
              )}
            </div>
            <p className="text-[11px] text-corp-accent/90 font-medium leading-snug">
              {opportunity.reason}
            </p>
          </>
        ) : (
          <>
            <h3 className="text-base font-semibold text-foreground leading-tight">
              Turn a thread into an agent
            </h3>
            <p className="text-[12px] text-muted-foreground leading-relaxed flex-1">
              When the same question keeps coming up, automate it. Vee will deliver the answer on a
              schedule — no need to re-ask.
            </p>
          </>
        )}

        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-corp-accent group-hover:gap-2 transition-all mt-1">
          {hasOpportunity ? 'Automate this thread' : 'Create agent'}
          <ArrowRight className="h-3.5 w-3.5" />
        </div>
      </div>
    </Card>
  );
}
