import React, { useState, useRef, useEffect, useCallback, useMemo, forwardRef, useImperativeHandle } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { VeePill } from './semantic/VeePillNode';
import { searchCatalog, searchObjectsForSystems, searchStatusesForSystemObject, getCatalogIcon, getActiveCatalog, type CatalogEntry } from '@/lib/semanticCatalog';
import { parseSemanticEntities, type ParseResult } from '@/lib/semanticParser';
import { DetectedPlanPreview } from './DetectedPlanPreview';
import { SuggestionPortal } from './semantic/SuggestionPortal';
import { cn } from '@/lib/utils';

interface SemanticComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
  className?: string;
  darkMode?: boolean;
  rows?: number;
  maxHeight?: number;
  showPlanPreview?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
}

/** Imperative handle for the parent to force-clear or focus the editor. The
 *  parent uses this in send-message handlers so a follow-up turn always
 *  empties the input even if the React state path raced with the editor's
 *  disabled flip. */
export interface SemanticComposerHandle {
  clear: () => void;
  focus: () => void;
}

export const SemanticComposer = forwardRef<SemanticComposerHandle, SemanticComposerProps>(function SemanticComposer({
  value,
  onChange,
  onSubmit,
  placeholder = '',
  className,
  darkMode = false,
  rows = 3,
  maxHeight = 160,
  showPlanPreview = true,
  disabled = false,
  autoFocus = false,
}, ref) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [suggestions, setSuggestions] = useState<CatalogEntry[]>([]);
  const [suggestionContext, setSuggestionContext] = useState<string | null>(null);
  const [suggestionContextType, setSuggestionContextType] = useState<string>('objects');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [suggestionRect, setSuggestionRect] = useState<DOMRect | null>(null);
  const [parseResult, setParseResult] = useState<ParseResult>({
    spans: [], planHints: { trigger: [], data: [], intelligence: [], asset: [], logic: [], system_update: [], delivery: [] }
  });
  const parseTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const suppressUpdateRef = useRef(false);

  const editorClassName = useMemo(
    () =>
      cn(
        'ProseMirror semantic-composer-editor outline-none w-full text-sm',
        darkMode ? 'text-corp-violet-white caret-white' : 'text-foreground caret-foreground',
      ),
    [darkMode],
  );

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        // Disable block-level features - we want inline only
        heading: false,
        blockquote: false,
        codeBlock: false,
        bulletList: false,
        orderedList: false,
        listItem: false,
        horizontalRule: false,
        hardBreak: { keepMarks: true },
      }),
      VeePill,
      Placeholder.configure({ placeholder }),
    ],
    content: value ? `<p>${value}</p>` : '',
    editable: !disabled,
    editorProps: {
      attributes: {
        class: editorClassName,
        style: `line-height: 2.0; min-height: ${rows * 2.0}em; max-height: ${maxHeight}px; overflow-y: auto; display: flex; align-items: center;`,
      },
      handleKeyDown: (_view, event) => {
        if (suggestions.length > 0) {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setSelectedIdx(i => Math.min(i + 1, suggestions.length - 1));
            return true;
          }
          if (event.key === 'ArrowUp') {
            event.preventDefault();
            setSelectedIdx(i => Math.max(i - 1, 0));
            return true;
          }
          if (event.key === 'Tab' || event.key === 'Enter') {
            event.preventDefault();
            insertSuggestion(suggestions[selectedIdx]);
            return true;
          }
          if (event.key === 'Escape') {
            event.preventDefault();
            setSuggestions([]);
            return true;
          }
        }
        if (event.key === 'Enter' && !event.shiftKey) {
          event.preventDefault();
          onSubmit?.();
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor }) => {
      if (suppressUpdateRef.current) return;
      // Serialize: extract plain text from editor
      const text = serializeToPlainText(editor);
      onChange(text);
    },
  });

  // ── Sync external `value` into the editor ─────────────────────────────────
  //
  // CRITICAL: this effect is declared BEFORE the disabled/visual effect below
  // so React runs it first when the parent flips both props in the same
  // render (e.g. on submit: setInput('') AND setIsLoading(true)). Running
  // the value-sync first means the doc is cleared while the editor is still
  // editable — ProseMirror will silently drop view transactions on a
  // non-editable editor in some build paths, which manifested as the
  // just-sent message lingering in the input.
  //
  // Empty-value path is unconditional: do NOT compare to currentText. The
  // serializeToPlainText helper returned stale data when the editor had
  // just gone non-editable, so the "is it different?" guard short-circuited
  // when it shouldn't. Always force a fresh empty paragraph + emitUpdate=true
  // so ProseMirror flushes the view regardless of editable state.
  useEffect(() => {
    if (!editor) return;
    if (!value) {
      suppressUpdateRef.current = true;
      editor.commands.setContent('<p></p>', { emitUpdate: true });
      queueMicrotask(() => { suppressUpdateRef.current = false; });
      return;
    }
    const currentText = serializeToPlainText(editor);
    if (currentText === value) return;
    suppressUpdateRef.current = true;
    editor.commands.setContent(`<p>${escapeHtml(value)}</p>`, { emitUpdate: true });
    queueMicrotask(() => { suppressUpdateRef.current = false; });
  }, [value, editor]);

  // Keep editor visual mode in sync (dark/light + sizing). Runs AFTER the
  // value-sync effect above so disabled flips happen on an already-cleared
  // doc.
  useEffect(() => {
    if (!editor) return;

    editor.setEditable(!disabled);

    const editorEl = editor.view.dom as HTMLElement;
    editorEl.className = editorClassName;
    editorEl.style.lineHeight = '2.0';
    editorEl.style.minHeight = `${rows * 2.0}em`;
    editorEl.style.maxHeight = `${maxHeight}px`;
    editorEl.style.overflowY = 'auto';

    if (darkMode) {
      editorEl.style.color = 'white';
      (editorEl.style as any).webkitTextFillColor = 'white';
    } else {
      editorEl.style.color = '';
      (editorEl.style as any).webkitTextFillColor = '';
    }
  }, [editor, editorClassName, disabled, rows, maxHeight, darkMode]);

  // Auto-focus the editor when requested
  useEffect(() => {
    if (autoFocus && editor && !editor.isDestroyed) {
      // Small delay to ensure DOM is ready
      const timer = setTimeout(() => {
        editor.commands.focus('end');
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [autoFocus, editor]);

  // Imperative escape hatch — the parent's send handler calls .clear() right
  // after setInput('') so we don't depend solely on the React state path.
  useImperativeHandle(ref, () => ({
    clear: () => {
      if (!editor || editor.isDestroyed) return;
      suppressUpdateRef.current = true;
      editor.commands.setContent('<p></p>', { emitUpdate: true });
      queueMicrotask(() => { suppressUpdateRef.current = false; });
    },
    focus: () => {
      if (!editor || editor.isDestroyed) return;
      editor.commands.focus('end');
    },
  }), [editor]);

  // Debounced parsing for plan hints
  useEffect(() => {
    if (parseTimerRef.current) clearTimeout(parseTimerRef.current);
    parseTimerRef.current = setTimeout(() => {
      setParseResult(parseSemanticEntities(value));
    }, 60);
    return () => { if (parseTimerRef.current) clearTimeout(parseTimerRef.current); };
  }, [value]);

  // Check for suggestions on text change
  useEffect(() => {
    if (!editor) return;

    const checkSuggestions = () => {
      const { state } = editor;
      const { from } = state.selection;
      const textBefore = state.doc.textBetween(0, from, ' ', ' ');
      const match = textBefore.match(/(\S+)$/);

      // Collect system and object pill IDs already inserted in the editor
      const insertedSystemIds: string[] = [];
      const insertedSystemLabels: string[] = [];
      const insertedObjectIds: string[] = [];
      const insertedObjectLabels: string[] = [];
      state.doc.descendants((node: any) => {
        if (node.type.name === 'veePill') {
          if (node.attrs.semanticType === 'system') {
            insertedSystemIds.push(node.attrs.entityId);
            insertedSystemLabels.push(node.attrs.label);
          } else if (node.attrs.semanticType === 'object') {
            insertedObjectIds.push(node.attrs.entityId);
            insertedObjectLabels.push(node.attrs.label);
          }
        }
      });

      // ── 1. "/" or "@" trigger — show all available systems ──
      // `@` is supported as an alias to match the Slack-style mention UX the
      // Ask-a-Question PRD calls for. The two prefixes behave identically.
      const isSystemTrigger = (s: string) => s === '/' || s === '@';
      if (match && isSystemTrigger(match[1])) {
        const allSystems = getActiveCatalog().filter(e => e.type === 'system').slice(0, 8);
        setSuggestions(allSystems);
        setSuggestionContext(null);
        setSuggestionContextType('objects');
        setSelectedIdx(0);
        const coords = editor.view.coordsAtPos(from);
        setSuggestionRect(new DOMRect(coords.left, coords.bottom, 0, 0));
        return;
      }

      // ── 2. "/query" or "@query" — filter systems by partial match ──
      if (match && (match[1].startsWith('/') || match[1].startsWith('@')) && match[1].length >= 2) {
        const query = match[1].slice(1);
        const systemResults = getActiveCatalog()
          .filter(e => e.type === 'system')
          .filter(e => e.aliases.some(a => a.startsWith(query.toLowerCase()) || a.includes(query.toLowerCase())))
          .sort((a, b) => b.priority - a.priority)
          .slice(0, 8);
        if (systemResults.length > 0) {
          setSuggestions(systemResults);
          setSuggestionContext(null);
          setSuggestionContextType('objects');
          setSelectedIdx(0);
          const coords = editor.view.coordsAtPos(from);
          setSuggestionRect(new DOMRect(coords.left, coords.bottom, 0, 0));
          return;
        }
      }

      if (match && match[1].length >= 1) {
        // ── 3. System + object present — offer scoped statuses ──
        if (insertedSystemIds.length > 0 && insertedObjectIds.length > 0) {
          const statusResults = searchStatusesForSystemObject(insertedSystemIds, insertedObjectIds, match[1]);
          if (statusResults.length > 0) {
            const contextLabel = insertedObjectLabels.length === 1
              ? `${insertedSystemLabels[0]} ${insertedObjectLabels[0]}`
              : `${insertedSystemLabels[0]}`;
            setSuggestions(statusResults);
            setSuggestionContext(contextLabel);
            setSuggestionContextType('statuses');
            setSelectedIdx(0);
            const coords = editor.view.coordsAtPos(from);
            setSuggestionRect(new DOMRect(coords.left, coords.bottom, 0, 0));
            return;
          }
        }

        // ── 4. System present — offer contextual objects ──
        if (insertedSystemIds.length > 0) {
          const objectResults = searchObjectsForSystems(insertedSystemIds, match[1]);
          if (objectResults.length > 0) {
            const contextLabel = insertedSystemLabels.length === 1
              ? insertedSystemLabels[0]
              : `${insertedSystemLabels.slice(0, 2).join(' & ')}`;
            setSuggestions(objectResults);
            setSuggestionContext(contextLabel);
            setSuggestionContextType('objects');
            setSelectedIdx(0);
            const coords = editor.view.coordsAtPos(from);
            setSuggestionRect(new DOMRect(coords.left, coords.bottom, 0, 0));
            return;
          }
        }

        // ── 5. Fallback — global catalog search ──
        if (match[1].length >= 2) {
          const results = searchCatalog(match[1]).slice(0, 6);
          if (results.length > 0) {
            setSuggestions(results);
            setSuggestionContext(null);
            setSuggestionContextType('objects');
            setSelectedIdx(0);
            const coords = editor.view.coordsAtPos(from);
            setSuggestionRect(new DOMRect(coords.left, coords.bottom, 0, 0));
            return;
          }
        }
      }
      setSuggestions([]);
      setSuggestionContext(null);
    };

    // Listen to selection and doc updates
    editor.on('selectionUpdate', checkSuggestions);
    editor.on('update', checkSuggestions);
    return () => {
      editor.off('selectionUpdate', checkSuggestions);
      editor.off('update', checkSuggestions);
    };
  }, [editor]);

  const insertSuggestion = useCallback((entry: CatalogEntry) => {
    if (!editor) return;
    const { state } = editor;
    const { from } = state.selection;
    const textBefore = state.doc.textBetween(0, from, ' ', ' ');
    const match = textBefore.match(/(\S+)$/);
    if (!match) return;

    const wordStart = from - match[1].length;
    const icon = getCatalogIcon(entry);

    // Preserve the user's typed form when it exactly matches one of the entry's
    // aliases (e.g. typing "Deal" + Tab pills as "Deal", typing "Deals" pills as
    // "Deals"). Strip a leading "/" or "@" trigger before matching. Falls back
    // to the canonical label when the user is completing from a prefix.
    const typed = match[1];
    const stripped = typed.startsWith('/') || typed.startsWith('@') ? typed.slice(1) : typed;
    const strippedLower = stripped.toLowerCase();
    const label = entry.aliases.includes(strippedLower) ? stripped : entry.canonicalLabel;

    editor.chain().focus()
      .deleteRange({ from: wordStart, to: from })
      .insertContent([
        {
          type: 'veePill',
          attrs: {
            entityId: entry.id,
            label,
            semanticType: entry.type,
            icon,
          },
        },
        { type: 'text', text: ' ' },
      ])
      .run();

    setSuggestions([]);
  }, [editor]);

  const hasHints = Object.values(parseResult.planHints).some(arr => arr.length > 0);

  return (
    <div ref={containerRef} className={cn("relative w-full", darkMode && "semantic-composer-dark", className)}>
      <EditorContent
        editor={editor}
        className="w-full"
      />

      {/* Portal-based suggestion dropdown */}
      {suggestions.length > 0 && suggestionRect && (
        <SuggestionPortal
          items={suggestions}
          selectedIndex={selectedIdx}
          onSelect={insertSuggestion}
          onHover={setSelectedIdx}
          rect={suggestionRect}
          darkMode={darkMode}
          contextLabel={suggestionContext ?? undefined}
          contextType={suggestionContextType}
        />
      )}

      {/* Detected plan preview */}
      {showPlanPreview && hasHints && (
        <DetectedPlanPreview hints={parseResult.planHints} darkMode={darkMode} />
      )}
    </div>
  );
});

function serializeToPlainText(editor: any): string {
  // Walk through nodes, replacing veePill with their label
  const doc = editor.state.doc;
  let text = '';
  doc.descendants((node: any) => {
    if (node.type.name === 'veePill') {
      text += node.attrs.label;
      return false;
    }
    if (node.isText) {
      text += node.text;
    }
    if (node.type.name === 'paragraph' && text.length > 0 && !text.endsWith('\n')) {
      text += '\n';
    }
    return true;
  });
  return text.trim();
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
