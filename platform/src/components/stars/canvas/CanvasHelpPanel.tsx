import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { HelpCircleViolet } from '@/components/icons/HelpCircleViolet';

/**
 * CanvasHelpPanel — discoverable controls reference for the Visual Agent
 * Canvas. Opens from the floating "?" button (bottom-right of the canvas)
 * or via the `?` keyboard shortcut. Visual language matches the Liquid
 * Glass system used by CanvasContextMenu.
 */

interface CanvasHelpPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type Row = {
  label: string;
  /** Either a list of <kbd> strings or free-form description for mouse gestures */
  keys?: string[];
  /** Free-form right-hand description (e.g. "Right-click + drag") */
  gesture?: string;
};

type Group = {
  title: string;
  rows: Row[];
};

const GROUPS: Group[] = [
  {
    title: 'Navigation',
    rows: [
      { label: 'Pan canvas', gesture: 'Right-click + drag, or middle-mouse drag' },
      { label: 'Zoom', gesture: 'Pinch trackpad, Ctrl/⌘ + scroll, or +/− toolbar' },
      { label: 'Fit to view', keys: ['F'] },
      { label: 'Reset zoom', keys: ['0'] },
      { label: 'Mini-map', gesture: 'Click any region to jump' },
    ],
  },
  {
    title: 'Adding nodes',
    rows: [
      { label: 'Open quick-add menu', keys: ['/'] },
      { label: 'Quick-add at cursor', gesture: 'Double-click empty canvas' },
      { label: 'Add by category', gesture: 'Click an icon in the left toolbar' },
      { label: 'Browse all node types', gesture: 'Toolbar search icon' },
      { label: 'Add via context menu', gesture: 'Right-click empty canvas → Add Node' },
    ],
  },
  {
    title: 'Selecting & editing',
    rows: [
      { label: 'Select node', gesture: 'Click' },
      { label: 'Multi-select', gesture: 'Shift + click, or drag a selection box' },
      { label: 'Select all', keys: ['Ctrl/⌘', 'A'] },
      { label: 'Open node config', gesture: 'Double-click a node' },
      { label: 'Node actions', gesture: 'Right-click a node → Duplicate / Copy / Delete' },
      { label: 'Multi-node actions', gesture: 'Right-click selection → Group / Duplicate / Delete' },
    ],
  },
  {
    title: 'Keyboard shortcuts',
    rows: [
      { label: 'Copy', keys: ['Ctrl/⌘', 'C'] },
      { label: 'Paste', keys: ['Ctrl/⌘', 'V'] },
      { label: 'Duplicate selected', keys: ['Ctrl/⌘', 'D'] },
      { label: 'Delete', keys: ['Del'] },
      { label: 'Undo', keys: ['Ctrl/⌘', 'Z'] },
      { label: 'Redo', keys: ['Ctrl/⌘', 'Shift', 'Z'] },
      { label: 'Group into Routine', keys: ['Ctrl/⌘', 'G'] },
      { label: 'Quick-add', keys: ['/'] },
      { label: 'Fit view', keys: ['F'] },
      { label: 'Reset zoom', keys: ['0'] },
      { label: 'Toggle this panel', keys: ['?'] },
      { label: 'Close menus / cancel', keys: ['Esc'] },
    ],
  },
];

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center justify-center min-w-[20px] h-[20px] bg-[#F5F3FF] border border-[#E1DBFF] text-[#46446C] text-[10px] font-mono px-1.5 rounded-md shadow-[0_1px_0_rgba(0,0,0,0.04)]">
      {children}
    </span>
  );
}

export function CanvasHelpPanel({ open, onOpenChange }: CanvasHelpPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onOpenChange]);

  // Click-outside to close
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as HTMLElement)) {
        onOpenChange(false);
      }
    };
    // Defer one tick so the opening click doesn't immediately close it
    const t = setTimeout(() => window.addEventListener('pointerdown', onPointerDown), 0);
    return () => {
      clearTimeout(t);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open, onOpenChange]);

  return (
    <>
      {/* Floating launcher — bottom-right, above the MiniMap */}
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-label="Canvas controls and shortcuts"
        title="Canvas controls and shortcuts (?)"
        className="absolute bottom-4 right-4 z-40 h-10 w-10 rounded-full bg-white/90 backdrop-blur-2xl border border-[#E1DBFF]/80 shadow-[0_8px_24px_rgba(89,76,232,0.18)] flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
      >
        <HelpCircleViolet width={22} height={22} />
      </button>

      {open && (
        <div
          ref={panelRef}
          className="absolute bottom-16 right-4 z-50 w-[380px] max-h-[70vh] rounded-ds-12 border border-[#E1DBFF]/80 bg-white/92 backdrop-blur-2xl shadow-[0_16px_48px_rgba(0,0,0,0.18)] overflow-hidden flex flex-col animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-2"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#E1DBFF]/60">
            <div className="flex items-center gap-2">
              <HelpCircleViolet width={18} height={18} />
              <h3 className="text-sm font-semibold text-[#1a1825]">Canvas controls</h3>
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="text-[#918EB1] hover:text-[#46446C] transition-colors"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
            {GROUPS.map((group) => (
              <section key={group.title}>
                <h4 className="text-[10px] font-semibold uppercase tracking-wider text-[#594CE8] mb-2">
                  {group.title}
                </h4>
                <ul className="space-y-1.5">
                  {group.rows.map((row) => (
                    <li key={row.label} className="flex items-start justify-between gap-3 text-xs">
                      <span className="text-[#46446C] flex-1 leading-snug">{row.label}</span>
                      <span className="flex items-center gap-1 shrink-0">
                        {row.keys ? (
                          row.keys.map((k, i) => (
                            <span key={i} className="flex items-center gap-1">
                              {i > 0 && <span className="text-[10px] text-[#C7C7DF]">+</span>}
                              <Kbd>{k}</Kbd>
                            </span>
                          ))
                        ) : (
                          <span className="text-[10px] text-[#676597] text-right max-w-[200px] leading-snug">
                            {row.gesture}
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          {/* Footer */}
          <div className="px-4 py-2.5 border-t border-[#E1DBFF]/60 bg-[#F8F8FF]/60">
            <p className="text-[10px] text-[#918EB1]">
              Tip: press <Kbd>?</Kbd> any time to toggle this panel.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
