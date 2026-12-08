// ─────────────────────────────────────────────────────────────────────────────
// UsedByAgentsPanel — sidebar widget for each GTM HQ artefact page that
// lists every agent flow reading or writing this artefact. Reverse-lookup
// powered by the stars_referencing_object RPC.
// ─────────────────────────────────────────────────────────────────────────────
import { Link } from 'react-router-dom';
import { Loader2, ArrowDownToLine, ArrowUpFromLine, ChevronRight } from 'lucide-react';
import { useStarsByVeeObject } from '@/hooks/useStarsByVeeObject';
import { VEE_OBJECTS, type VeeObjectKey } from '@/lib/veeObjects';
import { cn } from '@/lib/utils';

interface UsedByAgentsPanelProps {
  objectKey: VeeObjectKey;
  className?: string;
}

function relativeTime(iso: string | null): string {
  if (!iso) return 'never run';
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 60_000) return 'just now';
  if (ms < 3_600_000) return `${Math.floor(ms / 60_000)}m ago`;
  if (ms < 86_400_000) return `${Math.floor(ms / 3_600_000)}h ago`;
  if (ms < 7 * 86_400_000) return `${Math.floor(ms / 86_400_000)}d ago`;
  return new Date(iso).toLocaleDateString();
}

const STATUS_COLOR: Record<string, string> = {
  completed: 'text-emerald-600',
  failed: 'text-rose-600',
  running: 'text-amber-600',
  awaiting_approval: 'text-amber-600',
  awaiting_async: 'text-amber-600',
};

export function UsedByAgentsPanel({ objectKey, className }: UsedByAgentsPanelProps) {
  const spec = VEE_OBJECTS[objectKey];
  const { data: stars, isLoading, error } = useStarsByVeeObject(objectKey);

  if (isLoading) {
    return (
      <aside className={cn('rounded-ds-16 border border-[#E6E5F3] bg-white p-4', className)}>
        <div className="flex items-center gap-2 text-sm text-[#918EB1]">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          Loading agent flows…
        </div>
      </aside>
    );
  }

  // Don't surface RPC failures as scary errors — quietly hide. Most likely
  // the migration hasn't been applied yet in this environment.
  if (error || !stars || stars.length === 0) {
    return (
      <aside className={cn('rounded-ds-16 border border-[#E6E5F3] bg-white p-4', className)}>
        <header className="mb-2">
          <h3 className="text-[11px] font-black uppercase tracking-[0.12em] text-[#918EB1]">
            Used by Agents
          </h3>
        </header>
        <p className="text-xs text-[#918EB1] leading-relaxed">
          No agent flows reference this {spec.label} yet. Build one in the{' '}
          <Link to="/star-registry" className="underline hover:text-[#594CE8]">Star Registry</Link>{' '}
          to keep this artefact in sync automatically.
        </p>
      </aside>
    );
  }

  const reads = stars.filter((s) => s.reads);
  const writes = stars.filter((s) => s.writes);

  return (
    <aside className={cn('rounded-ds-16 border border-[#E6E5F3] bg-white p-4 space-y-3', className)}>
      <header className="flex items-center justify-between">
        <h3 className="text-[11px] font-black uppercase tracking-[0.12em] text-[#918EB1]">
          Used by Agents
        </h3>
        <span className="text-[11px] font-bold text-[#594CE8] bg-[#F5F3FF] rounded-full px-2 py-0.5">
          {stars.length}
        </span>
      </header>

      {reads.length > 0 && (
        <section className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#918EB1]">
            <ArrowDownToLine className="w-3 h-3" />
            Reads ({reads.length})
          </div>
          {reads.map((s) => (
            <Link
              key={`r-${s.star_id}`}
              to={`/star-registry?star=${s.star_id}`}
              className="flex items-center justify-between rounded-ds-12 px-2.5 py-2 hover:bg-[#F8F8FF] group"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#46446C] truncate">{s.star_name}</p>
                <p className="text-[11px] text-[#918EB1]">
                  <span className={STATUS_COLOR[s.last_execution_status ?? ''] ?? 'text-[#918EB1]'}>
                    {s.last_execution_status ?? 'never run'}
                  </span>
                  {' · '}{relativeTime(s.last_execution_at)}
                  {!s.enabled && ' · disabled'}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-[#C9C7E1] group-hover:text-[#594CE8] shrink-0" />
            </Link>
          ))}
        </section>
      )}

      {writes.length > 0 && (
        <section className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#918EB1]">
            <ArrowUpFromLine className="w-3 h-3" />
            Writes ({writes.length})
          </div>
          {writes.map((s) => (
            <Link
              key={`w-${s.star_id}`}
              to={`/star-registry?star=${s.star_id}`}
              className="flex items-center justify-between rounded-ds-12 px-2.5 py-2 hover:bg-[#F8F8FF] group"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#46446C] truncate">{s.star_name}</p>
                <p className="text-[11px] text-[#918EB1]">
                  <span className={STATUS_COLOR[s.last_execution_status ?? ''] ?? 'text-[#918EB1]'}>
                    {s.last_execution_status ?? 'never run'}
                  </span>
                  {' · '}{relativeTime(s.last_execution_at)}
                  {!s.enabled && ' · disabled'}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-[#C9C7E1] group-hover:text-[#594CE8] shrink-0" />
            </Link>
          ))}
        </section>
      )}
    </aside>
  );
}
