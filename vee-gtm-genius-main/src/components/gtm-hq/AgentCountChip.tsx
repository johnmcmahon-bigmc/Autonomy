// ─────────────────────────────────────────────────────────────────────────────
// AgentCountChip — small pill displayed on each GTM HQ Overview artefact
// card showing how many agent flows reference it.
// ─────────────────────────────────────────────────────────────────────────────
import { Sparkles } from 'lucide-react';
import { useStarsByVeeObject } from '@/hooks/useStarsByVeeObject';
import { cn } from '@/lib/utils';
import type { VeeObjectKey } from '@/lib/veeObjects';

interface AgentCountChipProps {
  objectKey: VeeObjectKey;
  className?: string;
}

export function AgentCountChip({ objectKey, className }: AgentCountChipProps) {
  const { data, isLoading } = useStarsByVeeObject(objectKey);
  if (isLoading || !data || data.length === 0) return null;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-[#F5F3FF] text-[#594CE8] text-[10px] font-bold px-2 py-0.5 select-none',
        className,
      )}
      title={`${data.length} agent flow${data.length === 1 ? '' : 's'} reference this artefact`}
    >
      <Sparkles className="w-2.5 h-2.5" />
      {data.length} agent{data.length === 1 ? '' : 's'}
    </span>
  );
}
