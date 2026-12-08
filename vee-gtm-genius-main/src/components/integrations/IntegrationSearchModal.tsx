import { useState, useEffect, useRef, useMemo } from 'react';
import { Search, X } from "@/components/icons/ds";
import { useNavigate } from 'react-router-dom';
import { INTEGRATION_REGISTRY, CATEGORIES, type IntegrationDef } from '@/lib/integrationRegistry';
import { getIntegrationIcon } from '@/lib/integrationIcons';

interface SearchResult extends IntegrationDef {
  categoryTitle: string;
}

/** Build a flat search index: each integration with its primary category label */
function buildIndex(): SearchResult[] {
  const seen = new Set<string>();
  const results: SearchResult[] = [];

  for (const [catKey, cat] of Object.entries(CATEGORIES)) {
    for (const key of cat.keys) {
      if (seen.has(key)) continue;
      seen.add(key);
      const def = INTEGRATION_REGISTRY[key];
      if (def) results.push({ ...def, categoryTitle: cat.title });
    }
  }

  return results;
}

const SEARCH_INDEX = buildIndex();

interface IntegrationSearchModalProps {
  open: boolean;
  onClose: () => void;
  onSelectCategory?: (categoryKey: string) => void;
}

export function IntegrationSearchModal({ open, onClose, onSelectCategory }: IntegrationSearchModalProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input on open; clear query on close
  useEffect(() => {
    if (!open) { setQuery(''); return; }
    setTimeout(() => inputRef.current?.focus(), 30);
  }, [open]);

  // Escape closes
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SEARCH_INDEX.slice(0, 9);
    return SEARCH_INDEX.filter(i =>
      i.name.toLowerCase().includes(q) ||
      i.description.toLowerCase().includes(q) ||
      i.categoryTitle.toLowerCase().includes(q)
    ).slice(0, 12);
  }, [query]);

  const handleSelect = (item: SearchResult) => {
    if (item.comingSoon) return;
    onClose();
    navigate(`/integrations/${item.key}`);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh]">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      {/* Panel */}
      <div className="relative z-10 w-full max-w-xl mx-4 bg-card rounded-ds-12 shadow-card-lg border border-border overflow-hidden">
        {/* Search bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-border">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search apps…"
            value={query}
            onChange={e => setQuery(e.target.value)}
            className="flex-1 text-sm bg-transparent outline-none text-foreground placeholder:text-muted-foreground"
          />
          {query && (
            <button onClick={() => setQuery('')} className="text-muted-foreground hover:text-foreground">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <kbd className="ml-1 text-[10px] text-muted-foreground border border-border rounded px-1.5 py-0.5 font-mono leading-none">esc</kbd>
        </div>

        {/* Results */}
        <div className="max-h-[420px] overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">No apps match "{query}"</div>
          ) : (
            <div>
              {!query && (
                <p className="px-4 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  All apps
                </p>
              )}
              {filtered.map(item => (
                <div
                  key={item.key}
                  className={`flex items-center gap-3 px-4 py-3 border-b border-border last:border-0 transition-colors ${
                    item.comingSoon ? 'opacity-70' : 'hover:bg-muted/50 cursor-pointer'
                  }`}
                  onClick={() => handleSelect(item)}
                >
                  {/* Icon */}
                  <div className="w-8 h-8 shrink-0 rounded-ds-8 flex items-center justify-center bg-white/30 backdrop-blur-sm border border-white/30">
                    <img
                      src={getIntegrationIcon(item.name)}
                      alt={item.name}
                      className="h-4 w-4 object-contain"
                      onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                    />
                  </div>

                  {/* Text */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{item.name}</p>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">{item.description}</p>
                  </div>

                  {/* Category + Coming Soon */}
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] text-muted-foreground hidden sm:block">{item.categoryTitle}</span>
                    {item.comingSoon && (
                      <span className="vee-glass-badge inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-semibold uppercase tracking-wider text-foreground/50">
                        Soon
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
