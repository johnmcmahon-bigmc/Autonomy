import type { ChatSuggestionChip } from './types';

interface Props {
  chips: ChatSuggestionChip[];
  /** Tap fires the chip's `prompt` (or its label) into the chat. */
  onTap: (chip: ChatSuggestionChip) => void;
  /** Disable taps while a request is in-flight. */
  disabled?: boolean;
}

/** Horizontally-scrolling row of contextual prompt suggestions, rendered
 *  immediately above the floating input pill. Outlined pill chips with a
 *  light fill — visually distinct from the heavier in-stream choice
 *  panels. Tapping fires the prompt instantly (no keyboard step). */
export function SuggestionChips({ chips, onTap, disabled }: Props) {
  if (!chips || chips.length === 0) return null;
  return (
    <div
      className="-mx-1 mb-1.5 flex gap-1.5 overflow-x-auto px-1 pb-1 scrollbar-thin"
      style={{ scrollbarWidth: 'none' }}
    >
      {chips.map((chip) => (
        <button
          key={chip.id}
          type="button"
          disabled={disabled}
          onClick={() => onTap(chip)}
          className="shrink-0 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border/70 bg-white/70 px-3 py-1.5 text-xs text-foreground shadow-[0_1px_2px_rgba(50,48,82,0.04)] hover:bg-white hover:border-primary/40 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {chip.icon && <span className="text-sm leading-none">{chip.icon}</span>}
          {chip.label}
        </button>
      ))}
    </div>
  );
}
