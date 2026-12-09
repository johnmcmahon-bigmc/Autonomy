import { useMemo } from 'react';
import { Copy } from "@/components/icons/ds";
import { toast } from "sonner";
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import type { StarDefinition } from '@/types/stars';
import { getStarIntegrationIcons } from './starUtils';
import { AgentCardCover } from './registry/AgentCardCover';
import { AgentExplainerPopover } from './AgentExplainerPopover';
import { AgentCreditEstimateBadge } from './CreditEstimateBadge';
import { estimateAgentRunCredits } from '@/lib/billing/creditEstimator';

/** Plain checkmark glyph used inside the bulk-delete checkbox. Inherits
 *  colour from `currentColor`, so the parent's `text-transparent` (when
 *  unchecked) genuinely hides it. */
function CheckTick({ className, strokeWidth = 3 }: { className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <path
        d="M5 12.5L10 17.5L19 7.5"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Pushpin glyph used by the "Make first" / "Unpin" action. Inherits
 *  colour from `currentColor` so the parent button can switch active vs
 *  inactive tints by changing its text colour alone. */
function PinIcon({ className, filled = false }: { className?: string; filled?: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </svg>
  );
}

/** Share-link glyph — paperclip-style. Inherits colour from parent. */
function ShareLinkIcon({ className }: { className?: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <path fillRule="evenodd" clipRule="evenodd" d="M15.3083 5.1548C13.8208 3.66737 11.4089 3.66737 9.92149 5.1548L5.5361 9.54019C3.15225 11.924 3.15225 15.789 5.5361 18.1729C7.91995 20.5567 11.7849 20.5567 14.1688 18.1729L20.4665 11.8752C20.7525 11.5891 21.2163 11.5891 21.5024 11.8752C21.7884 12.1612 21.7884 12.625 21.5024 12.9111L15.2047 19.2088C12.2487 22.1647 7.45615 22.1647 4.50018 19.2088C1.54421 16.2528 1.54421 11.4602 4.50018 8.50427L8.88557 4.11888C10.9451 2.05933 14.2846 2.05933 16.3442 4.11888C18.4037 6.17844 18.4037 9.51795 16.3442 11.5775L12.0665 15.8552C10.8857 17.036 8.96957 17.0372 7.78819 15.8558C6.60626 14.6739 6.60724 12.7578 7.78819 11.5768L11.8248 7.54018C12.1109 7.25412 12.5747 7.25412 12.8607 7.54018C13.1468 7.82624 13.1468 8.29004 12.8607 8.5761L8.82411 12.6127C8.21499 13.2218 8.21459 14.2104 8.82411 14.8199C9.43279 15.4286 10.4214 15.4285 11.0306 14.8192L15.3083 10.5416C16.7957 9.05415 16.7957 6.64224 15.3083 5.1548Z" fill="currentColor"/>
    </svg>
  );
}

interface StarAgentCardProps {
  star: StarDefinition;
  onToggle: (id: string, enabled: boolean) => void;
  onModify: (id: string) => void;
  onClone?: (id: string) => void;
  isTemplate?: boolean;
  /** When true, the clone icon is replaced by a selection checkbox and
   *  clicking the card toggles selection instead of opening the canvas. */
  selectionMode?: boolean;
  /** Whether this card is currently selected for bulk delete. */
  isSelected?: boolean;
  /** Toggle selection state for this card. */
  onToggleSelect?: (id: string) => void;
  /** Whether this agent is pinned to the top of the registry grid. */
  isPinned?: boolean;
  /** Pin/unpin this agent — promotes it to the first row of the grid
   *  regardless of the active sort, or removes the pin if already pinned. */
  onTogglePin?: (id: string) => void;
}

export function StarAgentCard({
  star,
  onToggle,
  onModify,
  onClone,
  isTemplate,
  selectionMode = false,
  isSelected = false,
  onToggleSelect,
  isPinned = false,
  onTogglePin,
}: StarAgentCardProps) {
  const handleCardClick = () => {
    if (selectionMode) onToggleSelect?.(star.id);
    else onModify(star.id);
  };

  const icons = getStarIntegrationIcons(star);
  const chipIcons = icons.slice(0, 3);
  const overflowCount = Math.max(0, icons.length - chipIcons.length);
  const creditEstimate = useMemo(() => estimateAgentRunCredits(star), [star]);

  return (
    <Card
      interactive
      className={cn(
        'group relative flex flex-col cursor-pointer overflow-hidden bg-white',
        !star.enabled && 'opacity-75',
        selectionMode && isSelected && 'ring-2 ring-[#c9201d]',
      )}
      onClick={handleCardClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleCardClick(); } }}
    >
      {/* Body — text on the left, gradient/image cover on the right. */}
      <div className="flex flex-1 p-4 gap-3 min-h-[150px]">
        {/* Left column: title + description + integration chips */}
        <div className="flex-1 min-w-0 flex flex-col">
          <h3 className="text-[15px] font-semibold text-corp-violet-black leading-snug line-clamp-2 pr-1">
            {star.name}
          </h3>
          {/* Description — line-clamp bumped from 2 → 3 now that the credit
              estimate has moved to the footer, freeing a row for prose. */}
          <p className="text-[12px] text-[#676597] leading-relaxed mt-1.5 line-clamp-3">
            {star.description || 'No description provided.'}
          </p>

          {/* Spacer pushes chips to the bottom of the left column */}
          <div className="flex-1 min-h-[8px]" />

          {/* Integration chips — inline, matching the original pre-Phase-1
              card and the new mockup. Tooltip on each chip identifies the brand. */}
          {chipIcons.length > 0 && (
            <div className="flex items-center gap-1.5 mt-2">
              {chipIcons.map((icon) => (
                <TooltipProvider key={icon.name} delayDuration={200}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="h-7 w-7 flex items-center justify-center rounded-full bg-card/55 backdrop-blur-md border border-border/40">
                        <img
                          src={icon.src}
                          alt={icon.name}
                          className="h-3.5 w-3.5 object-contain"
                          loading="lazy"
                        />
                      </div>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="text-xs">{icon.name}</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              ))}
              {overflowCount > 0 && (
                <span className="text-[11px] font-medium text-[#918EB1]">+{overflowCount}</span>
              )}
            </div>
          )}
        </div>

        {/* Right column: gradient cover (or cover_image_url when present). */}
        <div className="w-[120px] shrink-0 self-stretch">
          <div className="h-full w-full rounded-ds-12 overflow-hidden">
            <AgentCardCover star={star} minHeight={120} maxNodes={2} className="h-full" />
          </div>
        </div>

        {/* Selection-mode checkbox — only visible during bulk delete */}
        {selectionMode && (
          <div className="absolute top-3 right-3 z-10" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              role="checkbox"
              aria-checked={isSelected}
              aria-label={isSelected ? 'Deselect agent' : 'Select agent for deletion'}
              className={cn(
                'h-5 w-5 rounded-[5px] flex items-center justify-center border transition-colors shadow-sm',
                isSelected
                  ? 'bg-[#c9201d] border-[#c9201d] text-corp-violet-white'
                  : 'bg-white border-border/60 hover:border-foreground/40 text-transparent',
              )}
              onClick={() => onToggleSelect?.(star.id)}
            >
              <CheckTick className="h-3.5 w-3.5" strokeWidth={3} />
            </button>
          </div>
        )}
      </div>

      {/* Footer — toggle on the left + action icons on the right. */}
      <div className="px-4 py-3 border-t border-border/30 flex items-center justify-between gap-3" onClick={(e) => e.stopPropagation()}>
        {isTemplate ? (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <Switch checked={false} disabled className="opacity-40" />
                </span>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs">
                Open detail → Save to add to your registry, then activate here
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ) : (
          <Switch
            checked={star.enabled}
            onCheckedChange={(checked) => onToggle(star.id, checked)}
          />
        )}

        {/* Estimated cost per run — moved here from the body so the
            description row has more vertical space (matches updated mockup).
            `detailed` variant keeps the tooltip breakdown (PRD §23.6). */}
        <AgentCreditEstimateBadge estimate={creditEstimate} variant="detailed" className="ml-1 mr-auto" />

        <div className="flex items-center gap-1">
          <AgentExplainerPopover star={star} />
          {!isTemplate && onTogglePin && (
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                'h-7 w-7 p-0 hover:bg-accent/60',
                isPinned ? 'text-primary hover:text-primary' : 'text-[#918EB1] hover:text-foreground',
              )}
              onClick={() => {
                onTogglePin(star.id);
                toast.success(
                  isPinned ? 'Unpinned' : 'Pinned to top',
                  { description: isPinned
                      ? 'Agent will follow the active sort order again.'
                      : 'Agent will appear first on My Agents.' },
                );
              }}
              title={isPinned ? 'Unpin from top' : 'Make first on My Agents'}
              aria-label={isPinned ? 'Unpin agent' : 'Pin agent to top'}
              aria-pressed={isPinned}
            >
              <PinIcon className="h-3.5 w-3.5" filled={isPinned} />
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-[#918EB1] hover:text-foreground hover:bg-accent/60"
            onClick={() => {
              const url = `${window.location.origin}/star-registry/${star.id}`;
              navigator.clipboard.writeText(url).then(
                () => toast.success('Link copied', { description: 'Agent link copied to your clipboard.' }),
                () => toast.error('Could not copy link'),
              );
            }}
            title="Copy agent link"
            aria-label="Copy agent link"
          >
            <ShareLinkIcon />
          </Button>
          {onClone && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0 text-[#918EB1] hover:text-foreground hover:bg-accent/60"
              onClick={() => onClone(star.id)}
              title="Clone agent"
              aria-label="Clone agent"
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
