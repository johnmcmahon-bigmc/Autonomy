import type { Node } from '@xyflow/react';
import { Braces, CheckCircle2, FileUp, LockKeyhole, Send, TriangleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { ServiceSubmissionNodeData } from './serviceSubmissionNode';

export function ServiceSubmissionNodeModal({ node, onClose }: { node: Node | null; onClose: () => void }) {
  const data = node?.data as ServiceSubmissionNodeData | undefined;
  if (!node || !data) return null;
  const ready = data.mappingStatus === 'ready';

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[88vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800"><Send className="h-5 w-5" /></span>
            <div>
              <DialogTitle>{data.label}</DialogTitle>
              <DialogDescription className="mt-1">This is the exact boundary where the submitted Service starts this Procedure. The information below becomes available to downstream Procedure nodes at this point.</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Summary label="Service" value={data.serviceName} />
          <Summary label="Procedure" value={data.procedureKey} />
          <Summary label="Submission contract" value={data.contractVersion ? `Version ${data.contractVersion}` : 'Not ready'} />
          <Summary label="Identity at entry" value={String(data.assuranceLevel || 'anonymous').replaceAll('_', ' ')} />
        </div>

        <div className={`mt-4 rounded-xl border p-4 ${ready ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}>
          <div className="flex items-start gap-2">
            {ready ? <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-800" /> : <TriangleAlert className="mt-0.5 h-4 w-4 text-amber-900" />}
            <div>
              <p className="text-sm font-semibold">{ready ? 'Resident submission ready' : 'Resident submission not ready'}</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{ready ? 'The facts below are available to downstream nodes by stable semantic key.' : data.mappingStatus === 'unpublished' ? 'Finish and publish the Resident Experience so the submission data is fixed before this Procedure starts from it.' : 'Resolve the missing submission mappings before publishing the Service.'}</p>
            </div>
          </div>
        </div>

        <section className="mt-5">
          <div className="flex items-center justify-between gap-3">
            <div><h3 className="text-sm font-semibold">Data passed into this Procedure</h3><p className="mt-1 text-xs text-muted-foreground">These values exist at the start boundary and can be used by case creation, decisions, AI steps and connector updates.</p></div>
            <div className="flex gap-2"><Badge variant="outline"><Braces className="mr-1 h-3 w-3" />{data.factCount} facts</Badge><Badge variant="outline"><FileUp className="mr-1 h-3 w-3" />{data.evidenceCount} evidence</Badge></div>
          </div>
          <div className="mt-3 space-y-2">
            {(data.availableFacts ?? []).map((fact) => (
              <div key={fact.key} className="rounded-xl border bg-white p-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0"><p className="text-sm font-medium">{fact.label || fact.key}</p><p className="mt-1 font-mono text-[11px] text-muted-foreground">facts.{fact.key}</p></div>
                  <div className="flex flex-wrap gap-1.5"><Badge variant="outline" className="capitalize">{String(fact.acquisition || 'ask').replaceAll('_', ' ')}</Badge><Badge variant="outline">{fact.required === false ? 'Optional' : 'Required'}</Badge>{fact.conditional && <Badge variant="outline">Conditional</Badge>}{fact.sensitive && <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-900"><LockKeyhole className="mr-1 h-3 w-3" />Sensitive</Badge>}</div>
                </div>
              </div>
            ))}
            {!data.availableFacts?.length && <div className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">No resident submission data is available yet. Prepare and publish the Resident Experience.</div>}
          </div>
        </section>

        <section className="mt-5 rounded-xl border bg-muted/30 p-4">
          <h3 className="text-sm font-semibold">System-managed meaning, designer-managed position</h3>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">You can move this entry around the Canvas to keep the flow readable. Its meaning cannot be deleted or changed here: it always represents the linked Service submission, has no inbound edge, and the next node is the first executable operational action.</p>
        </section>
      </DialogContent>
    </Dialog>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border bg-white p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-1 truncate text-sm font-semibold capitalize">{value}</p></div>;
}
