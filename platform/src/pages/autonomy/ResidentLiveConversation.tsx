import { useMemo, useState } from 'react';
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Clock3 } from 'lucide-react';
import { useServiceArea } from '@/hooks/useServiceAreas';
import { useConversationSession, type ConversationMessage } from '@/hooks/useConversationSession';
import { useResidentCapabilities } from '@/hooks/useResidentCapabilities';
import type { ResidentCompletionPayload } from '@/lib/conversation/uiActions';
import {
  ResidentSurface, MessageBubble, ThreadRow, WelcomeSuggestions, DayDivider,
  TypingIndicator, AgentCard, CardHeader, ConversationActionRenderer,
  civicTheme, justiceTheme, type ResidentTheme,
} from '@/components/resident';

function themeForDomain(domain?: string): ResidentTheme {
  return domain === 'justice' ? justiceTheme : civicTheme;
}

const FALLBACK_SUGGESTIONS = [
  { label: 'Report a problem' },
  { label: 'Check on my case' },
  { label: 'Ask a question' },
  { label: 'Speak to someone' },
];

function CompletionCard({ completion, theme }: { completion: ResidentCompletionPayload; theme: ResidentTheme }) {
  const awaitingReview = completion.status === 'awaiting_review';
  return (
    <AgentCard>
      <CardHeader title={completion.title} tone={awaitingReview ? 'warning' : 'success'} status={awaitingReview ? 'Review' : 'Submitted'} />
      <p className="text-[14px] leading-relaxed" style={{ color: theme.ink }}>{completion.summary}</p>

      <dl className="mt-4 divide-y rounded-xl border" style={{ borderColor: theme.line }}>
        {completion.caseReference && (
          <div className="grid grid-cols-[1fr_auto] gap-4 px-3 py-3">
            <dt className="text-[12px]" style={{ color: theme.onSurfaceMuted }}>Case reference</dt>
            <dd className="font-mono text-[14px] font-semibold" style={{ color: theme.ink }}>{completion.caseReference}</dd>
          </div>
        )}
        {completion.priority && (
          <div className="grid grid-cols-[1fr_auto] gap-4 px-3 py-3">
            <dt className="text-[12px]" style={{ color: theme.onSurfaceMuted }}>Priority</dt>
            <dd className="text-[14px] font-semibold capitalize" style={{ color: awaitingReview ? theme.warning : theme.ink }}>{completion.priority.label}</dd>
          </div>
        )}
        {completion.nextAction && (
          <div className="px-3 py-3">
            <dt className="text-[12px]" style={{ color: theme.onSurfaceMuted }}>What happens next</dt>
            <dd className="mt-1 text-[14px] leading-relaxed" style={{ color: theme.ink }}>{completion.nextAction.label}</dd>
          </div>
        )}
        {completion.nextUpdate && (
          <div className="px-3 py-3">
            <dt className="flex items-center gap-1.5 text-[12px]" style={{ color: theme.onSurfaceMuted }}><Clock3 className="h-3.5 w-3.5" /> Next update</dt>
            <dd className="mt-1 text-[14px] leading-relaxed" style={{ color: theme.ink }}>{completion.nextUpdate.message}</dd>
          </div>
        )}
      </dl>

      {completion.timeline?.length ? (
        <ol className="mt-4 space-y-2">
          {completion.timeline.map((item) => (
            <li key={`${item.label}-${item.timestamp ?? ''}`} className="flex items-start gap-2 text-[13px]" style={{ color: item.status === 'upcoming' ? theme.onSurfaceMuted : theme.ink }}>
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" style={{ color: item.status === 'complete' ? theme.success : theme.onSurfaceMuted }} />
              <span>{item.label}{item.timestamp ? ` · ${item.timestamp}` : ''}</span>
            </li>
          ))}
        </ol>
      ) : null}
    </AgentCard>
  );
}

export default function ResidentLiveConversation() {
  const { areaId } = useParams<{ areaId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { data: area, isSuccess } = useServiceArea(areaId);
  const previewRequested = searchParams.get('preview') === '1';
  const serviceId = searchParams.get('service');
  const releaseId = searchParams.get('release');
  const procedureId = searchParams.get('procedure');
  const previewScoped = previewRequested && Boolean(serviceId && releaseId);
  const capabilityQuery = useResidentCapabilities(area?.id, 'web', {
    preview: previewScoped,
    serviceId,
    releaseId,
    procedureId,
  });
  const capabilities = capabilityQuery.data ?? [];
  const [draft, setDraft] = useState('');

  const theme = useMemo(() => themeForDomain(area?.domain), [area?.domain]);
  const openingSuggestions = useMemo(
    () => capabilities.slice(0, 8).map((capability) => ({ label: capability.label, procedureKey: capability.procedureKey })),
    [capabilities],
  );

  const {
    messages, uiActions, status, executionStatus, completion, sending, error,
    sendMessage, startCapability, submitAction, uploadEvidence,
  } = useConversationSession(area?.organization_id, area?.slug);

  if (!isSuccess) {
    return <div className="fixed inset-0 flex items-center justify-center" style={{ background: theme.surface }}><p className="text-sm" style={{ color: theme.onSurfaceMuted }}>Loading…</p></div>;
  }

  if (!area) {
    return (
      <div className="fixed inset-0 flex items-center justify-center" style={{ background: civicTheme.surface }}>
        <p className="text-sm" style={{ color: civicTheme.onSurfaceMuted }}>
          Service not found. <Link to="/public-services" className="underline" style={{ color: civicTheme.link }}>Go back</Link>
        </p>
      </div>
    );
  }

  const started = messages.length > 0;
  const lastOutbound = [...messages].reverse().find((message) => message.direction === 'outbound');
  const escalated = lastOutbound?.metadata?.safety_triggered === true;
  const handedBack = status === 'awaiting_human' || status === 'waiting_for_input';
  const completed = Boolean(completion) || executionStatus === 'completed' || status === 'completed';
  const malformedPreview = previewRequested && !previewScoped;
  const previewUnavailable = previewScoped && !capabilityQuery.isLoading && (capabilityQuery.isError || capabilities.length === 0);

  const handleSend = (text: string) => {
    if (!text.trim() || sending) return;
    // A Preview URL represents one authored Service, not the whole Service Area.
    // If it contains one runnable Procedure, free text starts that Procedure
    // instead of falling through to the area-wide generic router.
    if (previewScoped && !started && openingSuggestions.length === 1) {
      const capability = openingSuggestions[0];
      startCapability(capability.procedureKey, capability.label);
      return;
    }
    sendMessage(text);
  };

  const handleCapability = (label: string) => {
    const capability = openingSuggestions.find((item) => item.label === label);
    if (capability) startCapability(capability.procedureKey, capability.label);
    else handleSend(label);
  };

  const handleComposerSend = () => {
    const text = draft.trim();
    if (!text || sending) return;
    setDraft('');
    handleSend(text);
  };

  const actions = uiActions.length > 0 ? (
    <ConversationActionRenderer
      actions={uiActions}
      disabled={sending}
      onSubmit={submitAction}
      onFile={(actionId, file) => void uploadEvidence(actionId, file)}
    />
  ) : undefined;

  return (
    <ResidentSurface
      serviceName={area.name}
      online
      theme={theme}
      onBack={() => navigate(-1)}
      composerValue={draft}
      onComposerChange={setDraft}
      onSend={handleComposerSend}
      composerDisabled={sending || completed || malformedPreview || previewUnavailable}
      actions={actions}
      autoScrollKey={messages.length + uiActions.length + (sending ? 1 : 0) + (completion ? 1 : 0)}
    >
      <DayDivider label="Today" />

      {!started && (
        <>
          <MessageBubble side="agent">
            {previewScoped
              ? `This is the Preview of the ${openingSuggestions[0]?.label ?? 'published service'}. Start below or tell me what you need.`
              : `Hello — I'm the ${area.name} assistant. Tell me what you need, or choose a common service to start.`}
          </MessageBubble>

          {capabilityQuery.isLoading && previewScoped && (
            <ThreadRow side="agent"><TypingIndicator /></ThreadRow>
          )}

          {!capabilityQuery.isLoading && !malformedPreview && !previewUnavailable && (
            <ThreadRow side="agent">
              <WelcomeSuggestions
                suggestions={openingSuggestions.length > 0 ? openingSuggestions : FALLBACK_SUGGESTIONS}
                onSelect={openingSuggestions.length > 0 ? handleCapability : handleSend}
              />
            </ThreadRow>
          )}

          {(malformedPreview || previewUnavailable) && (
            <ThreadRow side="agent">
              <AgentCard>
                <CardHeader title="This Preview cannot be started" tone="warning" status="Preview" />
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: theme.warning }} />
                  <p className="text-[14px] leading-relaxed" style={{ color: theme.ink }}>
                    {malformedPreview
                      ? 'The Preview link is incomplete. Return to Publish to Preview and choose Open Preview again.'
                      : capabilityQuery.isError
                        ? 'The published Preview could not be loaded. Return to Publish to Preview, check the release and open it again.'
                        : 'This Preview contains no runnable resident procedure. Return to Resident Experience or Publish to Preview and republish the service.'}
                  </p>
                </div>
              </AgentCard>
            </ThreadRow>
          )}

          {!previewScoped && capabilities.length > 8 && (
            <ThreadRow side="agent"><p className="text-xs" style={{ color: theme.onSurfaceMuted }}>You can type any other request. {capabilities.length} services are available here.</p></ThreadRow>
          )}
        </>
      )}

      {messages.map((message: ConversationMessage) => (
        <MessageBubble key={message.id} side={message.direction === 'inbound' ? 'user' : 'agent'} time={message.created_at} read={message.direction === 'inbound'}>
          {message.content}
        </MessageBubble>
      ))}

      {sending && <ThreadRow side="agent"><TypingIndicator /></ThreadRow>}

      {escalated && (
        <AgentCard>
          <CardHeader title="We're getting you help" tone="warning" status="Urgent" />
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-4 w-4 shrink-0" style={{ color: theme.warning, marginTop: 2 }} />
            <p className="text-[14px] leading-relaxed" style={{ color: theme.ink }}>Because of what you've told me, a member of the {area.name} team will contact you as soon as possible. If you're in immediate danger, please call 999.</p>
          </div>
        </AgentCard>
      )}

      {handedBack && (
        <div className="flex justify-center pt-1">
          <span className="inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-[12px]" style={{ backgroundColor: theme.faint, color: theme.onSurfaceMuted }}>
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: theme.success }} />
            This service is waiting for information or a caseworker response
          </span>
        </div>
      )}

      {completion && <CompletionCard completion={completion} theme={theme} />}
      {!completion && completed && (
        <AgentCard>
          <CardHeader title="Request submitted" tone="success" status="Complete" />
          <p className="text-[14px]" style={{ color: theme.ink }}>Your request has been received. This procedure has not yet supplied a structured resident outcome.</p>
        </AgentCard>
      )}
      {error && <div className="flex justify-center"><span className="text-[12px]" style={{ color: theme.warning }}>{error}</span></div>}
    </ResidentSurface>
  );
}
