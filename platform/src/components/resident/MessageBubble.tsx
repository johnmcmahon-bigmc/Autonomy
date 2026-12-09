/**
 * Resident Experience — message bubbles
 * User bubbles: brand accent, white text, right-aligned, read receipts.
 * Agent bubbles: light card, ink text, left-aligned with optional service mark.
 */
import { type ReactNode, useContext } from 'react';
import { Image as ImageIcon, FileText } from '@/components/icons/ds';
import { useResidentTheme } from './ThemeContext';
import { ResidentAvatarContext } from './appearance';

export type Side = 'user' | 'agent';

/** The default assistant-message avatar from appearance (a round logo image). */
function DefaultAgentAvatar() {
  const url = useContext(ResidentAvatarContext);
  if (!url) return null;
  return (
    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white shadow-sm" aria-hidden="true">
      <img src={url} alt="" className="h-[72%] w-[72%] object-contain" />
    </span>
  );
}

function formatTime(at?: string) {
  if (!at) return null;
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return at;
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

/** Alignment wrapper. Agent cards can use the full conversation column while
 * message bubbles remain deliberately narrower. */
export function ThreadRow({
  side,
  children,
  avatar,
  align = 'end',
}: {
  side: Side;
  children: ReactNode;
  avatar?: ReactNode;
  align?: 'start' | 'end';
}) {
  return (
    <div className={`flex gap-2.5 ${align === 'start' ? 'items-start' : 'items-end'} ${side === 'user' ? 'justify-end' : 'justify-start'}`}>
      {side === 'agent' && avatar && <div className="mb-0.5 shrink-0">{avatar}</div>}
      <div className={side === 'user' ? 'min-w-0 max-w-[88%] sm:max-w-[78%]' : 'min-w-0 flex-1'}>{children}</div>
    </div>
  );
}

export interface Attachment {
  label: string;
  kind: 'photo' | 'doc';
  previewUrl?: string;
  meta?: string;
}

function AttachmentChip({ attachment, onUser }: { attachment: Attachment; onUser: boolean }) {
  const t = useResidentTheme();
  const Icon = attachment.kind === 'photo' ? ImageIcon : FileText;
  return (
    <div
      className="mt-2 overflow-hidden rounded-xl text-[13px] font-medium"
      style={onUser
        ? { backgroundColor: 'rgba(255,255,255,0.16)', color: '#ffffff' }
        : { backgroundColor: t.cardSunken, color: t.ink }}
    >
      {attachment.kind === 'photo' && attachment.previewUrl && (
        <img src={attachment.previewUrl} alt={attachment.label} className="max-h-56 w-full object-cover" />
      )}
      <div className="flex items-center gap-2 px-3 py-2.5">
        <Icon className="h-4 w-4 shrink-0" style={{ color: onUser ? '#ffffff' : t.success }} />
        <span className="min-w-0 flex-1 truncate">{attachment.label}</span>
        {attachment.meta && <span className="shrink-0 text-[11px] opacity-75">{attachment.meta}</span>}
      </div>
    </div>
  );
}

export function MessageBubble({
  side, time, read, attachments, avatar, children,
}: {
  side: Side;
  time?: string;
  read?: boolean;
  attachments?: Attachment[];
  avatar?: ReactNode;
  children: ReactNode;
}) {
  const t = useResidentTheme();
  const isUser = side === 'user';
  // Assistant bubbles get the appearance "message icon" when no avatar is given,
  // so the live surface matches the showcase without wiring every call site.
  const resolvedAvatar = !isUser ? (avatar ?? <DefaultAgentAvatar />) : avatar;
  return (
    <ThreadRow side={side} avatar={resolvedAvatar}>
      <div
        className={`resident-bubble ${isUser ? 'resident-bubble--user ml-auto' : 'resident-bubble--agent w-fit max-w-[92%] sm:max-w-[78%]'} px-4 py-3 sm:px-5 sm:py-4`}
        style={{
          backgroundColor: isUser ? 'var(--r-user)' : 'var(--r-agent)',
          color: isUser ? 'var(--r-user-ink)' : 'var(--r-ink)',
          borderRadius: 'var(--r-bubble-radius)',
          borderBottomRightRadius: isUser ? 6 : undefined,
          borderBottomLeftRadius: isUser ? undefined : 6,
          boxShadow: isUser ? 'none' : t.shadowCard,
          border: isUser ? 'none' : '1px solid var(--r-line)',
        }}
      >
        <p
          className="whitespace-pre-wrap text-[15px] leading-relaxed"
          style={{ color: isUser ? 'var(--r-user-ink)' : 'var(--r-ink)' }}
        >
          {children}
        </p>

        {attachments?.map((a) => (
          <AttachmentChip key={`${a.label}-${a.previewUrl ?? ''}`} attachment={a} onUser={isUser} />
        ))}

        {(time || (isUser && read)) && (
          <div
            className="mt-1.5 flex items-center justify-end gap-1 text-[11px]"
            style={{ color: isUser ? 'rgba(255,255,255,0.78)' : t.inkSubtle }}
          >
            {formatTime(time)}
            {isUser && read && (
              <svg
                width="16" height="11" viewBox="0 0 22 14" fill="none"
                stroke={t.userTick} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                aria-label="Delivered" role="img"
              >
                <path d="M1 7.5 5 11.5 12.5 3" />
                <path d="M9.5 11.5 17 3" />
              </svg>
            )}
          </div>
        )}
      </div>
    </ThreadRow>
  );
}
