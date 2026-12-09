import { Pin } from 'lucide-react';
import { GradientHero, HeroBadge } from '@/components/ui/gradient-hero';
import { ChatAppsStrip } from './ChatAppsStrip';

export interface FeaturedChatHeroProps {
  title: string;
  description?: string | null;
  /** Last assistant reply preview (160-char snippet from the RPC). */
  preview?: string | null;
  /** Total messages in the thread. */
  messageCount: number;
  /** Most recent activity timestamp; used for the right-hand stat. */
  lastActivity: string;
  /** Integrations the thread has touched — rendered as a white-on-glass strip. */
  appsUsed?: string[];
  /** Running total of credits consumed by this thread (token-based pricing). */
  creditsUsed?: number;
  isPinned: boolean;
  onOpen: () => void;
  /** Top-right slot — typically a "change pinned" or share control. */
  trailing?: React.ReactNode;
}

/**
 * Featured strategic thread hero card for the My Chats page.
 *
 * Mirrors the My Agents `FeaturedAgentHero` treatment (deep purple gradient,
 * radial highlight, dot-grid backdrop, eyebrow + 40px title + description +
 * 3-metric footer) so the two dashboards read as a matched pair. Selection
 * logic lives in the parent — this component just renders whichever thread
 * the page picks (most recently active pinned, or fallback most-active).
 */
export function FeaturedChatHero({
  title,
  description,
  preview,
  messageCount,
  lastActivity,
  appsUsed,
  creditsUsed,
  isPinned,
  onOpen,
  trailing,
}: FeaturedChatHeroProps) {
  const lastActivityLabel = relativeShort(lastActivity);
  const subtitle =
    description || preview || 'Resume this strategic thread to continue where you left off.';

  return (
    <GradientHero
      eyebrow="Featured strategic thread"
      title={title}
      titleClampLines={2}
      description={subtitle}
      descriptionClampLines={2}
      ariaLabel={`Open featured chat: ${title}`}
      onClick={onOpen}
      minHeight="min-h-[240px]"
      badges={
        <>
          {isPinned && <HeroBadge icon={Pin}>Pinned</HeroBadge>}
          <HeroBadge>Strategic thread</HeroBadge>
          {appsUsed && appsUsed.length > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-sm pl-2 pr-2.5 py-1">
              <ChatAppsStrip apps={appsUsed} max={4} size={14} tone="light" />
            </span>
          )}
        </>
      }
      metrics={[
        { label: 'Messages', value: messageCount.toString() },
        { label: 'Last active', value: lastActivityLabel },
        {
          label: 'Credits used',
          value: creditsUsed !== undefined && creditsUsed > 0
            ? creditsUsed.toLocaleString()
            : '—',
        },
      ]}
      trailing={trailing}
    />
  );
}

function relativeShort(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const min = Math.round(ms / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h`;
  const d = Math.round(hr / 24);
  return `${d}d`;
}
