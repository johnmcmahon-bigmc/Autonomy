import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import type { CanvasVariable } from '@/lib/variableResolver';
import type { Segment, PillSegment } from '@/types/thinkNode';
import { cn } from '@/lib/utils';

export interface ThinkPillEditorProps {
  segments: Segment[];
  onChange: (segments: Segment[]) => void;
  variables: CanvasVariable[];
  placeholder?: string;
  rows?: number;
  className?: string;
  /** Pass node.id to force full DOM reset when the active node changes */
  resetKey?: string;
  /** When true, the default "Type @ or # to insert a variable" footer hint is
   *  not rendered. Useful when the consuming modal shows its own hint text. */
  hideHint?: boolean;
}

// ── Static class strings (must live in source for Tailwind JIT) ────────────────
const PILL_CLASS =
  'pill-token inline-flex items-center gap-1 pl-1.5 pr-0.5 py-0.5 rounded-full bg-[#594CE8]/10 border border-[#594CE8]/30 text-[#594CE8] text-[12px] font-medium mx-0.5 align-middle cursor-default select-none whitespace-nowrap';
const PILL_X_CLASS =
  'ml-0.5 p-0.5 rounded-full hover:bg-[#594CE8]/20 transition-colors inline-flex items-center justify-center leading-none text-[13px]';
// Hairline divider rendered between two adjacent pills (no text segment in
// between). Gives the brief visible separation when the user has stacked
// multiple references with nothing connecting them. Self-healing — if the
// user deletes the divider, the next render re-inserts it based on adjacency.
const PILL_DIVIDER_HTML =
  '<hr class="pill-divider my-1.5 border-0 border-t border-border/50" contenteditable="false" />';

// ── HTML helpers ───────────────────────────────────────────────────────────────

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function segmentsToHTML(segs: Segment[]): string {
  const parts: string[] = [];
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    if (seg.type === 'text') {
      parts.push(escapeHtml(seg.value));
      continue;
    }
    // Pill — if the previous segment was also a pill, insert a hairline
    // divider so adjacent references read as separate items rather than
    // running together.
    const prev = segs[i - 1];
    if (prev?.type === 'pill') {
      parts.push(PILL_DIVIDER_HTML);
    }
    const p = seg as PillSegment;
    const id = escapeHtml(p.variableId);
    const label = escapeHtml(p.label);
    const title = escapeHtml(p.resolvedPath);
    parts.push(
      `<span contenteditable="false" data-pill-id="${id}" class="${PILL_CLASS}" title="${title}">` +
      `${label}` +
      `<button type="button" data-remove-pill="${id}" class="${PILL_X_CLASS}" aria-label="Remove ${label}">×</button>` +
      `</span>`
    );
  }
  return parts.join('');
}

// ── DOM → Segment[] ────────────────────────────────────────────────────────────

function domToSegments(el: HTMLDivElement, knownPills: PillSegment[]): Segment[] {
  const segs: Segment[] = [];

  function appendText(text: string) {
    if (!text) return;
    const last = segs[segs.length - 1];
    if (last?.type === 'text') {
      (last as { type: 'text'; value: string }).value += text;
    } else {
      segs.push({ type: 'text', value: text });
    }
  }

  function walk(node: Node) {
    if (node.nodeType === Node.TEXT_NODE) {
      appendText(node.textContent ?? '');
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const elem = node as HTMLElement;
      if (elem.dataset.pillId && elem.getAttribute('contenteditable') === 'false') {
        const pill = knownPills.find(p => p.variableId === elem.dataset.pillId);
        if (pill) segs.push(pill);
      } else if (elem.tagName === 'BR') {
        appendText('\n');
      } else {
        // Block elements (div inserted by browser Enter) → newline before content
        if (elem.tagName === 'DIV' && segs.length > 0) appendText('\n');
        for (const child of Array.from(elem.childNodes)) walk(child);
      }
    }
  }

  for (const child of Array.from(el.childNodes)) walk(child);

  return segs.filter(s => s.type === 'pill' || (s.type === 'text' && (s as { value: string }).value !== ''));
}

// ── Cursor helpers ─────────────────────────────────────────────────────────────

function saveCursorOffset(el: HTMLDivElement): number {
  const sel = window.getSelection();
  if (!sel?.rangeCount) return 0;
  const range = sel.getRangeAt(0);
  const preRange = document.createRange();
  try {
    preRange.selectNodeContents(el);
    preRange.setEnd(range.startContainer, range.startOffset);
  } catch {
    return 0;
  }
  return preRange.toString().length;
}

function restoreCursorOffset(el: HTMLDivElement, offset: number): void {
  const sel = window.getSelection();
  if (!sel) return;
  let remaining = offset;
  let restored = false;

  function walk(node: Node): boolean {
    if (node.nodeType === Node.TEXT_NODE) {
      const len = node.textContent?.length ?? 0;
      if (remaining <= len) {
        const range = document.createRange();
        range.setStart(node, remaining);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
        restored = true;
        return true;
      }
      remaining -= len;
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const elem = node as HTMLElement;
      // Don't traverse pill interiors — they're contenteditable=false
      if (elem.getAttribute('contenteditable') === 'false') return false;
      for (const child of Array.from(node.childNodes)) {
        if (walk(child)) return true;
      }
    }
    return false;
  }

  for (const child of Array.from(el.childNodes)) {
    if (walk(child)) break;
  }
  if (!restored) setCursorToEnd(el);
}

function setCursorToEnd(el: HTMLDivElement): void {
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);
}

// ── @ trigger detection ────────────────────────────────────────────────────────

function detectTrigger(el: HTMLDivElement): { triggerOffset: number; query: string } | null {
  const sel = window.getSelection();
  if (!sel?.rangeCount || !sel.getRangeAt(0).collapsed) return null;
  try {
    const range = sel.getRangeAt(0);
    const preRange = document.createRange();
    preRange.selectNodeContents(el);
    preRange.setEnd(range.startContainer, range.startOffset);
    const textBefore = preRange.toString();
    const lastAt = textBefore.lastIndexOf('@');
    const lastHash = textBefore.lastIndexOf('#');
    const lastTrigger = Math.max(lastAt, lastHash);
    if (lastTrigger < 0) return null;
    const afterTrigger = textBefore.slice(lastTrigger + 1);
    if (afterTrigger.includes(' ') || afterTrigger.includes('\n')) return null;
    return { triggerOffset: lastTrigger, query: afterTrigger };
  } catch {
    return null;
  }
}

// ── Component ──────────────────────────────────────────────────────────────────

export function ThinkPillEditor({
  segments,
  onChange,
  variables,
  placeholder,
  rows = 4,
  className,
  resetKey,
  hideHint,
}: ThinkPillEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const lastPillIdsRef = useRef<string | null>(null); // null = not yet initialised

  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [triggerAbsOffset, setTriggerAbsOffset] = useState(-1);
  const [activePickerIdx, setActivePickerIdx] = useState(0);
  const [focused, setFocused] = useState(false);
  const activePickerItemRef = useRef<HTMLButtonElement>(null);

  const pillSegments = segments.filter((s): s is PillSegment => s.type === 'pill');
  const pillIds = pillSegments.map(p => p.variableId).join('\u0000');

  // ── (Re)initialise DOM on mount or when the active node changes ────────────
  useLayoutEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    el.innerHTML = segmentsToHTML(segments);
    lastPillIdsRef.current = pillIds;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  // ── Sync DOM when segments change externally (pill insert/remove or node switch) ─
  useLayoutEffect(() => {
    const el = editorRef.current;
    if (!el || lastPillIdsRef.current === null) return; // not yet initialised

    const pillsChanged = pillIds !== lastPillIdsRef.current;
    // If the editor is focused and only text changed, the DOM is already up-to-date
    // (the user just typed it). Only rebuild if pills changed OR editor is unfocused.
    const isEditorFocused = document.activeElement === el;
    if (!pillsChanged && isEditorFocused) return;

    lastPillIdsRef.current = pillIds;
    const offset = isEditorFocused ? saveCursorOffset(el) : 0;
    el.innerHTML = segmentsToHTML(segments);
    if (isEditorFocused) {
      restoreCursorOffset(el, offset);
      el.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pillIds, segments]);

  // ── Picker filtering ───────────────────────────────────────────────────────
  const filteredVars = variables.filter(
    v =>
      query === '' ||
      v.label.toLowerCase().includes(query.toLowerCase()) ||
      v.group.toLowerCase().includes(query.toLowerCase()),
  );
  const grouped = filteredVars.reduce<Record<string, CanvasVariable[]>>((acc, v) => {
    if (!acc[v.group]) acc[v.group] = [];
    acc[v.group].push(v);
    return acc;
  }, {});

  // Reset active picker index when query changes
  useLayoutEffect(() => { setActivePickerIdx(0); }, [query]);

  // Scroll active item into view when navigating with keyboard
  useEffect(() => {
    activePickerItemRef.current?.scrollIntoView({ block: 'nearest' });
  }, [activePickerIdx]);

  // ── Insert pill from picker ────────────────────────────────────────────────
  const insertPill = useCallback(
    (variable: CanvasVariable) => {
      const el = editorRef.current;
      if (!el || triggerAbsOffset < 0) return;
      const sel = window.getSelection();
      if (!sel?.rangeCount) return;

      // Locate the @ character in the DOM (at triggerAbsOffset)
      let rem = triggerAbsOffset;
      let startNode: Node | null = null;
      let startNodeOff = 0;

      function findStart(node: Node): boolean {
        if (node.nodeType === Node.TEXT_NODE) {
          const len = node.textContent?.length ?? 0;
          if (rem <= len) { startNode = node; startNodeOff = rem; return true; }
          rem -= len;
        } else if (
          node.nodeType === Node.ELEMENT_NODE &&
          (node as HTMLElement).getAttribute('contenteditable') !== 'false'
        ) {
          for (const child of Array.from(node.childNodes)) { if (findStart(child)) return true; }
        }
        return false;
      }
      for (const child of Array.from(el.childNodes)) { if (findStart(child)) break; }
      if (!startNode) return;

      // Delete @query text
      const deleteRange = document.createRange();
      deleteRange.setStart(startNode, startNodeOff);
      const cursorRange = sel.getRangeAt(0);
      deleteRange.setEnd(cursorRange.startContainer, cursorRange.startOffset);
      deleteRange.deleteContents();

      // Build pill DOM element
      const pillId = variable.token.replace(/^\{\{/, '').replace(/\}\}$/, '');
      const pillSpan = document.createElement('span');
      pillSpan.contentEditable = 'false';
      pillSpan.setAttribute('data-pill-id', pillId);
      pillSpan.className = PILL_CLASS;
      pillSpan.title = variable.token;

      const labelSpan = document.createElement('span');
      labelSpan.textContent = variable.label;
      pillSpan.appendChild(labelSpan);

      const xBtn = document.createElement('button');
      xBtn.type = 'button';
      xBtn.setAttribute('data-remove-pill', pillId);
      xBtn.className = PILL_X_CLASS;
      xBtn.setAttribute('aria-label', `Remove ${variable.label}`);
      xBtn.textContent = '×';
      pillSpan.appendChild(xBtn);

      // Insert at cursor, ensure there's a text node after for cursor positioning
      const insertRange = sel.getRangeAt(0);
      insertRange.insertNode(pillSpan);

      let afterNode = pillSpan.nextSibling;
      if (!afterNode || afterNode.nodeType !== Node.TEXT_NODE) {
        const textNode = document.createTextNode('');
        pillSpan.parentNode!.insertBefore(textNode, pillSpan.nextSibling);
        afterNode = textNode;
      }
      const afterRange = document.createRange();
      afterRange.setStart(afterNode, 0);
      afterRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(afterRange);

      // Build updated segments from current DOM
      const newPill: PillSegment = {
        type: 'pill',
        variableId: pillId,
        label: variable.label,
        sourceGroup: variable.group,
        sourceIconKey: variable.group,
        resolvedPath: variable.token,
      };
      const allPills = [...pillSegments, newPill];
      const newSegs = domToSegments(el, allPills);
      // Update the pill IDs ref immediately so the sync useLayoutEffect skips
      lastPillIdsRef.current = allPills.map(p => p.variableId).join('\u0000');
      onChange(newSegs.length > 0 ? newSegs : [{ type: 'text', value: '' }]);

      setPickerOpen(false);
      setQuery('');
      setTriggerAbsOffset(-1);
    },
    [triggerAbsOffset, pillSegments, onChange],
  );

  // ── Input handler ──────────────────────────────────────────────────────────
  const handleInput = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const newSegs = domToSegments(el, pillSegments);
    onChange(newSegs.length > 0 ? newSegs : [{ type: 'text', value: '' }]);

    const triggerInfo = detectTrigger(el);
    if (triggerInfo) {
      setTriggerAbsOffset(triggerInfo.triggerOffset);
      setQuery(triggerInfo.query);
      setPickerOpen(true);
    } else {
      setPickerOpen(false);
      setQuery('');
      setTriggerAbsOffset(-1);
    }
  }, [pillSegments, onChange]);

  // ── Event delegation: pill × button ───────────────────────────────────────
  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const btn = (e.target as HTMLElement).closest?.('[data-remove-pill]') as HTMLElement | null;
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      const pillId = btn.dataset.removePill!;
      const newSegs = segments.filter(
        s => !(s.type === 'pill' && (s as PillSegment).variableId === pillId),
      );
      onChange(newSegs.length > 0 ? newSegs : [{ type: 'text', value: '' }]);
    },
    [segments, onChange],
  );

  // ── KeyDown: picker navigation + Paste normalisation ──────────────────────
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (pickerOpen && filteredVars.length > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setActivePickerIdx(i => Math.min(i + 1, filteredVars.length - 1));
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setActivePickerIdx(i => Math.max(i - 1, 0));
          return;
        }
        if (e.key === 'Enter' || e.key === 'Tab') {
          e.preventDefault();
          insertPill(filteredVars[activePickerIdx]);
          return;
        }
        if (e.key === 'Escape') {
          setPickerOpen(false);
          return;
        }
      }
    },
    [pickerOpen, filteredVars, activePickerIdx, insertPill],
  );

  // Normalise pastes to plain text
  const handlePaste = useCallback((e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, text);
  }, []);

  const isEmpty =
    segments.length === 0 ||
    (segments.length === 1 && segments[0].type === 'text' && (segments[0] as { value: string }).value === '');

  const LINE_HEIGHT = 20;
  const PADDING = 20;
  const minHeight = rows * LINE_HEIGHT + PADDING;

  // Compute portal position anchored above the editor
  const editorRect = editorRef.current?.getBoundingClientRect();

  const pickerDropdown = pickerOpen && filteredVars.length > 0 && editorRect
    ? ReactDOM.createPortal(
        <div
          className="bg-popover border border-border rounded-ds-12 shadow-card-lg max-h-52 overflow-y-auto"
          style={{
            position: 'fixed',
            bottom: window.innerHeight - editorRect.top + 4,
            left: editorRect.left,
            width: editorRect.width,
            zIndex: 99999,
          }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <div className="px-2.5 py-1.5 border-b border-border/50 bg-muted/30">
            <p className="text-[10px] text-muted-foreground">
              Variables —{' '}
              <kbd className="bg-muted rounded px-0.5">↑↓</kbd> navigate ·{' '}
              <kbd className="bg-muted rounded px-0.5">↵</kbd> insert
            </p>
          </div>
          {Object.entries(grouped).map(([group, vars]) => (
            <div key={group}>
              <p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground px-2.5 pt-1.5 pb-0.5">
                {group}
              </p>
              {vars.map(v => {
                const flatIdx = filteredVars.indexOf(v);
                return (
                  <button
                    key={v.token}
                    ref={flatIdx === activePickerIdx ? activePickerItemRef : undefined}
                    className={cn(
                      'w-full text-left px-2.5 py-1 text-xs transition-colors flex items-center justify-between gap-2',
                      flatIdx === activePickerIdx
                        ? 'bg-accent text-accent-foreground'
                        : 'hover:bg-accent/50',
                    )}
                    onMouseDown={e => { e.preventDefault(); insertPill(v); }}
                    onMouseEnter={() => setActivePickerIdx(flatIdx)}
                  >
                    <span className="flex flex-col min-w-0">
                      <span className="font-medium truncate text-foreground">{v.label}</span>
                      {v.description && (
                        <span className="text-[10px] text-muted-foreground truncate">{v.description}</span>
                      )}
                    </span>
                    <code className="text-[10px] text-muted-foreground bg-muted rounded px-1 shrink-0 max-w-[120px] truncate">
                      {v.token}
                    </code>
                  </button>
                );
              })}
            </div>
          ))}
        </div>,
        document.body,
      )
    : null;

  return (
    <div className={cn('relative', className)}>
      <div className="relative">
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={handleInput}
          onKeyDown={handleKeyDown}
          onClick={handleClick}
          onPaste={handlePaste}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            setTimeout(() => setPickerOpen(false), 150);
          }}
          spellCheck={false}
          className="w-full rounded-ds-12 border border-input bg-background px-3 py-2.5 text-[12px] leading-6 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-0 break-words overflow-y-auto"
          style={{ minHeight, maxHeight: minHeight * 3 }}
        />
        {isEmpty && !focused && placeholder && (
          <p className="absolute inset-0 px-3 py-2.5 text-[12px] text-muted-foreground pointer-events-none select-none leading-6">
            {placeholder}
          </p>
        )}
      </div>

      {pickerDropdown}

      {!hideHint && (
        <p className="text-[10px] text-muted-foreground mt-1.5">
          Type <code className="bg-muted px-0.5 rounded text-[9px]">@</code> or{' '}
          <code className="bg-muted px-0.5 rounded text-[9px]">#</code> to insert a variable
        </p>
      )}
    </div>
  );
}
