/**
 * Shared icons used by the "New" and "Delete" buttons on the /star-registry
 * page (My Agents). Both SVGs use `currentColor` for their fill so they
 * automatically pick up the host Button's text colour — white on the purple
 * New button, accent (#594CE8) on the DS §4.2 Secondary Outline Delete
 * button.
 *
 * Shapes are the ones the design team supplied in QA round 4.
 */

interface IconProps {
  className?: string;
}

/** Plus glyph (12×12) — used on the New agent button. */
export function NewAgentIcon({ className }: IconProps) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M6.451 4.9498V0.7513C6.4512 0.5522 6.3723 0.3612 6.2316 0.2204C6.091 0.0794999 5.9001 0.000200095 5.701 9.49406e-08C5.502 -9.99051e-05 5.311 0.0788005 5.1701 0.2194C5.0292 0.3601 4.9499 0.5509 4.9497 0.75V4.9484H0.7513C0.552 4.9484 0.360899 5.0276 0.219999 5.1685C0.0790993 5.3094 0 5.5005 0 5.6997C0 5.899 0.0790993 6.0901 0.219999 6.231C0.360899 6.3719 0.552 6.451 0.7513 6.451H4.9497V10.6495C4.9497 10.8488 5.0289 11.0398 5.1698 11.1807C5.3107 11.3216 5.5018 11.4008 5.701 11.4008C5.9003 11.4008 6.0914 11.3216 6.2323 11.1807C6.3732 11.0398 6.4523 10.8488 6.4523 10.6495V6.451H10.6508C10.85 6.451 11.0411 6.3719 11.182 6.231C11.3229 6.0901 11.4021 5.899 11.4021 5.6997C11.4021 5.5005 11.3229 5.3094 11.182 5.1685C11.0411 5.0276 10.85 4.9484 10.6508 4.9484L6.451 4.9498Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** X glyph (23×23 viewBox, rendered at button-native size) — used on the
 *  Delete agent button. `currentColor` follows the host button's text
 *  colour, so on the DS §4.2 Secondary Outline it paints in accent
 *  (#594CE8). */
export function DeleteAgentIcon({ className }: IconProps) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 23 23"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M11.3121 10.2518L8.34334 7.28305C8.2027 7.14215 8.01184 7.0629 7.81276 7.06272C7.61367 7.06255 7.42268 7.14146 7.28178 7.28211C7.14088 7.42276 7.06163 7.61361 7.06146 7.8127C7.06128 8.01178 7.1402 8.20277 7.28084 8.34367L10.2496 11.3124L7.28084 14.2812C7.13995 14.4221 7.06079 14.6132 7.06079 14.8124C7.06079 15.0117 7.13995 15.2028 7.28084 15.3437C7.42174 15.4846 7.61283 15.5637 7.81209 15.5637C8.01135 15.5637 8.20245 15.4846 8.34334 15.3437L11.3121 12.3749L14.2808 15.3437C14.4217 15.4846 14.6128 15.5637 14.8121 15.5637C15.0113 15.5637 15.2024 15.4846 15.3433 15.3437C15.4842 15.2028 15.5634 15.0117 15.5634 14.8124C15.5634 14.6132 15.4842 14.4221 15.3433 14.2812L12.3746 11.3124L15.3433 8.34367C15.4842 8.20277 15.5634 8.01168 15.5634 7.81242C15.5634 7.61316 15.4842 7.42207 15.3433 7.28117C15.2024 7.14027 15.0114 7.06112 14.8121 7.06112C14.6128 7.06112 14.4217 7.14027 14.2808 7.28117L11.3121 10.2518Z"
        fill="currentColor"
      />
    </svg>
  );
}
