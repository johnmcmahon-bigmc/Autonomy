import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { cn } from '@/lib/utils';
import type { CanvasVariable } from '@/lib/variableResolver';

interface VariablePickerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  variables: CanvasVariable[];
  rows?: number;
  label?: string;
}

export function VariablePicker({
  value,
  onChange,
  placeholder,
  className,
  variables,
  rows = 3,
  label,
}: VariablePickerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [triggerIndex, setTriggerIndex] = useState(-1);
  const [activeIndex, setActiveIndex] = useState(0);

  const filteredVars = variables.filter(
    (v) =>
      query === '' ||
      v.label.toLowerCase().includes(query.toLowerCase()) ||
      v.token.toLowerCase().includes(query.toLowerCase()) ||
      v.group.toLowerCase().includes(query.toLowerCase())
  );

  const grouped = filteredVars.reduce<Record<string, CanvasVariable[]>>((acc, v) => {
    if (!acc[v.group]) acc[v.group] = [];
    acc[v.group].push(v);
    return acc;
  }, {});

  const insertVariable = useCallback(
    (variable: CanvasVariable) => {
      const ta = textareaRef.current;
      if (!ta || triggerIndex === -1) return;
      const before = value.slice(0, triggerIndex);
      const after = value.slice(ta.selectionStart ?? triggerIndex);
      onChange(before + variable.token + after);
      setPickerOpen(false);
      setQuery('');
      setTimeout(() => {
        ta.focus();
        const pos = triggerIndex + variable.token.length;
        ta.setSelectionRange(pos, pos);
      }, 0);
    },
    [value, triggerIndex, onChange]
  );

  const handleKeyUp = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      const ta = textareaRef.current;
      if (!ta) return;
      const cursor = ta.selectionStart ?? 0;
      const textBefore = value.slice(0, cursor);
      const lastAt = textBefore.lastIndexOf('@');
      const lastHash = textBefore.lastIndexOf('#');
      const lastTrigger = Math.max(lastAt, lastHash);
      if (lastTrigger === -1) { setPickerOpen(false); return; }
      const afterTrigger = textBefore.slice(lastTrigger + 1);
      if (afterTrigger.includes(' ') || afterTrigger.includes('\n')) {
        setPickerOpen(false);
        return;
      }
      setTriggerIndex(lastTrigger);
      setQuery(afterTrigger);
      setActiveIndex(0);
      setPickerOpen(true);
    },
    [value]
  );

  const activeItemRef = useRef<HTMLButtonElement>(null);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (!pickerOpen || filteredVars.length === 0) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex(i => Math.min(i + 1, filteredVars.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex(i => Math.max(i - 1, 0));
      } else if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        insertVariable(filteredVars[activeIndex]);
      } else if (e.key === 'Escape') {
        setPickerOpen(false);
      }
    },
    [pickerOpen, filteredVars, activeIndex, insertVariable]
  );

  useEffect(() => { setActiveIndex(0); }, [query]);

  // Scroll active item into view when navigating with keyboard
  useEffect(() => {
    activeItemRef.current?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  return (
    <div className="relative">
      {label && <p className="text-[10px] font-medium text-foreground mb-1">{label}</p>}
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyUp={handleKeyUp}
        onKeyDown={handleKeyDown}
        onBlur={() => setTimeout(() => setPickerOpen(false), 150)}
        placeholder={placeholder}
        rows={rows}
        className={cn(
          'flex w-full rounded-md border border-input bg-background px-3 py-2 text-xs ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 resize-none font-mono leading-relaxed',
          className
        )}
      />
      {pickerOpen && filteredVars.length > 0 && (
        <div className="absolute bottom-full left-0 right-0 mb-1 bg-popover border border-border rounded-ds-8 shadow-card-lg z-50 max-h-52 overflow-y-auto">
          <div className="px-2.5 py-1.5 border-b border-border/50 bg-muted/30">
            <p className="text-[10px] text-muted-foreground">
              Variables — <kbd className="bg-muted rounded px-0.5">↑↓</kbd> navigate · <kbd className="bg-muted rounded px-0.5">↵</kbd> insert
            </p>
          </div>
          {Object.entries(grouped).map(([group, vars]) => (
            <div key={group}>
              <p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground px-2.5 pt-1.5 pb-0.5">{group}</p>
              {vars.map((v) => {
                const flatIdx = filteredVars.indexOf(v);
                return (
                  <button
                    key={v.token}
                    ref={flatIdx === activeIndex ? activeItemRef : undefined}
                    className={cn(
                      'w-full text-left px-2.5 py-1 text-xs transition-colors flex items-center justify-between gap-2',
                      flatIdx === activeIndex ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/50'
                    )}
                    onMouseDown={(e) => { e.preventDefault(); insertVariable(v); }}
                    onMouseEnter={() => setActiveIndex(flatIdx)}
                  >
                    <span className="text-foreground font-medium truncate">{v.label}</span>
                    <code className="text-[10px] text-muted-foreground bg-muted rounded px-1 shrink-0 max-w-[140px] truncate">
                      {v.token}
                    </code>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
      <p className="text-[10px] text-muted-foreground mt-1">
        Type <code className="bg-muted px-0.5 rounded text-[9px]">@</code> or{' '}
        <code className="bg-muted px-0.5 rounded text-[9px]">#</code> to insert a variable
      </p>
    </div>
  );
}
