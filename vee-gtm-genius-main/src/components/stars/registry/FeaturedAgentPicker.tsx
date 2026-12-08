import { Pin, PinOff } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import type { StarDefinition } from '@/types/stars';

interface FeaturedAgentPickerProps {
  /** All enabled non-template stars eligible to be featured. */
  candidates: StarDefinition[];
  /** ID of the agent the user has pinned, or null if auto-picked. */
  pinnedId: string | null;
  /** Called with an id to pin, or null to clear and revert to auto-pick. */
  onPin: (id: string | null) => void;
}

export function FeaturedAgentPicker({ candidates, pinnedId, onPin }: FeaturedAgentPickerProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-md px-3 py-1.5 text-xs font-semibold text-white',
            'hover:bg-white/25 focus:bg-white/25 transition-colors pointer-events-auto',
          )}
          aria-label="Change featured agent"
        >
          <Pin className="h-3 w-3" />
          {pinnedId ? 'Pinned' : 'Change'}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel className="text-[11px]">Feature an agent</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {pinnedId && (
          <>
            <DropdownMenuItem onClick={() => onPin(null)} className="text-xs gap-2">
              <PinOff className="h-3.5 w-3.5 text-corp-violet-dark3" />
              Use top performer (auto)
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        {candidates.length === 0 ? (
          <div className="px-2 py-3 text-[11px] text-muted-foreground">
            No active agents to feature. Enable an agent first.
          </div>
        ) : (
          candidates.map((agent) => (
            <DropdownMenuItem
              key={agent.id}
              onClick={() => onPin(agent.id)}
              className="text-xs gap-2"
            >
              <Pin
                className={cn(
                  'h-3.5 w-3.5 shrink-0',
                  pinnedId === agent.id ? 'text-corp-accent' : 'text-corp-violet-dark3 opacity-30',
                )}
              />
              <span className="truncate">{agent.name}</span>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
