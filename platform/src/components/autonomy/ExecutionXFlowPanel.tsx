import { useState } from 'react';
import { AlertCircle, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CanvasIcon } from '@/components/publicServices/ServiceActionIcons';

import { XFlowTimeline } from '@/components/stars/XFlowTimeline';
import { NodeDebugDrawer } from '@/components/stars/NodeDebugDrawer';
import { useXFlow, type XFlowNode } from '@/hooks/useXFlow';
import { useLiveXFlow } from '@/hooks/useLiveXFlow';

export function ExecutionXFlowPanel({
  executionId,
  compact = false,
  showFullLink = false,
  canvasHref,
}: {
  executionId: string;
  compact?: boolean;
  showFullLink?: boolean;
  canvasHref?: string;
}) {
  const [selectedNode, setSelectedNode] = useState<XFlowNode | null>(null);
  const { isError, error, refetch } = useXFlow(executionId);
  useLiveXFlow(executionId);

  return (
    <div className="overflow-hidden rounded-ds-12 border border-mt-border bg-mt-surface">
      <div className="flex items-center justify-between gap-3 border-b border-mt-border px-4 py-3">
        <div>
          <h3 className="text-sm font-semibold text-mt-ink">Execution flow</h3>
          <p className="text-[11px] text-mt-ink-muted">Live node-by-node progression from the immutable execution snapshot.</p>
        </div>
        <div className="flex items-center gap-2">
          {canvasHref && (
            <Link
              to={canvasHref}
              title="Open procedure canvas"
              aria-label="Open procedure canvas"
              className="inline-flex h-9 w-9 items-center justify-center rounded-ds-8 border border-mt-border bg-white text-mt-accent-strong transition-colors hover:bg-mt-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mt-accent"
            >
              <CanvasIcon className="h-4 w-4" />
            </Link>
          )}
          {showFullLink && (
            <Link to={`/xflow/${executionId}`} className="inline-flex items-center gap-1 text-xs text-mt-accent-strong hover:underline">
              Full XFlow <ExternalLink className="h-3 w-3" />
            </Link>
          )}
        </div>
      </div>


      {isError ? (
        <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 px-6 py-8 text-center" role="alert">
          <AlertCircle className="h-8 w-8 text-mt-critical" />
          <div>
            <p className="text-sm font-semibold text-mt-ink">Node progression could not be loaded</p>
            <p className="mt-1 max-w-md break-words text-xs leading-5 text-mt-ink-muted">
              {error instanceof Error ? error.message : 'The XFlow execution-state request failed.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refetch()}
            className="min-h-11 rounded-ds-8 border border-mt-border bg-white px-4 text-xs font-semibold text-mt-accent-strong hover:bg-mt-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mt-accent"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className={compact ? 'max-h-[420px] overflow-auto' : 'min-h-[360px]'}>
          <XFlowTimeline executionId={executionId} onNodeClick={setSelectedNode} />
        </div>
      )}

      {!executionId && (
        <div className="flex items-center justify-center gap-2 p-8 text-sm text-mt-ink-muted"><AlertCircle className="h-4 w-4" /> No execution selected.</div>
      )}
      <NodeDebugDrawer node={selectedNode} open={Boolean(selectedNode)} onClose={() => setSelectedNode(null)} />
    </div>
  );
}
