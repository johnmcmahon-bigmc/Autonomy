import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { HelpCircleViolet } from '@/components/icons/HelpCircleViolet';

/**
 * CanvasFirstVisitHint — dismissible coachmark shown the first time a user
 * enters the Visual Agent Canvas. Tracks dismissal in localStorage so it
 * never reappears for that browser. "Show me everything" opens the full
 * help panel via the provided callback.
 */

const STORAGE_KEY = 'vee.canvas.helpSeen';

interface CanvasFirstVisitHintProps {
  onShowHelp: () => void;
}

export function CanvasFirstVisitHint({ onShowHelp }: CanvasFirstVisitHintProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (typeof window === 'undefined') return;
      const seen = window.localStorage.getItem(STORAGE_KEY);
      if (!seen) {
        // Slight delay so the canvas finishes mounting first
        const t = setTimeout(() => setVisible(true), 600);
        return () => clearTimeout(t);
      }
    } catch {
      // localStorage may be unavailable (private mode) — fail silent
    }
  }, []);

  const dismiss = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      /* noop */
    }
  };

  if (!visible) return null;

  return (
    <div className="absolute bottom-20 right-4 z-40 w-[320px] rounded-ds-12 border border-[#E1DBFF]/80 bg-white/95 backdrop-blur-2xl shadow-[0_16px_48px_rgba(89,76,232,0.22)] p-4 animate-in fade-in-0 slide-in-from-bottom-3">
      <div className="flex items-start gap-3">
        <div className="shrink-0 mt-0.5">
          <HelpCircleViolet width={20} height={20} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-[#1a1825] mb-1">New here?</p>
          <p className="text-[11px] text-[#46446C] leading-snug">
            Right-click anywhere to add nodes, drag to pan, pinch to zoom. Select multiple nodes and press{' '}
            <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] bg-[#F5F3FF] border border-[#E1DBFF] text-[#46446C] text-[10px] font-mono px-1 rounded-md">
              ⌘G
            </span>{' '}
            (or right-click) to group into a Routine. Press{' '}
            <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] bg-[#F5F3FF] border border-[#E1DBFF] text-[#46446C] text-[10px] font-mono px-1 rounded-md">
              ?
            </span>{' '}
            for all shortcuts.
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          className="text-[#918EB1] hover:text-[#46446C] transition-colors shrink-0 -mt-1 -mr-1"
          aria-label="Dismiss"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="flex items-center gap-2 mt-3">
        <button
          type="button"
          onClick={() => {
            dismiss();
            onShowHelp();
          }}
          className="flex-1 h-8 rounded-full bg-[#594CE8] text-white text-[11px] font-semibold hover:bg-[#4a3fd1] transition-colors"
        >
          Show me everything
        </button>
        <button
          type="button"
          onClick={dismiss}
          className="h-8 px-3 rounded-full border border-[#E1DBFF] text-[#46446C] text-[11px] font-medium hover:bg-[#F5F3FF] transition-colors"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
