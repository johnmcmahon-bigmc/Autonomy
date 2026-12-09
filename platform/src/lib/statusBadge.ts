// ── Status Badge Palette ─────────────────────────────────────────────────────
// Single source of truth for solid-colour status badges across the app.
// Matches the Vee Design System (§2.6 Badge & Tag Pattern): solid background
// from the Vee palette + Violete White (#F8F8FF) text. NO pastel backgrounds.
//
// Usage:
//   import { statusBadge } from '@/lib/statusBadge';
//   <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-[700]', statusBadge.success)}>
//     Approved
//   </span>

export const statusBadge = {
  /** Success / Completed / Approved / Active / Delivered / Won / Done */
  success: 'bg-[#52c49d] text-[#F8F8FF]',
  /** Info / Running / In-progress / Processing / Planning / Sent */
  info: 'bg-[#594CE8] text-[#F8F8FF]',
  /** Warning / Suspended / At Risk / Pending / Review */
  warning: 'bg-[#f09c4c] text-[#F8F8FF]',
  /** Error / Failed / Rejected / Critical */
  error: 'bg-[#C91E1C] text-[#F8F8FF]',
  /** Neutral / Queued / Draft / Muted */
  neutral: 'bg-[#676597] text-[#F8F8FF]',
  /** Info alternative — blue (for categories like Data/System/Integration) */
  infoBlue: 'bg-[#0D4BA8] text-[#F8F8FF]',
  /** Light/subtle — violet on dark text (for non-status chips: tags, categories) */
  lightViolet: 'bg-[#E1DBFF] text-[#323052]',
} as const;

export type StatusBadgeTone = keyof typeof statusBadge;
