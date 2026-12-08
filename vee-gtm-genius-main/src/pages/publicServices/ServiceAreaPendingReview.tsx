import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { Clock, ChevronRight, XCircle } from '@/components/icons/ds';
import { Loader2, CheckCircle2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { PageHeader } from '@/components/autonomy/shell/PageHeader';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { useHITLQueue, type ReviewItem } from '@/hooks/useHITLQueue';
import { useAutoSeedServiceAreas } from '@/hooks/useServiceAreas';


/**
 * Service-scoped Pending review queue. Reuses the same human-in-the-loop
 * queue that powers the GTM XFlow review tab so Gatekeeper items raised by a
 * service's procedures can be actioned inside the service workspace.
 */
export default function ServiceAreaPendingReview() {
  const { areaId } = useParams<{ areaId: string }>();
  const { data: areas } = useAutoSeedServiceAreas();
  const area = areas?.find((candidate) => candidate.slug === areaId || candidate.id === areaId);

  const { queue, isLoading, approve, reject } = useHITLQueue();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [rejectMode, setRejectMode] = useState(false);
  const [rejectNote, setRejectNote] = useState('');

  const effectiveSelectedId = selectedId ?? queue[0]?.id ?? null;
  const selected: ReviewItem | null = queue.find((q) => q.id === effectiveSelectedId) ?? null;
  const isMutating = approve.isPending || reject.isPending;

  useEffect(() => {
    setRejectMode(false);
    setRejectNote('');
  }, [selected?.id]);

  const highCount = useMemo(() => queue.filter((q) => q.priority === 'high').length, [queue]);

  const handleApprove = async () => {
    if (!effectiveSelectedId) return;
    await approve.mutateAsync(effectiveSelectedId);
    setSelectedId(queue.find((q) => q.id !== effectiveSelectedId)?.id ?? null);
    setMobileOpen(false);
  };

  const handleReject = async () => {
    if (!effectiveSelectedId || !rejectNote.trim()) return;
    await reject.mutateAsync({ id: effectiveSelectedId, reason: rejectNote });
    setSelectedId(queue.find((q) => q.id !== effectiveSelectedId)?.id ?? null);
    setRejectMode(false);
    setRejectNote('');
    setMobileOpen(false);
  };

  const actions = (
    <>
      {rejectMode ? (
        <div className="space-y-3">
          <Textarea
            value={rejectNote}
            onChange={(event) => setRejectNote(event.target.value)}
            placeholder="Explain what needs to change…"
            className="text-xs"
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="destructive" disabled={isMutating || !rejectNote.trim()} onClick={handleReject}>
              {reject.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <XCircle className="mr-1.5 h-4 w-4" />}
              Send back
            </Button>
            <Button size="sm" variant="outline" onClick={() => setRejectMode(false)} disabled={isMutating}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={handleApprove} disabled={isMutating}>
            {approve.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-1.5 h-4 w-4" />}
            Approve and continue
          </Button>
          <Button size="sm" variant="outline" onClick={() => setRejectMode(true)} disabled={isMutating}>
            <XCircle className="mr-1.5 h-4 w-4" /> Send back with feedback
          </Button>
        </div>
      )}
    </>
  );

  const detailBody = selected ? (
    <>
      {selected.reviewCriteria && (
        <div className="rounded-ds-8 bg-muted/40 px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-mt-ink-muted">What to check</p>
          <pre className="mt-1 whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-foreground">
            {selected.reviewCriteria}
          </pre>
        </div>
      )}
      <div className="prose prose-sm max-w-none break-words">
        <ReactMarkdown>{selected.generatedOutput}</ReactMarkdown>
      </div>
    </>
  ) : null;

  return (
    <div>
      <PageHeader
        title={`${area?.name ?? 'Service'} · Pending review`}
        description="Work paused by a Gatekeeper and waiting for a human decision before it can continue."
      />

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-mt-ink-muted">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading review queue…
        </div>
      ) : (
        <div className="flex flex-col gap-4 lg:flex-row">
          {/* Queue */}
          <div className="w-full overflow-hidden rounded-ds-12 border border-border bg-white shadow-sm lg:w-80 lg:shrink-0">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <span className="text-xs font-semibold text-foreground">In queue</span>
              <span className="text-xs text-mt-ink-muted">
                {queue.length} waiting{highCount > 0 ? ` · ${highCount} urgent` : ''}
              </span>
            </div>
            {queue.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                <CheckCircle2 className="h-8 w-8 text-mt-accent" />
                <p className="text-sm font-medium text-foreground">Nothing to review</p>
                <p className="text-xs text-mt-ink-muted">Items sent to a Gatekeeper will appear here.</p>
              </div>
            ) : (
              <div className="lg:max-h-[520px] lg:overflow-y-auto">
                {queue.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(item.id);
                      setMobileOpen(true);
                    }}
                    className={cn(
                      'flex w-full items-start gap-3 border-b border-border px-4 py-3.5 text-left transition-colors',
                      item.id === effectiveSelectedId ? 'bg-mt-accent/10' : 'hover:bg-muted/50',
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-foreground">{item.agentName}</p>
                      <p className="mt-0.5 truncate text-[11px] text-mt-ink-muted">{item.briefSummary}</p>
                      <span className="mt-1.5 flex items-center gap-1.5 text-[10px] text-mt-ink-muted">
                        <Clock className="h-2.5 w-2.5" />
                        {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                      </span>
                    </div>
                    <ChevronRight className="mt-1 h-3.5 w-3.5 shrink-0 text-mt-ink-muted" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Review panel (desktop) */}
          <div className="hidden flex-1 overflow-hidden rounded-ds-12 border border-border bg-white shadow-sm lg:block">
            {selected ? (
              <div className="flex h-full flex-col">
                <div className="border-b border-border px-5 py-3">
                  <p className="text-sm font-semibold text-foreground">{selected.agentName}</p>
                  <p className="text-xs text-mt-ink-muted">{selected.nodeLabel || selected.briefSummary}</p>
                </div>
                <div className="max-h-[460px] space-y-4 overflow-y-auto px-6 py-5">{detailBody}</div>
                <div className="mt-auto border-t border-border px-5 py-4">{actions}</div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 px-6 py-20 text-center">
                <CheckCircle2 className="h-8 w-8 text-mt-accent" />
                <p className="text-sm font-medium text-foreground">All clear</p>
                <p className="text-xs text-mt-ink-muted">No work is waiting for a decision right now.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Review detail (mobile / tablet) */}
      <Sheet open={mobileOpen && Boolean(selected)} onOpenChange={setMobileOpen}>
        <SheetContent
          side="bottom"
          className="flex h-[88vh] flex-col gap-0 rounded-t-ds-12 p-0 lg:hidden"
        >
          <SheetHeader className="space-y-1 border-b border-border px-5 pb-3 pt-5 text-left">
            <SheetTitle className="text-base">{selected?.agentName}</SheetTitle>
            <SheetDescription className="text-xs">
              {selected?.nodeLabel || selected?.briefSummary}
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">{detailBody}</div>
          <div
            className="border-t border-border bg-white px-5 pt-4"
            style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
          >
            {actions}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

