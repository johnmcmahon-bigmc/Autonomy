import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from '@/components/ui/command';
import { useWorkspaceSessions, type ChatSearchHit } from '@/hooks/useWorkspaceSessions';
import { MessageSquare } from '@/components/icons/ds';
import { Pin } from 'lucide-react';

/**
 * Global ⌘K palette for past chats. Mounted once at the app shell so it's
 * available on every page. Defaults to recent chats; typing triggers a
 * server-side ILIKE search over title + message content.
 *
 * Focus guard: ⌘K is ignored when the user is already typing in an input
 * or textarea so per-page search boxes (Discover / Star Registry / …)
 * keep working.
 */
export function ChatSearchPalette() {
  const navigate = useNavigate();
  const { sessions, searchChats } = useWorkspaceSessions();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<ChatSearchHit[]>([]);
  const [searching, setSearching] = useState(false);

  // ⌘K / Ctrl+K → toggle palette. Skip when an editable element is focused
  // so we don't fight per-page search bindings (Members, Integrations, …).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const isMeta = e.metaKey || e.ctrlKey;
      if (!isMeta || e.key.toLowerCase() !== 'k') return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (target && (tag === 'input' || tag === 'textarea' || target.isContentEditable)) {
        return;
      }
      e.preventDefault();
      setOpen((prev) => !prev);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Debounced server search.
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setHits([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const t = setTimeout(async () => {
      const results = await searchChats(trimmed, 20);
      if (cancelled) return;
      setHits(results);
      setSearching(false);
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query, searchChats]);

  const recents = useMemo(() => sessions.slice(0, 8), [sessions]);

  const openChat = (sessionId: string) => {
    setOpen(false);
    setQuery('');
    navigate(`/chats/${sessionId}`);
  };

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput
        placeholder="Search past chats…"
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        {query.trim() ? (
          <>
            <CommandEmpty>{searching ? 'Searching…' : 'No chats match.'}</CommandEmpty>
            {hits.length > 0 && (
              <CommandGroup heading="Results">
                {hits.map((h) => (
                  <CommandItem
                    key={h.id}
                    value={`${h.title} ${h.snippet ?? ''} ${h.id}`}
                    onSelect={() => openChat(h.id)}
                  >
                    <div className="flex items-start gap-2 w-full">
                      {h.is_pinned ? (
                        <Pin className="h-4 w-4 mt-0.5 shrink-0" style={{ color: '#594CE8' }} />
                      ) : (
                        <MessageSquare className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{h.title}</p>
                        {h.snippet && (
                          <p className="text-[11px] text-muted-foreground truncate">{h.snippet}</p>
                        )}
                      </div>
                      <span className="text-[10px] text-muted-foreground shrink-0">
                        {formatDistanceToNow(new Date(h.updated_at), { addSuffix: true })}
                      </span>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </>
        ) : recents.length === 0 ? (
          <CommandEmpty>No previous chats yet.</CommandEmpty>
        ) : (
          <CommandGroup heading="Recent chats">
            {recents.map((s) => (
              <CommandItem
                key={s.id}
                value={`${s.title} ${s.id}`}
                onSelect={() => openChat(s.id)}
              >
                <div className="flex items-start gap-2 w-full">
                  {s.is_pinned ? (
                    <Pin className="h-4 w-4 mt-0.5 shrink-0" style={{ color: '#594CE8' }} />
                  ) : (
                    <MessageSquare className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{s.title}</p>
                  </div>
                  <span className="text-[10px] text-muted-foreground shrink-0">
                    {formatDistanceToNow(new Date(s.updated_at), { addSuffix: true })}
                  </span>
                </div>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}
