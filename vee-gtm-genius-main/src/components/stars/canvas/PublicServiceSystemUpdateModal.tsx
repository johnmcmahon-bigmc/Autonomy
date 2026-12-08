import { useEffect, useMemo, useState } from 'react';
import type { Edge, Node } from '@xyflow/react';
import { AlertTriangle, Database } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { publicServiceConnectorById } from '@/data/publicServiceConnectorCatalogue';
import { connectorCapabilities } from '@/data/connectorCapabilities';
import { NodeModalHeader, NodeModalSidebar } from './NodeModalChrome';
import { connectorAncestorVariables, groupedConnectorVariables, type ConnectorCapabilityConfig, type ConnectorValueMapping } from './PublicServiceDataSourceModal';

interface Props { node: Node | null; nodes: Node[]; edges: Edge[]; open: boolean; onClose: () => void; onSave: (id: string, data: Record<string, unknown>) => void; }

export function PublicServiceSystemUpdateModal({ node, nodes, edges, open, onClose, onSave }: Props) {
  const connectorId = String((node?.data as any)?.connectorId ?? (node?.data as any)?.channel ?? '');
  const connector = publicServiceConnectorById(connectorId);
  const capabilities = useMemo(() => connectorCapabilities(connectorId).filter((item) => item.direction === 'write'), [connectorId]);
  const variables = useMemo(() => connectorAncestorVariables(node, nodes, edges), [node, nodes, edges]);
  const variableGroups = useMemo(() => groupedConnectorVariables(variables), [variables]);
  const objects = useMemo(() => Array.from(new Map(capabilities.map((item) => [item.primaryObject, { label: item.primaryObject, domain: item.domain, domainLabel: item.domainLabel }])).values()), [capabilities]);
  const [label, setLabel] = useState('');
  const [primaryObject, setPrimaryObject] = useState('');
  const [capabilityId, setCapabilityId] = useState('');
  const [mappings, setMappings] = useState<Record<string, ConnectorValueMapping>>({});
  const [actionBrief, setActionBrief] = useState('');
  const objectCapabilities = capabilities.filter((item) => item.primaryObject === primaryObject);
  const selected = capabilities.find((item) => item.id === capabilityId) ?? null;

  useEffect(() => {
    if (!open) return;
    const raw = (node?.data ?? {}) as Record<string, any>;
    const configured = capabilities.find((item) => item.id === raw.capabilityConfig?.capabilityId) ?? capabilities.find((item) => item.operation === raw.logicalAction) ?? capabilities[0] ?? null;
    setLabel(String(raw.label ?? (connector ? `Update ${connector.name}` : 'System update')));
    setPrimaryObject(configured?.primaryObject ?? objects[0]?.label ?? '');
    setCapabilityId(configured?.id ?? '');
    setMappings((raw.capabilityConfig?.inputMappings ?? {}) as Record<string, ConnectorValueMapping>);
    setActionBrief(String(raw.actionBrief ?? ''));
  }, [open, node?.id, connector?.name, capabilities, objects]);

  useEffect(() => {
    if (objectCapabilities.length && !objectCapabilities.some((item) => item.id === capabilityId)) setCapabilityId(objectCapabilities[0].id);
  }, [primaryObject, objectCapabilities, capabilityId]);

  useEffect(() => {
    if (!selected) return;
    setMappings((current) => Object.fromEntries(selected.inputs.map((input) => [input.semanticKey, current[input.semanticKey] ?? { mode: 'variable', value: '' }])));
  }, [selected?.id]);

  const missing = selected?.inputs.filter((input) => input.required).filter((input) => String(mappings[input.semanticKey]?.value ?? '').trim() === '') ?? [];
  const profileRequired = selected?.runtimeSupport === 'profile_required';

  function save() {
    if (!node || !selected || missing.length || profileRequired) return;
    const capabilityConfig: ConnectorCapabilityConfig = {
      capabilityId: selected.id, operation: selected.operation, inputMappings: mappings,
      requiredInputs: selected.inputs.filter((input) => input.required).map((input) => input.semanticKey),
      outputFields: selected.outputs.map((output) => ({ key: output.semanticKey, label: output.label, schemaType: output.type, sensitive: output.sensitive })),
      objectKeys: selected.objectKeys, runtimeSupport: selected.runtimeSupport,
    };
    onSave(node.id, { ...(node.data as Record<string, unknown>), label: label.trim() || selected.label, channel: connectorId, connectorId, nodeSubType: 'update', primaryObject: selected.primaryObject, logicalAction: selected.operation, capability: selected.id, capabilityConfig, outputFields: capabilityConfig.outputFields, actionBrief, actionBriefSegments: [], dryRun: selected.dryRunRequired === true, configured: true });
  }

  return (
    <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="flex max-h-[90vh] max-w-6xl flex-col overflow-hidden p-0">
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_330px]">
          <div className="min-h-0 overflow-y-auto p-6">

            <DialogTitle className="sr-only">{connector?.name ?? 'Public service system update'}</DialogTitle>
            <DialogDescription className="sr-only">Write data and evidence using the same service concepts used across the procedure.</DialogDescription>
            <NodeModalHeader
              logoKey={connector?.name}
              title={connector?.name ?? 'Public service system update'}
              badge="System update"
              description="Write data and evidence using the same service concepts used across the procedure."
              className="-mx-6 -mt-6 mb-2"
            />

            <div className="mt-6 space-y-6">
              <div><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#676597]">Task label</p><Input value={label} onChange={(event) => setLabel(event.target.value)} className="mt-2 border-0 px-0 text-lg shadow-none focus-visible:ring-0" /></div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#676597]">Area</p>
                <p className="mt-1 text-xs text-muted-foreground">Choose the part of {connector?.name ?? 'the connected system'} this step will update.</p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {objects.map((item) => {
                    const active = primaryObject === item.label;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => setPrimaryObject(item.label)}
                        aria-pressed={active}
                        className={cn(
                          'relative min-h-28 rounded-ds-14 border p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mt-accent',
                          active ? 'border-mt-accent bg-mt-accent/[0.06] ring-1 ring-mt-accent/20' : 'border-[#d8d2ff] bg-white hover:border-mt-accent/40',
                        )}
                      >
                        {active && <Badge className="absolute right-3 top-3" variant="secondary">Selected</Badge>}
                        <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-ds-12 bg-[#f2efff] text-[#594CE8]"><Database className="h-5 w-5" /></span>
                        <span className="block pr-16 text-sm font-semibold text-foreground">{item.label}</span>
                        <span className="mt-1 block text-[11px] text-muted-foreground">{item.domainLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#676597]">Logical action</p><div className="mt-3 flex flex-wrap rounded-full bg-[#f4f1ff] p-1">{objectCapabilities.map((capability) => <button key={capability.id} type="button" onClick={() => setCapabilityId(capability.id)} className={cn('flex-1 rounded-full px-4 py-2 text-sm font-medium transition-colors', capabilityId === capability.id ? 'bg-white text-foreground shadow-sm' : 'text-[#676597]')}>{capability.label}</button>)}</div>{selected && <p className="mt-2 text-xs leading-5 text-muted-foreground">{selected.description}</p>}</div>
              {profileRequired && <div className="rounded-ds-12 border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"><AlertTriangle className="mr-2 inline h-4 w-4" />This action needs a validated customer-specific MRI API profile before it can be published.</div>}
              {selected && <div><div className="flex items-end justify-between gap-3"><div><p className="text-sm font-semibold text-foreground">Map action inputs</p><p className="mt-1 text-xs text-muted-foreground">Use information from the flow, the resident trigger or a fixed controlled value.</p></div><Badge variant="outline">{selected.operation}</Badge></div><div className="mt-3 grid gap-3 sm:grid-cols-2">{selected.inputs.map((input) => { const mapping = mappings[input.semanticKey] ?? { mode: 'variable' as const, value: '' }; return <div key={input.semanticKey} className="rounded-ds-12 border border-border/60 bg-white p-3"><div className="flex items-start justify-between gap-2"><div><Label className="text-xs font-semibold">{input.label}{input.required ? ' *' : ''}</Label><p className="mt-0.5 font-mono text-[10px] text-muted-foreground">{input.semanticKey}</p></div><select className="h-8 rounded-ds-8 border border-border px-2 text-xs" value={mapping.mode} onChange={(event) => setMappings((current) => ({ ...current, [input.semanticKey]: { mode: event.target.value as ConnectorValueMapping['mode'], value: '' } }))}><option value="variable">Flow data</option><option value="literal">Fixed value</option></select></div>{mapping.mode === 'variable' ? <><Input className="mt-2 font-mono text-xs" value={String(mapping.value ?? '')} onChange={(event) => setMappings((current) => ({ ...current, [input.semanticKey]: { mode: 'variable', value: event.target.value } }))} placeholder={`{{trigger.${input.semanticKey}}}`} /><select className="mt-2 h-9 w-full rounded-ds-8 border border-border bg-background px-2 text-xs" value="" onChange={(event) => event.target.value && setMappings((current) => ({ ...current, [input.semanticKey]: { mode: 'variable', value: event.target.value } }))}><option value="">Insert available data…</option>{Object.entries(variableGroups).map(([group, options]) => <optgroup key={group} label={group}>{options.map((option) => <option key={option.token} value={option.token}>{option.label}</option>)}</optgroup>)}</select></> : <Input className="mt-2" value={String(mapping.value ?? '')} onChange={(event) => setMappings((current) => ({ ...current, [input.semanticKey]: { mode: 'literal', value: event.target.value } }))} placeholder="Enter a controlled value" />}</div>; })}</div></div>}
              <div><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#676597]">Action brief</p><textarea value={actionBrief} onChange={(event) => setActionBrief(event.target.value)} rows={3} placeholder="Describe why this update is being made for the execution record." className="mt-2 w-full rounded-ds-10 border border-input bg-background px-3 py-2 text-sm" /></div>
            </div>
            <div className="mt-6 flex items-center justify-between border-t border-border/60 pt-4"><span className="text-xs font-semibold uppercase tracking-wide text-mt-accent">{selected?.dryRunRequired ? 'Dry run required' : 'Governed write'}</span><div className="flex gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button onClick={save} disabled={!selected || missing.length > 0 || profileRequired}>{selected?.dryRunRequired ? 'Save for testing' : 'Save node'}</Button></div></div>
          </div>
          <NodeModalSidebar
            groupedVars={variableGroups}
            emptyHint="Connect an upstream trigger or data node to make values available."
            outputs={(selected?.outputs ?? []).map((output) => ({ label: output.label, token: output.semanticKey }))}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
