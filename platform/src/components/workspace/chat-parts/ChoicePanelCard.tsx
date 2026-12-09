import { useState } from 'react';
import { Check } from '@/components/icons/ds';
import { getIntegrationIcon } from '@/lib/integrationIcons';
import type { ChoicePanelPart, ChoiceOption } from './types';

interface Props {
  part: ChoicePanelPart;
  /** Fired on a single-tap selection. The host wires this to:
   *   - sendMessage(prompt)        for normal options
   *   - "awaiting_input" lock      for an Other option
   * The host also patches the part's status/selectedIds. */
  onSelect: (option: ChoiceOption) => void;
  /** Fired when the user confirms a multi-select batch. */
  onConfirmMulti?: (options: ChoiceOption[]) => void;
  /** Fired when the user taps Edit / Undo on a resolved panel.
   * Re-expands the panel back to its pending state. */
  onUndo: () => void;
}

/** Premium "Card-in-Chat" choice panel. Replaces text-bullet clarify
 *  questions with a tappable, single-action visual surface.
 *
 *  Design hard-rules from the PRD addendum:
 *  - No radio circles. The whole row is the hit target.
 *  - Bold title + muted subtitle.
 *  - On single-tap: instant fill with brand colour, haptic, collapse to a
 *    resolved state with an Undo affordance — never a Confirm button.
 *  - Multi-select: toggles + a single Confirm button at the bottom.
 *  - "Other" option: locks the panel into "Awaiting input" so the floating
 *    pill below captures the user's free-text answer.
 */
export function ChoicePanelCard({ part, onSelect, onConfirmMulti, onUndo }: Props) {
  const [tappedId, setTappedId] = useState<string | null>(null);
  const [multiSelected, setMultiSelected] = useState<Set<string>>(new Set());

  const fireHaptic = () => {
    try {
      // Vibration is supported on most touch devices; silently fails elsewhere.
      navigator.vibrate?.(12);
    } catch { /* noop */ }
  };

  const handleTap = (opt: ChoiceOption) => {
    if (part.status !== 'pending') return;
    fireHaptic();
    setTappedId(opt.id);
    if (part.multiSelect) {
      setMultiSelected((prev) => {
        const next = new Set(prev);
        if (next.has(opt.id)) next.delete(opt.id);
        else next.add(opt.id);
        return next;
      });
      // No instant resolution in multi-select mode.
      window.setTimeout(() => setTappedId(null), 180);
      return;
    }
    // Single-tap: resolve immediately. Brief delay so the brand-colour
    // flash is visible before the panel collapses.
    window.setTimeout(() => onSelect(opt), 140);
  };

  const handleMultiConfirm = () => {
    if (!part.multiSelect || multiSelected.size === 0) return;
    fireHaptic();
    const chosen = part.options.filter((o) => multiSelected.has(o.id));
    onConfirmMulti?.(chosen);
  };

  // ── Resolved state ──────────────────────────────────────────────────
  // Show only the chosen option(s) plus an Undo link.
  if (part.status === 'resolved') {
    const chosen = part.options.filter(
      (o) => part.selectedIds?.includes(o.id),
    );
    return (
      <div className="flex flex-wrap items-center gap-2 self-start animate-[chunk-in_180ms_ease-out]">
        {chosen.map((o) => (
          <span
            key={o.id}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-white"
            style={{
              background: 'linear-gradient(180deg, #46446C 0%, #323052 100%)',
            }}
          >
            <Check className="h-3 w-3" />
            {o.label}
          </span>
        ))}
        {part.customAnswer && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs text-foreground">
            "{part.customAnswer}"
          </span>
        )}
        <button
          type="button"
          onClick={onUndo}
          className="text-xs text-muted-foreground underline-offset-4 hover:underline hover:text-foreground"
        >
          Edit
        </button>
      </div>
    );
  }

  // ── Awaiting-input state (Other was chosen) ────────────────────────
  if (part.status === 'awaiting_input') {
    return (
      <div
        className="rounded-ds-12 border border-primary/20 bg-primary/5 px-3 py-2.5 text-xs text-foreground self-start animate-[chunk-in_180ms_ease-out]"
      >
        <span className="font-medium">Awaiting your custom answer…</span>
        <span className="ml-1.5 text-muted-foreground">
          Type it into the message box below.
        </span>
        <button
          type="button"
          onClick={onUndo}
          className="ml-2 underline-offset-4 hover:underline text-muted-foreground"
        >
          Cancel
        </button>
      </div>
    );
  }

  // ── Pending state — the rich panel ─────────────────────────────────
  return (
    <div
      className="rounded-ds-16 border border-white/50 p-3 animate-[chunk-in_180ms_ease-out]"
      style={{
        background: 'linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.72) 100%)',
        boxShadow: '0 12px 32px rgba(50,48,82,0.10)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
      }}
    >
      <div className="mb-2 px-1">
        <p className="text-[13px] font-semibold text-foreground leading-snug">
          {part.title}
        </p>
        {part.subtitle && (
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
            {part.subtitle}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5 max-h-[320px] overflow-y-auto pr-0.5">
        {part.options.map((opt) => {
          const isTapped = tappedId === opt.id;
          const isMultiOn = part.multiSelect && multiSelected.has(opt.id);
          const iconUrl = opt.iconAsset ? getIntegrationIcon(opt.iconAsset) : null;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleTap(opt)}
              className={`group flex items-start gap-2.5 w-full rounded-ds-12 border px-3 py-2.5 text-left transition-all active:scale-[0.985] ${
                isTapped || isMultiOn
                  ? 'border-transparent text-white shadow-[0_8px_24px_rgba(50,48,82,0.28)]'
                  : 'border-border/70 bg-white/70 hover:border-primary/40 hover:bg-white shadow-[0_2px_6px_rgba(50,48,82,0.04)]'
              }`}
              style={
                isTapped || isMultiOn
                  ? { background: 'linear-gradient(180deg, #46446C 0%, #323052 100%)' }
                  : undefined
              }
            >
              {(iconUrl || opt.icon) && (
                <span
                  className={`shrink-0 mt-0.5 inline-flex items-center justify-center h-7 w-7 rounded-md ${
                    isTapped || isMultiOn ? 'bg-white/15' : 'bg-muted'
                  }`}
                >
                  {iconUrl ? (
                    <img src={iconUrl} alt="" className="h-4 w-4 object-contain" />
                  ) : (
                    <span className="text-sm leading-none">{opt.icon}</span>
                  )}
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span
                  className={`block text-[13px] font-semibold leading-snug ${
                    isTapped || isMultiOn ? 'text-white' : 'text-foreground'
                  }`}
                >
                  {opt.label}
                </span>
                {opt.subtitle && (
                  <span
                    className={`block text-[11px] mt-0.5 leading-snug ${
                      isTapped || isMultiOn ? 'text-white/75' : 'text-muted-foreground'
                    }`}
                  >
                    {opt.subtitle}
                  </span>
                )}
              </span>
              {part.multiSelect && (
                <span
                  className={`shrink-0 mt-0.5 inline-flex items-center justify-center h-5 w-5 rounded-md border ${
                    isMultiOn
                      ? 'bg-white/20 border-white/40 text-white'
                      : 'border-border text-transparent'
                  }`}
                  aria-hidden
                >
                  <Check className="h-3 w-3" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {part.multiSelect && (
        <button
          type="button"
          onClick={handleMultiConfirm}
          disabled={multiSelected.size === 0}
          className="mt-3 w-full rounded-full px-4 py-2 text-xs font-semibold text-white disabled:opacity-30 transition-all animate-[chunk-in_220ms_ease-out]"
          style={{
            background: 'linear-gradient(180deg, #46446C 0%, #323052 100%)',
            boxShadow: '0 8px 20px rgba(50,48,82,0.25)',
          }}
        >
          Confirm selection
          {multiSelected.size > 0 && ` (${multiSelected.size})`}
        </button>
      )}
    </div>
  );
}
