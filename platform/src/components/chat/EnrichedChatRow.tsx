import { Pin, PinOff, Share2, Trash2, MoreHorizontal, MessageSquare, Coins } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { formatRelative } from './chatCardUtils';
import { ChatAppsStrip } from './ChatAppsStrip';

const ACCENT = '#594CE8';

export interface EnrichedChatRowProps {
  id: string;
  title: string;
  preview?: string | null;
  messageCount: number;
  updatedAt: string;
  appsUsed?: string[];
  /** Running total of credits consumed by this thread (token-based pricing).
   *  Sourced from workspace_sessions.credits_used. Omitted/0 → chip hidden. */
  creditsUsed?: number;
  isPinned: boolean;
  selectionMode: boolean;
  isSelected: boolean;
  onOpen: () => void;
  onTogglePin: () => void;
  onShare: () => void;
  onDelete: () => void;
  onCreateAgent: () => void;
  onToggleSelected: () => void;
}

/**
 * Recent-chats row with answer preview, message count, and overflow menu.
 *
 * Replaces the plain title-only row in the previous My Chats list. The
 * preview comes from `latest_answer_preview` (added in migration 20260512);
 * older sessions without a preview fall back to a muted placeholder so the
 * layout stays stable.
 */
export function EnrichedChatRow({
  title,
  preview,
  messageCount,
  updatedAt,
  appsUsed,
  creditsUsed,
  isPinned,
  selectionMode,
  isSelected,
  onOpen,
  onTogglePin,
  onShare,
  onDelete,
  onCreateAgent,
  onToggleSelected,
}: EnrichedChatRowProps) {
  return (
    <div
      role="button"
      tabIndex={0}
      className={cn(
        'group flex items-start gap-3 px-4 py-3.5 rounded-ds-12 transition-colors cursor-pointer border border-transparent',
        'hover:bg-corp-violet-white2/60 hover:border-border/40',
        isSelected && 'bg-corp-violet-light/30 border-corp-accent/30',
      )}
      onClick={() => {
        if (selectionMode) onToggleSelected();
        else onOpen();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (selectionMode) onToggleSelected();
          else onOpen();
        }
      }}
    >
      {selectionMode ? (
        <input
          type="checkbox"
          checked={isSelected}
          onChange={onToggleSelected}
          onClick={(e) => e.stopPropagation()}
          className="h-4 w-4 mt-1 shrink-0 rounded border-border accent-primary"
          aria-label={`Select ${title}`}
        />
      ) : (
        <div className="mt-0.5 shrink-0 h-7 w-7 rounded-full grid place-items-center bg-corp-violet-light/60">
          {isPinned ? (
            <Pin className="h-3.5 w-3.5" style={{ color: ACCENT }} />
          ) : (
            <MessageSquare className="h-3.5 w-3.5 text-muted-foreground" />
          )}
        </div>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-sm font-semibold text-foreground truncate max-w-full">{title}</p>
        </div>
        <p className="text-[12px] text-muted-foreground line-clamp-2 mt-1 leading-relaxed">
          {preview || 'No preview yet — open to read the conversation.'}
        </p>
        <div className="flex items-center gap-3 mt-2 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <MessageSquare className="h-3 w-3" />
            {messageCount}
          </span>
          <span aria-hidden="true">·</span>
          <span>{formatRelative(updatedAt)}</span>
          {creditsUsed !== undefined && creditsUsed > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span
                className="inline-flex items-center gap-1"
                title={`${creditsUsed.toLocaleString()} credits consumed by this thread`}
              >
                <Coins className="h-3 w-3" style={{ color: ACCENT }} />
                {creditsUsed.toLocaleString()}
              </span>
            </>
          )}
          {appsUsed && appsUsed.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <ChatAppsStrip apps={appsUsed} max={4} size={14} />
            </>
          )}
        </div>
      </div>

      {!selectionMode && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0 text-muted-foreground opacity-0 group-hover:opacity-100 shrink-0"
              aria-label="Chat actions"
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                onTogglePin();
              }}
              className="gap-2 text-sm"
            >
              {isPinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
              {isPinned ? 'Unpin' : 'Pin to top'}
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                onCreateAgent();
              }}
              className="gap-2 text-sm"
            >
              Create agent from chat
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                onShare();
              }}
              className="gap-2 text-sm"
            >
              <Share2 className="h-4 w-4" /> Share…
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              className="gap-2 text-sm text-destructive focus:text-destructive"
            >
              <Trash2 className="h-4 w-4" /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
