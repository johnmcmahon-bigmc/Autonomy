import { IntegrationConstellation } from '@/components/discover/IntegrationConstellation';
import { getStarIntegrationIcons } from '@/components/stars/starUtils';
import { cn } from '@/lib/utils';
import type { StarDefinition } from '@/types/stars';

const CARD_GRADIENTS = [
  'linear-gradient(135deg, rgba(201,30,28,0.45) 0%, rgba(244,170,80,0.35) 100%)',
  'linear-gradient(135deg, rgba(89,76,232,0.45) 0%, rgba(138,222,99,0.2) 100%)',
  'linear-gradient(135deg, rgba(83,197,157,0.45) 0%, rgba(206,220,102,0.3) 100%)',
  'linear-gradient(135deg, rgba(89,76,232,0.5) 0%, rgba(201,30,28,0.35) 100%)',
  'linear-gradient(135deg, rgba(138,222,99,0.4) 0%, rgba(13,75,168,0.35) 100%)',
  'linear-gradient(135deg, rgba(244,170,80,0.4) 0%, rgba(89,76,232,0.3) 100%)',
  'linear-gradient(135deg, rgba(13,75,168,0.5) 0%, rgba(83,197,157,0.35) 100%)',
  'linear-gradient(135deg, rgba(115,206,134,0.45) 0%, rgba(65,224,161,0.3) 100%)',
];

/** Hash-by-name → stable gradient. Same agent always gets the same colour. */
export function getAgentGradient(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = ((hash << 5) - hash + name.charCodeAt(i)) | 0;
  }
  return CARD_GRADIENTS[Math.abs(hash) % CARD_GRADIENTS.length];
}

interface AgentCardCoverProps {
  star: StarDefinition;
  /** Override height — default 96px for grid cards, larger for hero. */
  minHeight?: number;
  className?: string;
  /** Limit the constellation to N nodes (default 3). */
  maxNodes?: number;
}

/** Visual identity surface for an agent — gradient backdrop + integration
 *  constellation overlay, with a `cover_image_url` swap-in for Phase 2.
 *  Decorative only; no interactive children, so card click events fall
 *  through to the parent. */
export function AgentCardCover({ star, minHeight = 96, className, maxNodes = 3 }: AgentCardCoverProps) {
  const iconNames = getStarIntegrationIcons(star).map((i) => i.name);
  const gradient = getAgentGradient(star.name);
  const hasImage = !!star.cover_image_url;

  return (
    <div
      className={cn(
        'relative flex items-center justify-center overflow-hidden pointer-events-none',
        className,
      )}
      style={{ background: hasImage ? undefined : gradient, minHeight }}
      aria-hidden="true"
    >
      {hasImage && (
        <img
          src={star.cover_image_url ?? undefined}
          alt=""
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}
      {/* Constellation only shown when no cover image is set */}
      {!hasImage && (
        <div className="relative">
          <IntegrationConstellation integrations={iconNames.slice(0, maxNodes)} />
        </div>
      )}
    </div>
  );
}
