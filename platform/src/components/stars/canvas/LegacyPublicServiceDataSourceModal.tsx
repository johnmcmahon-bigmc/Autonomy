import { useEffect, useMemo, useState } from 'react';
import type { Edge, Node } from '@xyflow/react';
import { AlertTriangle } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { publicServiceConnectorById } from '@/data/publicServiceConnectorCatalogue';
import { connectorCapabilities, type ConnectorCapabilityContract } from '@/data/connectorCapabilities';
import {
  connectorAncestorVariables,
  groupedConnectorVariables,
  type ConnectorCapabilityConfig,
  type ConnectorValueMapping,
} from './connectorModalUtils';
import { NodeModalHeader, NodeModalSidebar } from './NodeModalChrome';

interface Props {
  node: Node | null;
  nodes: Node[];
  edges: Edge[];
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

function initialCapability(node: Node | null, capabilities: ConnectorCapabilityContract[]) {
  const configuredId = ((node?.data ?? {}) as Record<string, any>).capabilityConfig?.capabilityId as string | undefined;
  return capabilities.find((item) => item.id === configuredId) ?? capabilities[0] ?? null;
}

export function LegacyPublicServiceDataSourceModal({ node, nodes, edges, open, onClose, onSave }: Props) {
  const connectorId = String((node?.data as any)?.connectorId ?? (node?.data as any)?.source ?? '');
  const connector = publicServiceConnectorById(connectorId);
  const capabilities = useMemo(() => connectorCapabilities(connectorId).filter((item) => item.direction === 'read'), [connectorId]);
  const variables = useMemo(() => connectorAncestorVariables(node, nodes, edges), [node, nodes, edges]);
  const variableGroups = useMemo(() => groupedConnectorVariables(variables), [variables]);
  const domains = useMemo(
    () => Array.from(new Map(capabilities.map((item) => [item.domain, { id: item.domain, label: item.domainLabel }])).values()),
    [capabilities],
  );
  const [label, setLabel] = useState('');
  const [domain, setDomain] = useState('');
  const [capabilityId, setCapabilityId] = useState('');
  const [mappings, setMappings] = useState<Record<string, ConnectorValueMapping>>({});
  const domainCapabilities = capabilities.filter((item) => item.domain === domain);
  const selected = capabilities.find((item) => item.id === capabilityId) ?? null;

  useEffect(() => {
    if (!open) return;
    const capability = initialCapability(node, capabilities);
    const raw = (node?.data ?? {}) as Record<string, any>;
    setLabel(String(raw.label ?? connector?.name ?? 'Read service data'));
    setDomain(capability?.domain ?? domains[0]?.id ?? '');
    setCapabilityId(capability?.id ?? '');
    setMappings((raw.capabilityConfig?.inputMappings ?? {}) as Record<string, ConnectorValueMapping>);
  }, [open, node?.id, connector?.name, capabilities, domains]);

  useEffect(() => {
    if (!selected) return;
    setMappings((current) => Object.fromEntries(
      selected.inputs.map((input) => [input.semanticKey, current[input.semanticKey] ?? { mode: 'variable', value: '' }]),
    ));
  }, [selected?.id]);

  useEffect(() => {
    if (domainCapabilities.length && !domainCapabilities.some((item) => item.id === capabilityId)) {
      setCapabilityId(domainCapabilities[0].id);
    }
  }, [domain, domainCapabilities, capabilityId]);

  const missing = selected?.inputs
    .filter((input) => input.required)
    .filter((input) => String(mappings[input.semanticKey]?.value ?? '').trim() === '') ?? [];
  const profileRequired = selected?.runtimeSupport === 'profile_required';

  function save() {
    if (!node || !selected || missing.length || profileRequired) return;
    const capabilityConfig: ConnectorCapabilityConfig = {
      capabilityId: selected.id,
      operation: selected.operation,
      inputMappings: mappings,
      requiredInputs: selected.inputs.filter((input) => input.required).map((input) => input.semanticKey),
      outputFields: selected.outputs.map((output) => ({
        key: output.semanticKey,
        label: output.label,
        schemaType: output.type,
        sensitive: output.sensitive,
      })),
      objectKeys: selected.objectKeys,
      runtimeSupport: selected.runtimeSupport,
    };
    onSave(node.id, {
      ...(node.data as Record<string, unknown>),
      label: label.trim() || selected.label,
      source: connectorId,
      connectorId,
      connectorOperation: selected.operation,
      capability: selected.id,
      capabilityConfig,
      objects: selected.objectKeys,
      outputFields: capabilityConfig.outputFields,
      configured: true,
    });
  }

  return (
    <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="flex max-h-[90vh] max-w-5xl flex-col overflow-hidden p-0">
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-h-0 overflow-y-auto p-6">
            <DialogTitle className="sr-only">{connector?.name ?? 'Service data source'}</DialogTitle>
            <DialogDescription className="sr-only">Choose the service domain and capability, then map information already available in the procedure.</DialogDescription>
            <NodeModalHeader
              logoKey={connector?.name}
              title={connector?.name ?? 'Service data source'}
              badge="Data source"
              description="Choose the service domain and capability, then map information already available in the procedure."
              className="-mx-6 -mt-6 mb-2"
            />

            {!connector || capabilities.length === 0 ? (
              <div className="mt-6 rounded-ds-12 border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
                <AlertTriangle className="mr-2 inline h-4 w-4" />No readable capability contract is available.
              </div>
            ) : (
              <div className="mt-6 space-y-5">
                <div><Label>Node label</Label><Input className="mt-1.5" value={label} onChange={(event) => setLabel(event.target.value)} /></div>

                <div>
                  <Label>Service domain</Label>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {domains.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setDomain(item.id)}
                        className={cn(
                          'rounded-ds-12 border p-3 text-left text-sm font-semibold transition-colors',
                          domain === item.id
                            ? 'border-mt-accent bg-mt-accent/[0.07] text-mt-accent'
                            : 'border-border/60 bg-white text-foreground hover:border-mt-accent/35',
                        )}
                      >{item.label}</button>
                    ))}
                  </div>
                </div>

                <div>
                  <Label>Capability</Label>
                  <select className="mt-1.5 h-11 w-full rounded-ds-8 border border-border bg-background px-3 text-sm" value={capabilityId} onChange={(event) => setCapabilityId(event.target.value)}>
                    {domainCapabilities.map((capability) => <option key={capability.id} value={capability.id}>{capability.label}</option>)}
                  </select>
                  {selected && <p className="mt-2 text-xs leading-5 text-muted-foreground">{selected.description}</p>}
                </div>

                {profileRequired && (
                  <div className="rounded-ds-12 border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
                    <AlertTriangle className="mr-2 inline h-4 w-4" />This domain is represented in the connected system, but the customer-specific API endpoint has not yet been validated. It cannot be published until an executable profile is added.
                  </div>
                )}

                {selected && (
                  <div>
                    <div className="flex items-end justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-foreground">Map capability inputs</p>
                        <p className="mt-1 text-xs text-muted-foreground">Choose information collected or produced earlier in this procedure.</p>
                      </div>
                      <Badge variant="outline">{selected.primaryObject}</Badge>
                    </div>
                    <div className="mt-3 space-y-2.5">
                      {selected.inputs.length === 0 && <p className="rounded-ds-8 border border-dashed p-3 text-sm text-muted-foreground">This capability has no required inputs.</p>}
                      {selected.inputs.map((input) => {
                        const mapping = mappings[input.semanticKey] ?? { mode: 'variable' as const, value: '' };
                        return (
                          <div key={input.semanticKey} className="rounded-ds-12 border border-border/60 bg-white p-3">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <Label className="text-xs font-semibold">{input.label}{input.required ? ' *' : ''}</Label>
                                <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">{input.semanticKey}{input.sensitive ? ' · sensitive' : ''}</p>
                              </div>
                              <select
                                className="h-8 rounded-ds-8 border border-border bg-background px-2 text-xs"
                                value={mapping.mode}
                                onChange={(event) => setMappings((current) => ({
                                  ...current,
                                  [input.semanticKey]: { mode: event.target.value as ConnectorValueMapping['mode'], value: '' },
                                }))}
                              >
                                <option value="variable">Earlier information</option>
                                <option value="literal">Fixed value</option>
                              </select>
                            </div>

                            {mapping.mode === 'variable' ? (
                              <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_230px]">
                                <Input
                                  className="font-mono text-xs"
                                  value={String(mapping.value ?? '')}
                                  onChange={(event) => setMappings((current) => ({ ...current, [input.semanticKey]: { mode: 'variable', value: event.target.value } }))}
                                  placeholder={`{{trigger.${input.semanticKey}}}`}
                                />
                                <select
                                  className="h-10 min-w-0 rounded-ds-8 border border-border bg-background px-2 text-xs"
                                  value=""
                                  onChange={(event) => event.target.value && setMappings((current) => ({ ...current, [input.semanticKey]: { mode: 'variable', value: event.target.value } }))}
                                >
                                  <option value="">Insert earlier field…</option>
                                  {Object.entries(variableGroups).map(([group, options]) => (
                                    <optgroup key={group} label={group}>
                                      {options.map((option) => <option key={option.token} value={option.token}>{option.label}</option>)}
                                    </optgroup>
                                  ))}
                                </select>
                              </div>
                            ) : (
                              <Input
                                className="mt-2"
                                value={String(mapping.value ?? '')}
                                onChange={(event) => setMappings((current) => ({ ...current, [input.semanticKey]: { mode: 'literal', value: event.target.value } }))}
                                placeholder="Enter a fixed value"
                              />
                            )}
                            {input.description && <p className="mt-2 text-[11px] text-muted-foreground">{input.description}</p>}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="mt-6 flex justify-end gap-2 border-t border-border/60 pt-4">
              <Button variant="ghost" onClick={onClose}>Cancel</Button>
              <Button onClick={save} disabled={!selected || missing.length > 0 || profileRequired}>Save node</Button>
            </div>
          </div>

          <NodeModalSidebar
            groupedVars={variableGroups}
            emptyHint="Connect an upstream trigger or data node to make values available."
            outputs={(selected?.outputs ?? []).map((output) => ({ label: output.label, token: `{{datasource.${node?.id ?? 'node'}.${output.semanticKey}}}` }))}
            footerHint="Canonical outputs become available to downstream nodes once this capability is saved."
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
