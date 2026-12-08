import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  useWorkspaceSessions,
  useWorkspaceChatStats,
  useAgentOpportunities,
} from '@/hooks/useWorkspaceSessions';
import { Search, MessageSquare, Plus } from '@/components/icons/ds';
import { Trash2, X } from '@/components/icons/ds';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { ShareChatDialog } from '@/components/workspace/ShareChatDialog';
import { FeaturedChatHero } from '@/components/chat/FeaturedChatHero';
import { ChatHighlights } from '@/components/chat/ChatHighlights';
import { PinnedChatCard } from '@/components/chat/PinnedChatCard';
import { CommonQuestionCard } from '@/components/chat/CommonQuestionCard';
import { AgentOpportunityCard } from '@/components/chat/AgentOpportunityCard';
import { EnrichedChatRow } from '@/components/chat/EnrichedChatRow';
import { COMMON_QUESTIONS } from '@/components/chat/chatCardUtils';
import { ChatsEmptyHero } from '@/components/empty-states/ChatsEmptyHero';

interface SessionRow {
  id: string;
  title: string;
  workspace_mode: string;
  is_pinned: boolean;
  updated_at: string;
  message_count?: number;
  latest_answer_preview?: string | null;
  apps_used?: string[];
  credits_used?: number;
}

function bucketFor(updatedAt: string): 'Today' | 'This week' | 'Older' {
  const d = new Date(updatedAt).getTime();
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  if (now - d < day) return 'Today';
  if (now - d < 7 * day) return 'This week';
  return 'Older';
}

export default function MyChats() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { sessions, togglePin, deleteSession } = useWorkspaceSessions();
  const { stats } = useWorkspaceChatStats();
  const { opportunities } = useAgentOpportunities();
  // Promote the highest-confidence opportunity to the CTA. The RPC already
  // ranks by similar-thread count then message count, so position 0 is the
  // strongest candidate. When the user has nothing matching, the card
  // falls back to its generic Phase-1 prompt automatically.
  const topOpportunity = opportunities[0] ?? null;

  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Selection-mode state mirrors StarRegistry's bulk-delete UX so the two
  // pages share the same interaction model.
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  // Local ⌘K focuses the inline search input.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const isMeta = e.metaKey || e.ctrlKey;
      if (!isMeta || e.key.toLowerCase() !== 'k') return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (target && (tag === 'input' || tag === 'textarea' || target.isContentEditable)) return;
      e.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const allRows = sessions as SessionRow[];

  const filtered: SessionRow[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allRows;
    return allRows.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        (s.latest_answer_preview || '').toLowerCase().includes(q),
    );
  }, [allRows, query]);

  // The featured thread is whichever pinned session was most recently
  // active. Falls back to the most-active session this week when nothing
  // is pinned, and finally to the most recent session overall.
  const featured = useMemo<SessionRow | null>(() => {
    if (allRows.length === 0) return null;
    const mostActiveId = stats?.most_active_session_id;
    const mostActive = mostActiveId ? allRows.find((s) => s.id === mostActiveId) : null;
    const pinned = allRows.filter((s) => s.is_pinned);
    if (pinned.length > 0) {
      return [...pinned].sort(
        (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
      )[0];
    }
    return mostActive ?? allRows[0];
  }, [allRows, stats?.most_active_session_id]);

  const pinned = filtered.filter((s) => s.is_pinned);
  const unpinned = filtered.filter((s) => !s.is_pinned && s.id !== featured?.id);
  const grouped: Record<string, SessionRow[]> = { Today: [], 'This week': [], Older: [] };
  for (const s of unpinned) grouped[bucketFor(s.updated_at)].push(s);

  const [shareTarget, setShareTarget] = useState<SessionRow | null>(null);

  const toggleSelectionMode = () => {
    setSelectionMode((prev) => {
      if (prev) setSelectedIds(new Set());
      return !prev;
    });
  };

  const toggleRowSelected = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    setIsBulkDeleting(true);
    try {
      await Promise.all(Array.from(selectedIds).map((id) => deleteSession(id)));
      toast({ title: `Deleted ${selectedIds.size} chat${selectedIds.size === 1 ? '' : 's'}` });
      setSelectedIds(new Set());
      setSelectionMode(false);
    } catch {
      toast({ title: 'Delete failed', variant: 'destructive' });
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const handleTogglePin = async (id: string, currentlyPinned: boolean) => {
    const result = await togglePin(id);
    if (result === null) {
      toast({ title: 'Pin failed', variant: 'destructive' });
    } else {
      toast({
        title: result.is_pinned ? 'Pinned to top' : 'Unpinned',
      });
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await deleteSession(id);
    if (ok) toast({ title: 'Chat deleted' });
  };

  const handleCreateAgent = (sessionId?: string) => {
    // Phase 1: navigate to the agent registry. Pre-filling the form from
    // the chat (extracting prompts → name/description, tool calls →
    // action_chain) is Phase 2 — see plan §7 recommendation 6.
    toast({
      title: 'Open the agent builder',
      description: 'Pre-fill from chat is coming — for now, build it from scratch.',
    });
    navigate('/star-registry');
  };

  const handleCommonQuestion = (prompt: string) => {
    // Round-trip through /workspace with the prefilled prompt — the
    // workspace already supports a `?prompt=...` query param from
    // WorkspaceLanding, so we reuse it for consistency.
    const encoded = encodeURIComponent(prompt);
    navigate(`/workspace?mode=question&prompt=${encoded}`);
  };

  const hasSelection = selectedIds.size > 0;
  const hasAnyChats = allRows.length > 0;

  return (
    <div className="space-y-6">
      {/* Header + toolbar — mirrors StarRegistry/My Agents exactly so the
          two pages read as a matched set. */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pt-12 sm:pt-0">
        <div>
          <h1 className="text-[40px] font-extrabold leading-tight tracking-tight text-foreground">
            My Chats
          </h1>
          <p className="text-sm text-muted-foreground mt-1.5">
            Every question you've asked. Every answer that mattered. Ready when you need it.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="flex items-center gap-2 px-3 py-2 rounded-full bg-card/45 hover:bg-card/60 transition-all flex-1 sm:flex-none sm:w-[260px] focus-within:bg-card/60">
            <Search className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <input
              ref={inputRef}
              type="text"
              placeholder="Search chats..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="flex-1 bg-transparent outline-none text-xs text-foreground placeholder:text-muted-foreground min-w-0"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="text-muted-foreground hover:text-foreground shrink-0"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              <kbd className="hidden sm:inline-flex h-5 items-center gap-0.5 rounded border border-border/50 bg-muted/50 px-1.5 text-xs font-medium text-muted-foreground shrink-0">
                ⌘K
              </kbd>
            )}
          </div>

          <Button
            onClick={() => navigate('/workspace')}
            className="gap-2 h-9 w-9 sm:w-auto rounded-full p-0 sm:px-4 shrink-0 text-white hover:text-white"
            aria-label="New chat"
          >
            <Plus className="h-4 w-4 text-white" />
            <span className="hidden sm:inline">New</span>
          </Button>

          {hasSelection ? (
            <Button
              onClick={handleBulkDelete}
              disabled={isBulkDeleting}
              className="gap-2 h-9 rounded-full bg-[#c9201d] text-corp-violet-white hover:bg-[#c9201d] focus-visible:ring-[#c9201d] shrink-0"
              aria-label="Confirm delete"
            >
              <span className="sm:hidden">{isBulkDeleting ? '…' : selectedIds.size}</span>
              <span className="hidden sm:inline">
                {isBulkDeleting ? 'Deleting…' : `Delete Now? (${selectedIds.size})`}
              </span>
            </Button>
          ) : (
            <Button
              variant="outline"
              onClick={toggleSelectionMode}
              className="h-9 shrink-0 text-corp-violet-dark3 gap-2"
              aria-label={selectionMode ? 'Cancel delete' : 'Delete chats'}
              title={selectionMode ? 'Cancel delete' : 'Delete chats'}
            >
              {selectionMode ? (
                <span className="hidden sm:inline">Cancel</span>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" />
                  <span className="hidden sm:inline">Delete</span>
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* First-time empty state — aspirational hero with ask-anything input,
          example questions, "Turn answers into agents" panel, and matched
          Connect-stack treatment so My Chats reads as a set with My Agents. */}
      {!hasAnyChats && (
        <ChatsEmptyHero onAsk={(prompt) => handleCommonQuestion(prompt)} />
      )}

      {/* Featured hero + insights — only shown when the user has chats. */}
      {hasAnyChats && featured && stats && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3">
            <FeaturedChatHero
              title={featured.title}
              preview={featured.latest_answer_preview}
              messageCount={featured.message_count ?? 0}
              lastActivity={featured.updated_at}
              appsUsed={featured.apps_used}
              creditsUsed={featured.credits_used}
              isPinned={featured.is_pinned}
              onOpen={() => navigate(`/chats/${featured.id}`)}
            />
          </div>
          <div className="lg:col-span-2">
            <ChatHighlights stats={stats} />
          </div>
        </div>
      )}

      {/* Pinned strategic threads. Excludes the featured thread to avoid
          double-rendering when the featured pick is itself pinned. */}
      {hasAnyChats && pinned.filter((p) => p.id !== featured?.id).length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between px-1">
            <h2 className="text-base font-semibold text-foreground">Pinned strategic threads</h2>
            <span className="text-[11px] text-muted-foreground">
              {pinned.filter((p) => p.id !== featured?.id).length}{' '}
              {pinned.filter((p) => p.id !== featured?.id).length === 1 ? 'thread' : 'threads'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {pinned
              .filter((p) => p.id !== featured?.id)
              .slice(0, 6)
              .map((s) => (
                <PinnedChatCard
                  key={s.id}
                  id={s.id}
                  title={s.title}
                  preview={s.latest_answer_preview}
                  messageCount={s.message_count ?? 0}
                  updatedAt={s.updated_at}
                  appsUsed={s.apps_used}
                  creditsUsed={s.credits_used}
                  onOpen={() => navigate(`/chats/${s.id}`)}
                  onUnpin={() => handleTogglePin(s.id, true)}
                />
              ))}
          </div>
        </section>
      )}

      {/* Common questions + agent opportunity row */}
      {hasAnyChats && (
        <section className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          <div className="lg:col-span-3 space-y-3">
            <h2 className="text-base font-semibold text-foreground px-1">Common questions</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {COMMON_QUESTIONS.slice(0, 6).map((q) => (
                <CommonQuestionCard
                  key={q.title}
                  question={q}
                  onClick={() => handleCommonQuestion(q.prompt)}
                />
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <h2 className="text-base font-semibold text-foreground px-1 invisible">Spacer</h2>
            <AgentOpportunityCard
              opportunity={topOpportunity}
              onCreate={(sessionId) => handleCreateAgent(sessionId)}
            />
          </div>
        </section>
      )}

      {/* Recent chats — the core archive, now with previews + counts */}
      {hasAnyChats && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between px-1">
            <h2 className="text-base font-semibold text-foreground">Recent chats</h2>
            <span className="text-[11px] text-muted-foreground">
              {filtered.length} {filtered.length === 1 ? 'chat' : 'chats'}
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-16 text-muted-foreground rounded-ds-16 border border-dashed border-border bg-white/50">
              <MessageSquare className="h-8 w-8 mb-3 opacity-60" />
              <p className="text-sm font-medium">No matching chats found</p>
              <p className="text-xs mt-1">Try a different keyword.</p>
            </div>
          ) : (
            <div className="rounded-ds-16 border border-border bg-white shadow-card divide-y divide-border/40">
              {(['Today', 'This week', 'Older'] as const).map((bucket) =>
                grouped[bucket].length === 0 ? null : (
                  <div key={bucket} className="p-3">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground px-2 mb-1.5">
                      {bucket}
                    </p>
                    <div className="space-y-1">
                      {grouped[bucket].map((s) => (
                        <EnrichedChatRow
                          key={s.id}
                          id={s.id}
                          title={s.title}
                          preview={s.latest_answer_preview}
                          messageCount={s.message_count ?? 0}
                          updatedAt={s.updated_at}
                          appsUsed={s.apps_used}
                          creditsUsed={s.credits_used}
                          isPinned={s.is_pinned}
                          selectionMode={selectionMode}
                          isSelected={selectedIds.has(s.id)}
                          onOpen={() => navigate(`/chats/${s.id}`)}
                          onTogglePin={() => handleTogglePin(s.id, s.is_pinned)}
                          onShare={() => setShareTarget(s)}
                          onDelete={() => handleDelete(s.id)}
                          onCreateAgent={() => handleCreateAgent(s.id)}
                          onToggleSelected={() => toggleRowSelected(s.id)}
                        />
                      ))}
                    </div>
                  </div>
                ),
              )}
            </div>
          )}
        </section>
      )}

      <ShareChatDialog
        open={shareTarget !== null}
        onOpenChange={(open) => !open && setShareTarget(null)}
        sessionId={shareTarget?.id ?? null}
        title={shareTarget?.title}
      />
    </div>
  );
}
