import { useEffect, useRef, useState } from 'react';
import { Send, RefreshCw, AlertTriangle } from '@/components/icons/ds';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useConversationSession } from '@/hooks/useConversationSession';

interface ProcedureChatPreviewProps {
  organizationId: string | undefined;
  serviceAreaSlug: string;
  serviceAreaName: string;
}

const STATUS_LABEL: Record<string, string> = {
  active: 'Active',
  waiting: 'Awaiting caseworker',
  human_owned: 'With caseworker',
  closed: 'Closed',
};

const EXECUTION_STATUS_LABEL: Record<string, string> = {
  running: 'Execution running',
  awaiting_approval: 'Execution awaiting approval',
  awaiting_async: 'Execution awaiting a connector',
  completed: 'Execution completed',
  failed: 'Execution failed',
};

/**
 * Live citizen-conversation sandbox (Autonomy platform, Phase 6a). Replaces
 * the static preview transcript that used to live in ServiceAreaTest — every
 * message here is a real round trip through procedure-orchestrator: safety
 * pre-check, LLM intent routing against this service area's live procedures,
 * capture/clarify, and (once enough is known) a real star-executor
 * invocation. This is a staff-facing test surface, not the public channel —
 * the citizen_identifier is synthetic and scoped to this component instance.
 */
export function ProcedureChatPreview({ organizationId, serviceAreaSlug, serviceAreaName }: ProcedureChatPreviewProps) {
  const {
    messages, status, matchedProcedureKey, completion, starExecutionId, executionStatus,
    sending, error, sendMessage, reset,
  } = useConversationSession(organizationId, serviceAreaSlug);
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const handleSend = () => {
    const text = input.trim();
    if (!text || sending) return;
    setInput('');
    sendMessage(text);
  };

  const capturedEntries = Object.entries(((completion as any)?.captured_fields ?? {}) as Record<string, unknown>);

  // Phase 6b: distinguish a safety escalation from a routine handback to a
  // caseworker — the former needs a visibly different, urgent treatment.
  // The safety pre-check always fires on the latest turn's metadata, so the
  // most recent outbound message carrying the flag is authoritative.
  const lastOutbound = [...messages].reverse().find((m) => m.direction === 'outbound');
  const escalated = lastOutbound?.metadata?.safety_triggered === true;
  const handedBack = status === 'waiting' && !escalated;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-xs text-muted-foreground">Live preview — {serviceAreaName} · web chat</p>
          <Badge variant="outline" className="text-[10px] border-border">{STATUS_LABEL[status] ?? status}</Badge>
          {matchedProcedureKey && (
            <Badge variant="outline" className="text-[10px] border-mt-accent/25 text-mt-accent">{matchedProcedureKey}</Badge>
          )}
          {starExecutionId && executionStatus && (
            <Badge variant="outline" className="text-[10px] border-mt-accent/25 text-mt-accent">
              {EXECUTION_STATUS_LABEL[executionStatus] ?? `Execution: ${executionStatus}`}
            </Badge>
          )}
        </div>
        <button
          type="button"
          onClick={reset}
          className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
        >
          <RefreshCw className="h-3 w-3" /> Restart conversation
        </button>
      </div>

      {escalated && (
        <div className="flex items-start gap-2 rounded-ds-8 border border-mt-critical/30 bg-mt-critical/5 px-3 py-2">
          <AlertTriangle className="h-4 w-4 text-mt-critical shrink-0 mt-0.5" />
          <p className="text-xs text-mt-critical">
            Safety keywords detected — this conversation has been escalated for a caseworker to contact the resident as soon as possible.
          </p>
        </div>
      )}
      {handedBack && (
        <div className="flex items-start gap-2 rounded-ds-8 border border-border/60 bg-white/60 px-3 py-2">
          <p className="text-xs text-muted-foreground">
            This conversation is now with a caseworker at {serviceAreaName}.
          </p>
        </div>
      )}

      <div ref={scrollRef} className="space-y-3 max-h-96 overflow-y-auto pr-1">
        {messages.length === 0 && (
          <p className="text-sm text-muted-foreground italic py-6 text-center">
            Send a message as a resident would to test how {serviceAreaName} routes and responds.
          </p>
        )}
        {messages.map((m) => (
          <div key={m.id} className={cn('flex', m.direction === 'inbound' ? 'justify-end' : 'justify-start')}>
            <div
              className={cn(
                'max-w-[80%] rounded-ds-12 px-3 py-2 text-sm whitespace-pre-wrap',
                m.direction === 'inbound' ? 'bg-mt-accent text-mt-accent-fg' : 'bg-muted/70 text-foreground',
              )}
            >
              {m.content}
            </div>
          </div>
        ))}
        {sending && (
          <div className="flex justify-start">
            <div className="rounded-ds-12 px-3 py-2 text-sm bg-muted/70 text-muted-foreground italic">Thinking…</div>
          </div>
        )}
      </div>

      {error && <p className="text-xs text-mt-critical">{error}</p>}

      {capturedEntries.length > 0 && (
        <div className="rounded-ds-8 border border-border/60 bg-white/60 px-3 py-2">
          <p className="text-[10px] font-medium uppercase tracking-[0.06em] text-muted-foreground mb-1">Captured so far</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {capturedEntries.map(([k, v]) => (
              <span key={k} className="text-xs text-foreground"><span className="text-muted-foreground">{k}:</span> {String(v ?? "")}</span>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') handleSend(); }}
          placeholder="Type a message as a resident…"
          disabled={sending || !organizationId}
          className="flex-1 rounded-ds-8 border border-border/60 bg-white px-3 py-2 text-sm outline-none focus:border-mt-accent/50 disabled:opacity-50"
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={sending || !input.trim() || !organizationId}
          className="flex items-center justify-center rounded-ds-8 bg-mt-accent text-mt-accent-fg h-9 w-9 shrink-0 disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
