import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Copy, Play } from '@/components/icons/ds';
import { PageHeader } from '@/components/autonomy/shell/PageHeader';
import { AutonomyAppShell } from '@/components/autonomy/shell/AutonomyAppShell';
import { StatusBadge } from '@/components/autonomy/StatusBadge';
import { ExecutionXFlowPanel } from '@/components/autonomy/ExecutionXFlowPanel';
import { useExecutionObservability } from '@/hooks/useExecutionObservability';
import { useLiveXFlow } from '@/hooks/useLiveXFlow';
import { toast } from 'sonner';

export default function XFlowTrace() {
  const { executionId } = useParams<{ executionId: string }>();
  const nav = useNavigate();
  const { data: context, isLoading, error } = useExecutionObservability(executionId);
  useLiveXFlow(executionId);

  return (
    <AutonomyAppShell>
      <button onClick={() => nav(-1)} className="inline-flex items-center gap-1 text-xs text-mt-ink-muted hover:text-mt-ink mb-3">
        <ArrowLeft className="h-3.5 w-3.5" /> Back
      </button>

      {isLoading ? (
        <div className="py-16 text-center text-sm text-mt-ink-muted">Loading XFlow…</div>
      ) : error || !context || !executionId ? (
        <div className="py-16 text-center">
          <p className="text-sm text-mt-ink-muted">Execution not found or you do not have access.</p>
          <Link to="/xflow" className="text-sm text-mt-accent-strong hover:underline mt-2 inline-block">Back to XFlow</Link>
        </div>
      ) : (
        <>
          <PageHeader
            eyebrow={<>
              <span>XFlow</span><span className="text-mt-ink-subtle">·</span>
              <span className="font-mono">{context.execution.id}</span>
              {context.procedure?.procedure_key && <><span className="text-mt-ink-subtle">·</span><span>{context.procedure.procedure_key}</span></>}
            </>}
            title={context.star.name}
            description={[
              context.serviceArea?.name,
              context.case?.reference ? `Case ${context.case.reference}` : null,
              `Started ${new Date(context.execution.created_at).toLocaleString('en-GB')}`,
            ].filter(Boolean).join(' · ')}
            actions={<>
              <StatusBadge tone={statusTone(context.execution.status)}>{context.execution.status.replaceAll('_', ' ')}</StatusBadge>
              <button onClick={() => toast.success('Sandbox replay requested')} className="inline-flex items-center gap-1.5 rounded-ds-10 border border-mt-border px-3 py-2 text-sm text-mt-ink hover:bg-mt-surface-sunken"><Play className="h-4 w-4" /> Replay</button>
              <button onClick={() => { void navigator.clipboard.writeText(context.execution.id); toast.info('Execution id copied'); }} className="inline-flex items-center gap-1.5 rounded-ds-10 border border-mt-border px-3 py-2 text-sm text-mt-ink hover:bg-mt-surface-sunken"><Copy className="h-4 w-4" /> Copy id</button>
            </>}
          />

          <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
            <ExecutionXFlowPanel executionId={executionId} />
            <aside className="space-y-4">
              {context.case && (
                <section className="rounded-ds-12 border border-mt-border bg-mt-surface p-4">
                  <h3 className="text-sm font-semibold text-mt-ink">Related case</h3>
                  <p className="mt-2 font-mono text-xs text-mt-ink-muted">{context.case.reference}</p>
                  <p className="mt-1 text-sm text-mt-ink">{context.case.title}</p>
                  {context.serviceArea && <Link to={`/public-services/${context.serviceArea.slug}/cases/${context.case.id}`} className="mt-3 inline-block text-xs text-mt-accent-strong hover:underline">Open case →</Link>}
                </section>
              )}
              <section className="rounded-ds-12 border border-mt-border bg-mt-surface p-4">
                <h3 className="text-sm font-semibold text-mt-ink">Pinned execution context</h3>
                <dl className="mt-3 space-y-2 text-xs">
                  <Row label="Procedure" value={context.procedure?.procedure_key ?? context.star.name} />
                  <Row label="Version" value={context.execution.procedure_version ?? 'Snapshot pinned'} />
                  <Row label="Service" value={context.serviceArea?.name ?? 'Cross-service'} />
                  <Row label="Case relationship" value={context.caseLink?.relationship ?? 'None'} />
                </dl>
              </section>
            </aside>
          </div>
        </>
      )}
    </AutonomyAppShell>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-3"><dt className="text-mt-ink-muted">{label}</dt><dd className="text-right font-medium text-mt-ink">{value}</dd></div>;
}

function statusTone(status: string): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  if (status === 'completed' || status === 'approved') return 'success';
  if (status === 'awaiting_approval' || status === 'awaiting_async') return 'warning';
  if (status === 'failed') return 'danger';
  if (status === 'running') return 'info';
  return 'neutral';
}
