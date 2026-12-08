import { useState } from 'react';
import { Loader2, FlaskConical } from 'lucide-react';
import { Plus, Trash2, RotateCcw, Play } from '@/components/icons/ds';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { useKnowledgeSources } from '@/hooks/useKnowledgeSources';
import {
  usePolicySandboxes, useCreatePolicySandbox, useUpdateSandboxText, useResetSandbox, useSimulatePolicyChange,
  type PolicySandboxRow, type SimTurn,
} from '@/hooks/usePolicySandbox';

function Conversation({ turns, accent }: { turns: SimTurn[]; accent: string }) {
  if (!turns.length) return <p className="text-[11px] text-muted-foreground">No turns.</p>;
  return (
    <div className="space-y-1.5">
      {turns.map((t, i) => (
        <div key={i} className={cn('flex', t.role === 'resident' ? 'justify-end' : 'justify-start')}>
          <span
            className={cn('max-w-[85%] rounded-ds-8 px-2.5 py-1.5 text-[11px] leading-snug')}
            style={t.role === 'resident'
              ? { backgroundColor: accent, color: '#F8F8FF' }
              : { backgroundColor: 'rgba(0,0,0,0.05)', color: 'inherit' }}
          >
            {t.text}
          </span>
        </div>
      ))}
    </div>
  );
}

function SandboxCard({ sandbox, serviceAreaId, accent }: { sandbox: PolicySandboxRow; serviceAreaId: string; accent: string }) {
  const { toast } = useToast();
  const [text, setText] = useState(sandbox.sandbox_text);
  const save = useUpdateSandboxText(serviceAreaId);
  const reset = useResetSandbox(serviceAreaId);
  const simulate = useSimulatePolicyChange(serviceAreaId);

  const dirty = text !== sandbox.sandbox_text;
  const sim = sandbox.last_simulation ?? {};

  async function onSimulate() {
    try {
      if (dirty) await save.mutateAsync({ id: sandbox.id, sandboxText: text });
      const res = await simulate.mutateAsync(sandbox.id);
      if (res.available === false) toast({ title: 'Simulation unavailable', description: 'The model is not configured.', variant: 'destructive' });
    } catch (err) {
      toast({ title: 'Could not simulate', description: err instanceof Error ? err.message : 'Error', variant: 'destructive' });
    }
  }

  return (
    <Card className="p-4 bg-white/70 border-border/60 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground truncate">{sandbox.name}</p>
          <p className="text-[11px] text-muted-foreground truncate">Based on {sandbox.base_title ?? 'a source'} · isolated from production</p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Button size="sm" variant="ghost" className="h-8 gap-1.5 text-muted-foreground"
            onClick={() => { setText(sandbox.original_text); reset.mutate({ id: sandbox.id, toOriginal: sandbox.original_text }); }}>
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </Button>
          <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-mt-critical"
            onClick={() => { if (window.confirm('Delete this sandbox?')) reset.mutate({ id: sandbox.id }); }}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div>
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-1">Sandbox policy text — edit and simulate</p>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} className="min-h-[140px] font-mono text-[12px] leading-relaxed" />
        <div className="flex items-center gap-2 mt-2">
          <Button size="sm" onClick={onSimulate} disabled={simulate.isPending || save.isPending} className="gap-1.5" style={{ backgroundColor: accent }}>
            {simulate.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            Simulate change
          </Button>
          {dirty && <span className="text-[11px] text-muted-foreground">Unsaved — simulating will save first</span>}
        </div>
      </div>

      {sim.simulated_at && (
        <div className="border-t border-border/40 pt-3 space-y-3">
          {sim.diff_summary && <p className="text-xs text-foreground"><span className="font-semibold">Detected change:</span> {sim.diff_summary}</p>}
          {sim.changes && sim.changes.length > 0 && (
            <ul className="space-y-1">
              {sim.changes.map((c, i) => (
                <li key={i} className="text-[11px] text-muted-foreground">
                  <span className="font-medium text-foreground capitalize">{c.type}:</span> {c.reason}
                </li>
              ))}
            </ul>
          )}
          {(sim.resident_before?.length || sim.resident_after?.length) ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-ds-8 border border-border/60 bg-muted/20 p-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">Current published behaviour</p>
                <Conversation turns={sim.resident_before ?? []} accent="#64748b" />
              </div>
              <div className="rounded-ds-8 border p-2.5" style={{ borderColor: `${accent}55`, backgroundColor: `${accent}0a` }}>
                <p className="text-[10px] font-semibold uppercase tracking-wide mb-1.5" style={{ color: accent }}>Proposed behaviour</p>
                <Conversation turns={sim.resident_after ?? []} accent={accent} />
              </div>
            </div>
          ) : null}
        </div>
      )}
    </Card>
  );
}

export function PolicySandboxPanel({ serviceAreaId, accent }: { serviceAreaId: string | null; accent: string }) {
  const { toast } = useToast();
  const { data: sandboxes, isLoading } = usePolicySandboxes(serviceAreaId);
  const { data: sources } = useKnowledgeSources(serviceAreaId ?? undefined);
  const createSandbox = useCreatePolicySandbox();
  const [baseId, setBaseId] = useState('');

  const indexed = (sources ?? []).filter((s) => s.indexing_status === 'indexed');

  async function create() {
    if (!serviceAreaId || !baseId) return;
    try {
      await createSandbox.mutateAsync({ serviceAreaId, knowledgeDocumentId: baseId });
      toast({ title: 'Sandbox created', description: 'Edit the policy text, then simulate the change.' });
      setBaseId('');
    } catch (err) {
      toast({ title: 'Could not create sandbox', description: err instanceof Error ? err.message : 'Error', variant: 'destructive' });
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <p className="text-sm text-muted-foreground max-w-xl">
          Duplicate a source into an isolated sandbox, change a policy statement, and see the resident
          experience before and after — proving policy, not code, governs the conversation.
          <span className="text-foreground font-medium"> Sandbox changes never affect production.</span>
        </p>
      </div>

      <Card className="p-3 bg-white/60 border-border/60 flex items-center gap-2 flex-wrap">
        <FlaskConical className="h-4 w-4 shrink-0" style={{ color: accent }} />
        <select
          value={baseId}
          onChange={(e) => setBaseId(e.target.value)}
          disabled={!indexed.length}
          className="flex-1 min-w-[180px] h-9 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">{indexed.length ? 'Choose an indexed source to sandbox…' : 'No indexed sources yet'}</option>
          {indexed.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
        <Button size="sm" onClick={create} disabled={!baseId || createSandbox.isPending} className="gap-1.5" style={{ backgroundColor: accent }}>
          {createSandbox.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />} New sandbox
        </Button>
      </Card>

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground py-8 justify-center">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading sandboxes…
        </div>
      ) : !sandboxes || sandboxes.length === 0 ? (
        <Card className="p-8 bg-white/60 border-dashed border-border/70 text-center">
          <FlaskConical className="h-7 w-7 mx-auto text-muted-foreground/50" />
          <p className="text-sm font-medium text-foreground mt-2">No sandboxes yet</p>
          <p className="text-xs text-muted-foreground mt-1">Pick a source above to try a policy change safely.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {sandboxes.map((sb) => (
            <SandboxCard key={sb.id} sandbox={sb} serviceAreaId={serviceAreaId!} accent={accent} />
          ))}
        </div>
      )}
    </div>
  );
}
