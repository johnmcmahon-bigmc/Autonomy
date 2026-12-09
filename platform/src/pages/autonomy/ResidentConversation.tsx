import { useParams, useNavigate, Link } from 'react-router-dom';
import { useState, Fragment } from 'react';
import { FileText, Clock, Flag } from '@/components/icons/ds';
import { getConversation } from '@/data/autonomy';
import {
  ResidentSurface, MessageBubble, QuickReplies, DayDivider,
  AgentCard, CardHeader, InfoRow, civicTheme, justiceTheme,
} from '@/components/resident';

/**
 * Resident conversation surface (PRD-03) — the resident-facing view of an
 * autonomy execution, built on the trauma-informed Resident Experience
 * component library (src/components/resident) to match the Made Tech
 * "Concierge" design language. Brand theme is chosen per service:
 * housing/benefits → civic (light/green), victim/justice → justice (navy).
 */
export default function ResidentConversation() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const navigate = useNavigate();
  const conv = getConversation(conversationId);
  const [draft, setDraft] = useState('');

  const theme = /victim|court|witness|statement|justice/i.test(conv?.serviceLabel ?? '')
    ? justiceTheme
    : civicTheme;

  if (!conv) {
    return (
      <div className="fixed inset-0 flex items-center justify-center" style={{ background: civicTheme.surface }}>
        <p className="text-sm" style={{ color: civicTheme.onSurfaceMuted }}>
          Conversation not found.{' '}
          <Link to="/" className="underline" style={{ color: civicTheme.link }}>Go home</Link>
        </p>
      </div>
    );
  }

  return (
    <ResidentSurface
      serviceName={conv.serviceLabel}
      caseReference={conv.caseReference}
      online
      theme={theme}
      onBack={() => navigate(-1)}
      composerValue={draft}
      onComposerChange={setDraft}
      onSend={() => setDraft('')}
      autoScrollKey={conv.turns.length}
    >
      <DayDivider label="Today" />

      {conv.turns.map((turn) => {
        const isResident = turn.from === 'resident';
        const opensCase = !isResident && !!conv.caseReference && turn.text.includes(conv.caseReference);

        return (
          <Fragment key={turn.id}>
            <MessageBubble
              side={isResident ? 'user' : 'agent'}
              time={turn.at}
              read={isResident}
              attachments={turn.attachments}
            >
              {turn.text}
            </MessageBubble>

            {opensCase && (
              <AgentCard>
                <CardHeader title="Repair case opened" tone="warning" status="Awaab's Law · 24h" />
                <div className="space-y-3">
                  <InfoRow
                    icon={<FileText className="h-4 w-4" />}
                    label={`Reference ${conv.caseReference}`}
                    detail="Damp & mould — 12 Rowan House, Camden Town"
                  />
                  <InfoRow
                    icon={<Flag className="h-4 w-4" />}
                    label="Priority: urgent"
                    detail="Escalated because a health risk (asthma) was declared"
                  />
                  <InfoRow
                    icon={<Clock className="h-4 w-4" />}
                    label="Response due within 24 hours"
                    detail="A duty manager is arranging an inspector visit"
                  />
                </div>
              </AgentCard>
            )}

            {turn.quickReplies && turn.quickReplies.length > 0 && (
              <div className="pl-1">
                <QuickReplies replies={turn.quickReplies} onSelect={(label) => setDraft(label)} />
              </div>
            )}
          </Fragment>
        );
      })}

      {conv.status === 'awaiting_council' && (
        <div className="flex justify-center pt-1">
          <span
            className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[12px]"
            style={{ backgroundColor: theme.faint, color: theme.onSurfaceMuted }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: theme.success }} />
            A duty manager is reviewing your case
          </span>
        </div>
      )}
    </ResidentSurface>
  );
}
