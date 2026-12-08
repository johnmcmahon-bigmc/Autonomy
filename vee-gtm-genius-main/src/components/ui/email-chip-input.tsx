import * as React from "react";
import { X } from "@/components/icons/ds";
import { cn } from "@/lib/utils";

// Email chip input — pastes/tokens a list of emails into removable chips.
//
// Used by the Invite Member dialog so an admin can add a whole batch at
// once instead of opening the dialog N times. Tokenisation fires on
// Enter, comma, or blur. Backspace on an empty input removes the last
// chip. Each chip carries its own valid-flag so invalid entries show a
// red ring without blocking the submit until the user actually presses
// Send (then we filter invalids and surface a count).

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface EmailChip {
  email: string;
  valid: boolean;
}

interface EmailChipInputProps {
  value: EmailChip[];
  onChange: (chips: EmailChip[]) => void;
  placeholder?: string;
  /** Disable input + chip removal — used while a submit is in flight. */
  disabled?: boolean;
  /** Hide chips that match this predicate (e.g. ones the server already accepted). */
  hideFilter?: (chip: EmailChip) => boolean;
  id?: string;
}

function tokenize(raw: string): EmailChip[] {
  return raw
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((email) => ({ email: email.toLowerCase(), valid: EMAIL_RE.test(email) }));
}

export function EmailChipInput({
  value,
  onChange,
  placeholder = "teammate@company.com, another@company.com…",
  disabled,
  id,
}: EmailChipInputProps) {
  const [draft, setDraft] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);

  const commit = React.useCallback(
    (text: string) => {
      const newChips = tokenize(text);
      if (newChips.length === 0) return;
      const seen = new Set(value.map((c) => c.email));
      const merged = [...value];
      for (const chip of newChips) {
        if (!seen.has(chip.email)) {
          merged.push(chip);
          seen.add(chip.email);
        }
      }
      onChange(merged);
      setDraft("");
    },
    [onChange, value],
  );

  const handleKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      commit(draft);
      return;
    }
    if (e.key === "Backspace" && draft === "" && value.length > 0) {
      e.preventDefault();
      onChange(value.slice(0, -1));
    }
  };

  const handleBlur = () => {
    if (draft.trim()) commit(draft);
  };

  const removeChip = (email: string) => {
    if (disabled) return;
    onChange(value.filter((c) => c.email !== email));
  };

  return (
    <div
      className={cn(
        // Wrapper carries the bordered container — DS §10 inputs are flat,
        // so we wrap the chip row to give the field a visible surface.
        "min-h-10 w-full rounded-ds-12 border border-border bg-background px-2 py-1.5",
        "focus-within:ring-1 focus-within:ring-[#594CE8]/25",
        disabled && "opacity-60",
      )}
      onClick={() => inputRef.current?.focus()}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {value.map((chip) => (
          <span
            key={chip.email}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] font-[500]",
              chip.valid
                ? "bg-[#F5F3FF] text-[#46446C]"
                : "bg-destructive/10 text-destructive ring-1 ring-destructive/30",
            )}
            title={chip.valid ? chip.email : "Invalid email"}
          >
            <span className="max-w-[220px] truncate">{chip.email}</span>
            <button
              type="button"
              aria-label={`Remove ${chip.email}`}
              onClick={(e) => {
                e.stopPropagation();
                removeChip(chip.email);
              }}
              className="inline-flex h-4 w-4 items-center justify-center rounded-full hover:bg-black/10"
              disabled={disabled}
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          id={id}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKey}
          onBlur={handleBlur}
          placeholder={value.length === 0 ? placeholder : ""}
          disabled={disabled}
          className="flex-1 min-w-[140px] bg-transparent outline-none text-[14px] text-foreground placeholder:text-[14px] placeholder:font-[400] placeholder:text-[#918EB1] py-1"
        />
      </div>
    </div>
  );
}
