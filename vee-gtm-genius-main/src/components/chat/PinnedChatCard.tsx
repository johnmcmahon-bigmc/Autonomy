import { Pin, MessageSquare, Coins } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { formatRelative, getChatGradient } from './chatCardUtils';
import { ChatAppsStrip } from './ChatAppsStrip';

export interface PinnedChatCardProps {
  id: string;
  title: string;
  preview?: string | null;
  messageCount: number;
  updatedAt: string;
  appsUsed?: string[];
  /** Running total of credits consumed by this thread (token-based pricing). */
  creditsUsed?: number;
  onOpen: () => void;
  onUnpin: () => void;
}

/**
 * Pinned strategic thread card. Lives in the row above the recent-chats
 * list; replaces the previous plain `<li>` rendering with a richer card
 * treatment that reuses the same gradient identity surface as agent cards.
 */
export function PinnedChatCard({
  title,
  preview,
  messageCount,
  updatedAt,
  appsUsed,
  creditsUsed,
  onOpen,
  onUnpin,
}: PinnedChatCardProps) {
  const gradient = getChatGradient(title);

  return (
    <Card
      interactive
      className={cn(
        'group relative flex flex-col overflow-hidden cursor-pointer h-full',
        'border-border/40 bg-white',
      )}
      onClick={onOpen}
    >
      {/* Identity strip — small gradient banner so the card has personality
          without dominating the content. Decorative; clicks fall through. */}
      <div
        className="relative h-16 shrink-0 pointer-events-none"
        style={{ background: gradient }}
        aria-hidden="true"
      >
        <div
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.6) 1px, transparent 0)',
            backgroundSize: '12px 12px',
          }}
        />
      </div>

      <div className="p-4 flex flex-col gap-2 flex-1 min-h-[120px]">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground line-clamp-2 leading-snug">
            {title}
          </h3>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onUnpin();
            }}
            className="shrink-0 h-7 w-7 rounded-full grid place-items-center text-corp-accent hover:bg-corp-violet-light/50 transition-colors"
            aria-label="Unpin thread"
            title="Unpin thread"
          >
            <Pin className="h-3.5 w-3.5 fill-current" />
          </button>
        </div>

        <p className="text-[12px] text-muted-foreground line-clamp-2 leading-relaxed flex-1">
          {preview || 'Open this thread to continue where you left off.'}
        </p>

        {appsUsed && appsUsed.length > 0 && (
          <ChatAppsStrip apps={appsUsed} max={4} size={16} className="pt-1" />
        )}

        <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-2 border-t border-border/30">
          <span className="inline-flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <MessageSquare className="h-3 w-3" />
              {messageCount} {messageCount === 1 ? 'message' : 'messages'}
            </span>
            {creditsUsed !== undefined && creditsUsed > 0 && (
              <span
                className="inline-flex items-center gap-1"
                title={`${creditsUsed.toLocaleString()} credits consumed by this thread`}
              >
                <Coins className="h-3 w-3 text-corp-accent" />
                {creditsUsed.toLocaleString()}
              </span>
            )}
          </span>
          <span>Updated {formatRelative(updatedAt)}</span>
        </div>
      </div>
    </Card>
  );
}
