import React from 'react';
import ReactDOM from 'react-dom';
import { getCatalogIcon, type CatalogEntry } from '@/lib/semanticCatalog';
import { cn } from '@/lib/utils';

interface SuggestionPortalProps {
  items: CatalogEntry[];
  selectedIndex: number;
  onSelect: (entry: CatalogEntry) => void;
  onHover: (index: number) => void;
  rect: DOMRect;
  darkMode?: boolean;
  /** When set, shows a contextual header like "HubSpot Sales objects" */
  contextLabel?: string;
  /** Override the noun in the header (default: "objects") */
  contextType?: string;
}

export function SuggestionPortal({
  items,
  selectedIndex,
  onSelect,
  onHover,
  rect,
  darkMode = false,
  contextLabel,
  contextType = 'objects',
}: SuggestionPortalProps) {
  if (!items.length) return null;

  const dropdown = (
    <div
      className={cn(
        "rounded-ds-8 border shadow-card-lg overflow-hidden",
        darkMode
          ? "border-white/15 backdrop-blur-2xl"
          : "bg-popover border-border"
      )}
      style={{
        position: 'fixed',
        top: rect.bottom + 4,
        left: rect.left,
        zIndex: 99999,
        minWidth: 240,
        maxWidth: 340,
        background: darkMode ? 'rgba(20,10,40,0.95)' : undefined,
      }}
    >
      {contextLabel && (
        <div className={cn(
          "px-3 py-1.5 text-[10px] font-semibold tracking-wide uppercase border-b",
          darkMode ? 'text-corp-violet-white/40 border-white/10' : 'text-muted-foreground border-border'
        )}>
          {contextLabel} {contextType}
        </div>
      )}
      {items.map((entry, idx) => {
        const icon = getCatalogIcon(entry);
        const isActive = idx === selectedIndex;
        return (
          <button
            key={entry.id}
            onMouseEnter={() => onHover(idx)}
            onMouseDown={(e) => { e.preventDefault(); onSelect(entry); }}
            className={cn(
              "flex items-center gap-2.5 w-full px-3 py-2 text-left text-sm transition-colors",
              isActive
                ? darkMode ? 'bg-white/10 text-corp-violet-white' : 'bg-accent text-accent-foreground'
                : darkMode ? 'text-corp-violet-white/80 hover:bg-white/5' : 'text-foreground hover:bg-muted'
            )}
          >
            {icon && (
              <img src={icon} alt="" className="h-4 w-4 shrink-0" />
            )}
            <span className="font-medium">{entry.canonicalLabel}</span>
            <span className="ml-auto flex items-center gap-2 text-[10px]">
              <span className={cn(
                "px-1.5 py-0.5 rounded-full",
                darkMode ? 'bg-white/10 text-corp-violet-white/50' : 'bg-muted text-muted-foreground'
              )}>
                {entry.type}
              </span>
              {isActive && (
                <kbd className={cn(
                  "px-1.5 py-0.5 rounded font-mono text-[10px]",
                  darkMode
                    ? 'bg-white/15 text-corp-violet-white/60 border border-white/20'
                    : 'bg-muted text-muted-foreground border border-border'
                )}>
                  ⇥ Tab
                </kbd>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );

  return ReactDOM.createPortal(dropdown, document.body);
}
