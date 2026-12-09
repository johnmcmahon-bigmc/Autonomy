/**
 * TitleTokenInput
 *
 * A plain text input for naming things (e.g. Notion page titles) that supports
 * @ or # to trigger a variable-picker dropdown. Selecting a variable inserts
 * the {{token}} placeholder string at the cursor.
 *
 * Non-technical users see a familiar "@mention" UX; the stored value is a
 * plain string with {{token}} placeholders that the executor already understands.
 */
import { useRef, useState } from 'react';
import type { KeyboardEvent, ChangeEvent } from 'react';
import type { CanvasVariable } from '@/lib/variableResolver';
import { cn } from '@/lib/utils';

interface TitleTokenInputProps {
  value: string;
  onChange: (value: string) => void;
  variables: CanvasVariable[];
  placeholder?: string;
  className?: string;
}

export function TitleTokenInput({
  value,
  onChange,
  variables,
  placeholder,
  className,
}: TitleTokenInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  // Picker state
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [triggerPos, setTriggerPos] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState(0);

  // Filter vars by query (matches label or group)
  const filtered = variables.filter(v =>
    query === ''
      ? true
      : v.label.toLowerCase().includes(query.toLowerCase()) ||
        v.group.toLowerCase().includes(query.toLowerCase()),
  );

  // ── Insert a variable at the trigger position ─────────────────────────────
  function insertVariable(v: CanvasVariable) {
    const input = inputRef.current;
    if (!input) return;

    const cursor = input.selectionStart ?? value.length;
    const before = value.slice(0, triggerPos);   // text before the @ / #
    const after = value.slice(cursor);            // text after current cursor
    const newVal = before + v.token + after;

    onChange(newVal);
    setPickerOpen(false);

    // Move cursor to just after the inserted token
    const newCursor = before.length + v.token.length;
    setTimeout(() => {
      input.focus();
      input.setSelectionRange(newCursor, newCursor);
    }, 0);
  }

  // ── Input change handler ──────────────────────────────────────────────────
  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const newVal = e.target.value;
    const cursor = e.target.selectionStart ?? newVal.length;
    onChange(newVal);

    // Look backwards from cursor for the most recent @ or #
    const textBefore = newVal.slice(0, cursor);
    const lastAt   = textBefore.lastIndexOf('@');
    const lastHash = textBefore.lastIndexOf('#');
    const lastTrigger = Math.max(lastAt, lastHash);

    if (lastTrigger >= 0) {
      // Only treat it as a trigger if immediately preceded by start-of-string or whitespace
      const charBefore = lastTrigger === 0 ? '' : newVal[lastTrigger - 1];
      if (charBefore === '' || charBefore === ' ') {
        const queryText = newVal.slice(lastTrigger + 1, cursor);
        // Space or closing brace terminates the trigger
        if (!queryText.includes(' ') && !queryText.includes('}')) {
          setTriggerPos(lastTrigger);
          setQuery(queryText);
          setSelectedIdx(0);
          setPickerOpen(true);
          return;
        }
      }
    }

    setPickerOpen(false);
  }

  // ── Keyboard navigation inside picker ────────────────────────────────────
  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!pickerOpen || filtered.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx(i => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx(i => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[selectedIdx]) insertVariable(filtered[selectedIdx]);
    } else if (e.key === 'Escape') {
      setPickerOpen(false);
    }
  }

  // ── Render token pills inline for display ────────────────────────────────
  // We keep the raw {{token}} in the input; a subtle highlight hint below shows
  // which tokens are referenced so users know the substitution will happen.
  const referencedTokens = variables.filter(v => value.includes(v.token));

  return (
    <div className="relative">
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onBlur={() => {
          // Delay so mousedown on picker fires first
          setTimeout(() => setPickerOpen(false), 150);
        }}
        placeholder={placeholder}
        className={cn(
          'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm',
          'transition-colors placeholder:text-muted-foreground',
          'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
          pickerOpen && 'ring-1 ring-[#594CE8] border-[#594CE8]/60',
          className,
        )}
      />

      {/* ── Variable picker dropdown ──────────────────────────────────── */}
      {pickerOpen && (
        <div className="absolute left-0 top-full mt-1 z-50 w-full max-h-52 overflow-y-auto rounded-ds-12 border border-border bg-white shadow-[0_4px_20px_rgba(0,0,0,0.12)]">
          {filtered.length === 0 ? (
            <p className="px-3 py-2.5 text-xs text-muted-foreground">No variables match "{query}"</p>
          ) : (
            filtered.map((v, i) => (
              <button
                key={v.token}
                type="button"
                // mousedown fires before blur so the click registers
                onMouseDown={e => { e.preventDefault(); insertVariable(v); }}
                className={cn(
                  'w-full flex items-start gap-2.5 px-3 py-2 text-left transition-colors',
                  'hover:bg-[#594CE8]/5',
                  i === selectedIdx ? 'bg-[#594CE8]/8' : '',
                  i !== 0 && 'border-t border-border/40',
                )}
              >
                {/* Group dot */}
                <span className="mt-1 w-1.5 h-1.5 rounded-full bg-[#594CE8]/50 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground leading-tight truncate">{v.label}</p>
                  <p className="text-[10px] text-muted-foreground truncate mt-0.5">
                    {v.group}
                    {v.description ? ` · ${v.description}` : ''}
                  </p>
                </div>
                <code className="text-[10px] text-[#594CE8]/70 font-mono bg-[#594CE8]/8 rounded px-1.5 py-0.5 shrink-0 max-w-[140px] truncate self-center">
                  {v.token}
                </code>
              </button>
            ))
          )}
          <div className="border-t border-border/40 px-3 py-1.5 flex items-center gap-1.5">
            <span className="text-[10px] text-muted-foreground/60">Type to filter · ↑↓ navigate · ↵ insert · Esc close</span>
          </div>
        </div>
      )}

      {/* ── Inline hint: show which tokens are in the current value ──────── */}
      {referencedTokens.length > 0 && !pickerOpen && (
        <div className="flex flex-wrap gap-1 mt-1.5">
          {referencedTokens.map(v => (
            <span
              key={v.token}
              className="inline-flex items-center gap-1 text-[10px] font-medium text-[#594CE8] bg-[#594CE8]/8 border border-[#594CE8]/20 rounded-full px-2 py-0.5"
            >
              {v.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
