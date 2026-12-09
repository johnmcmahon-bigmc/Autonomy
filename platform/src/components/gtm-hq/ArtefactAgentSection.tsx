// ─────────────────────────────────────────────────────────────────────────────
// ArtefactAgentSection — drop-in widget for each GTM HQ artefact page.
//
// Combines the "Used by Agents" reverse-lookup with the "Agent Suggestions"
// inbox into a two-column section. Add one line at the bottom of any
// artefact page; it renders nothing if neither panel has anything to show.
// ─────────────────────────────────────────────────────────────────────────────
import { useStarsByVeeObject } from '@/hooks/useStarsByVeeObject';
import { useVeeSuggestions } from '@/hooks/useVeeSuggestions';
import { UsedByAgentsPanel } from './UsedByAgentsPanel';
import { SuggestionsInbox } from './SuggestionsInbox';
import { VEE_OBJECTS, type VeeObjectKey } from '@/lib/veeObjects';
import { cn } from '@/lib/utils';

interface ArtefactAgentSectionProps {
  objectKey: VeeObjectKey;
  className?: string;
  /**
   * Layout variant.
   * - 'side-by-side': two columns (default — for full-width pages)
   * - 'stacked': one column (for narrow rails)
   */
  variant?: 'side-by-side' | 'stacked';
}

export function ArtefactAgentSection({
  objectKey,
  className,
  variant = 'side-by-side',
}: ArtefactAgentSectionProps) {
  const spec = VEE_OBJECTS[objectKey];
  const { data: stars } = useStarsByVeeObject(objectKey);
  const { data: suggestions } = useVeeSuggestions(objectKey);

  const hasStars = (stars?.length ?? 0) > 0;
  const hasSuggestions = (suggestions ?? []).some((s) => s.status === 'pending');

  // Render nothing on virgin artefacts — avoids a sea of empty panels
  // on pages users are still filling out by hand.
  if (!hasStars && !hasSuggestions) return null;

  return (
    <section className={cn('mt-6 space-y-3', className)} aria-labelledby="artefact-agents-heading">
      <header className="flex items-end justify-between gap-2">
        <div>
          <h2 id="artefact-agents-heading" className="text-base font-bold text-[#46446C]">
            Agent activity
          </h2>
          <p className="text-xs text-[#918EB1]">
            Flows that read or update this {spec.label}.
          </p>
        </div>
      </header>
      <div
        className={cn(
          variant === 'side-by-side'
            ? 'grid grid-cols-1 lg:grid-cols-2 gap-3'
            : 'space-y-3',
        )}
      >
        {hasStars && <UsedByAgentsPanel objectKey={objectKey} />}
        {hasSuggestions && <SuggestionsInbox objectKey={objectKey} />}
      </div>
    </section>
  );
}
