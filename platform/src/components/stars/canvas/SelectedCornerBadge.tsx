/**
 * DS §8.5 — "Selected" corner badge.
 *
 * The canonical Vee design-system pattern for signaling that a large,
 * card-like button is the currently-chosen option. The badge tucks flush
 * into the card's top-right rounded corner: top-right radius follows the
 * card, bottom-left rounds to 12px so the inside edges don't square off
 * against the card's interior.
 *
 * Used on:
 *   - Reporter node: Target Audience + Data Density selectors
 *   - Think node:    Provider + Model Tier selectors
 *   - Trigger node:  Trigger Type selector
 *
 * Host buttons MUST declare `relative overflow-hidden` so the badge sits
 * inside the rounded clip path; otherwise the tucked-in corner will leak
 * past the card's rounded edge.
 */

interface SelectedCornerBadgeProps {
  /** Label text — defaults to "SELECTED" but can be overridden for
   *  context (e.g. "DEFAULT" on the workspace-default indicator).    */
  label?: string;
  /** Override the fill colour (default: accent violet #594CE8). */
  color?: string;
}

export function SelectedCornerBadge({
  label = 'SELECTED',
  color = '#594CE8',
}: SelectedCornerBadgeProps) {
  return (
    <span
      className="absolute top-0 right-0 text-corp-violet-white text-[10px] font-[800] uppercase tracking-[0.14em] px-2.5 py-1 rounded-bl-[12px]"
      style={{ backgroundColor: color }}
    >
      {label}
    </span>
  );
}
