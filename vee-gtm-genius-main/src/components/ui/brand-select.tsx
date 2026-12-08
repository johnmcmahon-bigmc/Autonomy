import * as React from 'react';
import * as SelectPrimitive from '@radix-ui/react-select';
import { ChevronDown, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Brand-aware select dropdown.
 *
 * Built on Radix `Select.*` primitives so it inherits all the keyboard
 * + ARIA behaviour of the design-system Select, but the trigger and
 * items render an optional leading visual (a 16px brand SVG, a glyph
 * like a currency symbol, or a tiny illustration) instead of a plain
 * label. Used by Workspace Defaults so the user sees the HubSpot logo
 * next to "HubSpot" and "£" next to "GBP — Pound Sterling".
 *
 * `leading` can be either:
 *  - a `string` (URL to an SVG / image) → rendered as `<img>` 16x16
 *  - a `ReactNode` (e.g. `<span>£</span>`) → rendered inline
 *
 * Falls back to the shadcn-style chevron + Lucide check icons; we
 * intentionally use a custom check SVG for the persona list (see
 * `CheckMark` in WorkspaceDefaults) but the dropdown items keep the
 * Radix `ItemIndicator` default since it's a different visual context
 * (small list-item glyph vs. large brand check on a row).
 */

export interface BrandSelectOption {
  value: string;
  label: string;
  /** Optional 16px brand glyph rendered before the label. Pass a URL
   *  string for SVG/image assets, or a ReactNode for inline glyphs
   *  (currency symbols, emoji, etc.). */
  leading?: string | React.ReactNode;
}

export interface BrandSelectProps {
  value: string | undefined;
  onChange: (value: string) => void;
  options: BrandSelectOption[];
  placeholder?: string;
  disabled?: boolean;
  /** Renders a small loader on the trigger when the parent is mid-save. */
  saving?: boolean;
  className?: string;
  /** Aligns the trigger width to the longest option for stable layout. */
  triggerWidth?: number | string;
  ariaLabel?: string;
}

function renderLeading(
  leading: string | React.ReactNode | undefined,
  alt: string,
): React.ReactNode | null {
  if (!leading) return null;
  if (typeof leading === 'string') {
    return (
      <img
        src={leading}
        alt={alt}
        className="h-4 w-4 rounded-ds-4 object-contain shrink-0"
        aria-hidden="true"
      />
    );
  }
  return (
    <span
      className="inline-flex items-center justify-center h-4 w-4 shrink-0 text-foreground/80"
      aria-hidden="true"
    >
      {leading}
    </span>
  );
}

export function BrandSelect({
  value,
  onChange,
  options,
  placeholder = 'Not set',
  disabled,
  saving,
  className,
  triggerWidth,
  ariaLabel,
}: BrandSelectProps) {
  const selected = options.find((o) => o.value === value);

  return (
    <SelectPrimitive.Root
      value={value ?? ''}
      onValueChange={onChange}
      disabled={disabled || saving}
    >
      <SelectPrimitive.Trigger
        aria-label={ariaLabel}
        className={cn(
          'inline-flex items-center justify-between gap-2 h-9 px-3 rounded-ds-8',
          'bg-white/70 border border-white/80 text-sm text-foreground',
          'hover:bg-white/85 transition-colors',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#594CE8]/40',
          'disabled:opacity-60 disabled:cursor-not-allowed',
          className,
        )}
        style={{ width: triggerWidth ?? 240 }}
      >
        <span className="flex items-center gap-2 min-w-0">
          {selected
            ? renderLeading(selected.leading, selected.label)
            : null}
          <span className={cn('truncate', !selected && 'text-muted-foreground')}>
            {selected ? selected.label : placeholder}
          </span>
        </span>
        <span className="flex items-center gap-1 shrink-0">
          {saving && (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
          )}
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </span>
      </SelectPrimitive.Trigger>

      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={4}
          className={cn(
            'z-50 max-h-[--radix-select-content-available-height] min-w-[--radix-select-trigger-width]',
            'overflow-hidden rounded-ds-12 border border-white/70',
            'shadow-[0_16px_48px_rgba(50,48,82,0.18)]',
            'animate-in fade-in-0 zoom-in-95',
          )}
          style={{
            backdropFilter: 'blur(28px) saturate(180%)',
            WebkitBackdropFilter: 'blur(28px) saturate(180%)',
            background:
              'linear-gradient(135deg, rgba(255, 255, 255, 0.92), rgba(255, 255, 255, 0.72))',
          }}
        >
          <SelectPrimitive.Viewport className="p-1">
            {options.map((opt) => (
              <SelectPrimitive.Item
                key={opt.value}
                value={opt.value}
                className={cn(
                  'relative flex items-center gap-2 px-2.5 py-2 rounded-ds-8 text-sm cursor-pointer',
                  'text-foreground outline-none',
                  'data-[highlighted]:bg-white/85 data-[highlighted]:text-foreground',
                  'data-[state=checked]:bg-white/70',
                  'data-[disabled]:opacity-50 data-[disabled]:cursor-not-allowed',
                )}
              >
                {renderLeading(opt.leading, opt.label)}
                <SelectPrimitive.ItemText>{opt.label}</SelectPrimitive.ItemText>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
