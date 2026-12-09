import { useEffect, useMemo, useState } from 'react';
import type { Edge, Node } from '@xyflow/react';
import { AlertTriangle, Database, RefreshCw } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { connectorCapabilities, type ConnectorCapabilityContract } from '@/data/connectorCapabilities';
import { usePublishedServiceCaseTypes } from '@/hooks/useServiceCaseTypes';
import madeTechMountains from '@/assets/made-tech-mountains.jpg.asset.json';
import { NodeModalHeader, NodeModalSidebar } from './NodeModalChrome';
import { getAvailableVariables, type CanvasVariable } from '@/lib/variableResolver';
import { getUpstreamNodeIds } from './canvasUtils';
import type { ConnectorCapabilityConfig, ConnectorValueMapping } from './PublicServiceDataSourceModal';

interface Props {
  node: Node | null;
  nodes: Node[];
  edges: Edge[];
  serviceAreaId?: string;
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

const PERIOD_OPTIONS = [
  { value: '', label: 'All time' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: '365', label: 'Last 12 months' },
];

function candidateFields(node: Node): Array<{ key: string; label: string }> {
  const data = (node.data ?? {}) as Record<string, any>;
  const result: Array<{ key: string; label: string }> = [];
  for (const value of [data.outputFields, data.selectedFields, data.availableFields, data.fields]) {
    if (!Array.isArray(value)) continue;
    for (const field of value) {
      if (typeof field === 'string') result.push({ key: field, label: field });
      else if (field && typeof field === 'object') {
        const key = String(field.key ?? field.semanticKey ?? field.id ?? field.name ?? '');
        if (key) result.push({ key, label: String(field.label ?? field.title ?? key) });
      }
    }
  }
  return result;
}

function ancestorVariables(node: Node | null, nodes: Node[], edges: Edge[]): CanvasVariable[] {
  if (!node) return [];
  const upstreamIds = getUpstreamNodeIds(node.id, edges);
  const upstream = nodes.filter((candidate) => upstreamIds.has(candidate.id));
  const sources = upstream
    .filter((candidate) => candidate.type === 'dataSourceNode')
    .map((candidate) => String((candidate.data as any)?.source ?? ''))
    .filter(Boolean);
  const variables = [...getAvailableVariables(sources, upstream as any)];

  for (const ancestor of upstream) {
    const label = String((ancestor.data as any)?.label ?? ancestor.id);
    variables.push({
      group: label,
      label: 'Complete node output',
      token: `{{${ancestor.id}}}`,
      schemaType: 'text',
      description: 'Native output from this ancestor node.',
    });
    for (const field of candidateFields(ancestor)) {
      variables.push({ group: label, label: field.label, token: `{{${ancestor.id}.${field.key}}}`, schemaType: 'text' });
    }
  }

  const seen = new Set<string>();
  return variables.filter((variable) => {
    if (seen.has(variable.token)) return false;
    seen.add(variable.token);
    return true;
  });
}

function groupedVariables(variables: CanvasVariable[]) {
  return variables.reduce<Record<string, CanvasVariable[]>>((groups, variable) => {
    (groups[variable.group] ??= []).push(variable);
    return groups;
  }, {});
}

function mappingText(mapping: ConnectorValueMapping | undefined): string {
  if (!mapping || mapping.value === null || mapping.value === undefined) return '';
  return String(mapping.value);
}

/**
 * Autonomy is the platform's own case system, so the Data Source node is
 * configured against real published case types for the current service rather
 * than a free-text object name. Every capability exposes typed outputs so
 * downstream reporting nodes can bind fields without guessing.
 */
export function AutonomyCaseDataSourceModal({ node, nodes, edges, serviceAreaId, open, onClose, onSave }: Props) {
  const capabilities = useMemo(
    () => connectorCapabilities('autonomy_cases').filter((item) => item.direction === 'read'),
    [],
  );
  const variables = useMemo(() => ancestorVariables(node, nodes, edges), [node, nodes, edges]);
  const variableGroups = useMemo(() => groupedVariables(variables), [variables]);
  const catalogue = usePublishedServiceCaseTypes(serviceAreaId, open);

  const [label, setLabel] = useState('');
  const [capabilityId, setCapabilityId] = useState('');
  const [caseTypeId, setCaseTypeId] = useState('');
  const [statusKeys, setStatusKeys] = useState<string[]>([]);
  const [openOnly, setOpenOnly] = useState(false);
  const [sinceDays, setSinceDays] = useState('30');
  const [limit, setLimit] = useState('25');
  const [mappings, setMappings] = useState<Record<string, ConnectorValueMapping>>({});

  const selected: ConnectorCapabilityContract | null =
    capabilities.find((item) => item.id === capabilityId) ?? null;
  const selectedCaseType = catalogue.data?.find((item) => item.case_type_id === caseTypeId) ?? null;
  const availableStatuses = selectedCaseType?.status_model?.statuses ?? [];

  const usesFilters = selected?.id === 'case.search' || selected?.id === 'case.report_summary';
  const requiresCaseId = selected?.id === 'case.get_detail' || selected?.id === 'case.read_activity';

  useEffect(() => {
    if (!open) return;
    const raw = (node?.data ?? {}) as Record<string, any>;
    const config = raw.autonomyReadConfig ?? {};
    setLabel(String(raw.label ?? 'Read Autonomy cases'));
    setCapabilityId(String(raw.capabilityConfig?.capabilityId ?? capabilities[0]?.id ?? ''));
    setCaseTypeId(String(config.caseTypeId ?? ''));
    setStatusKeys(Array.isArray(config.statusKeys) ? config.statusKeys.map(String) : []);
    setOpenOnly(Boolean(config.openOnly));
    setSinceDays(config.sinceDays === undefined || config.sinceDays === null ? '30' : String(config.sinceDays));
    setLimit(String(config.limit ?? 25));
    setMappings((raw.capabilityConfig?.inputMappings ?? {}) as Record<string, ConnectorValueMapping>);
  }, [open, node?.id, capabilities]);

  const caseIdMapping = mappings['case.case_id'] ?? { mode: 'variable' as const, value: '' };
  const caseIdMissing = requiresCaseId && mappingText(caseIdMapping).trim() === '';

  const toggleStatus = (key: string) => {
    setStatusKeys((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));
  };

  const save = () => {
    if (!node || !selected || caseIdMissing) return;

    const inputMappings: Record<string, ConnectorValueMapping> = {};
    if (requiresCaseId) inputMappings['case.case_id'] = caseIdMapping;
    if (usesFilters) {
      if (caseTypeId) inputMappings['case.case_type_id'] = { mode: 'literal', value: caseTypeId };
      if (sinceDays.trim()) inputMappings['case.since_days'] = { mode: 'literal', value: Number(sinceDays) };
      if (selected.id === 'case.search') {
        if (statusKeys.length > 0) inputMappings['case.status_keys'] = { mode: 'literal', value: statusKeys };
        inputMappings['case.open_only'] = { mode: 'literal', value: openOnly };
        if (limit.trim()) inputMappings['case.limit'] = { mode: 'literal', value: Number(limit) };
      }
    }

    const capabilityConfig: ConnectorCapabilityConfig = {
      capabilityId: selected.id,
      operation: selected.operation,
      inputMappings,
      requiredInputs: selected.inputs.filter((input) => input.required).map((input) => input.semanticKey),
      outputFields: selected.outputs.map((output) => ({
        key: output.semanticKey,
        label: output.label,
        schemaType: output.type,
        sensitive: output.sensitive,
      })),
      objectKeys: selected.objectKeys,
    };

    onSave(node.id, {
      ...(node.data as Record<string, unknown>),
      label: label.trim() || selected.label,
      source: 'autonomy_cases',
      connectorId: 'autonomy_cases',
      connectorOperation: selected.operation,
      capability: selected.id,
      capabilityConfig,
      autonomyReadConfig: {
        serviceAreaId,
        caseTypeId: caseTypeId || undefined,
        caseTypeName: selectedCaseType?.name,
        statusKeys,
        openOnly,
        sinceDays: sinceDays.trim() ? Number(sinceDays) : undefined,
        limit: limit.trim() ? Number(limit) : undefined,
      },
      objects: selected.objectKeys,
      outputFields: capabilityConfig.outputFields,
      configured: true,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="flex max-h-[88vh] max-w-4xl flex-col overflow-hidden p-0">
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1fr_300px]">
          <div className="min-h-0 overflow-y-auto p-6">

            <DialogTitle className="sr-only">Autonomy cases</DialogTitle>
            <DialogDescription className="sr-only">Retrieve cases, case detail, case activity or reporting totals from this service.</DialogDescription>
            <NodeModalHeader
              logoUrl={madeTechMountains.url}
              title="Autonomy cases"
              badge="Data source"
              description="Retrieve cases, case detail, case activity or reporting totals from this service, then use them in later steps."
              className="-mx-6 -mt-6 mb-2"
            />

            <div className="mt-6 space-y-5">
              <div>
                <Label htmlFor="autonomy-read-label">Node label</Label>
                <Input id="autonomy-read-label" className="mt-1.5" value={label} onChange={(event) => setLabel(event.target.value)} />
              </div>

              <div>
                <Label>What should this step retrieve?</Label>
                <select
                  className="mt-1.5 h-11 w-full rounded-ds-8 border border-border bg-background px-3 text-sm"
                  value={capabilityId}
                  onChange={(event) => setCapabilityId(event.target.value)}
                >
                  {capabilities.map((capability) => (
                    <option key={capability.id} value={capability.id}>{capability.label}</option>
                  ))}
                </select>
                {selected && <p className="mt-2 text-xs leading-5 text-muted-foreground">{selected.description}</p>}
              </div>

              {usesFilters && (
                <div className="space-y-4 rounded-ds-12 border border-border/60 bg-white p-4">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-foreground">Which cases?</p>
                      <p className="mt-1 text-xs text-muted-foreground">Case types come from the published configuration for this service.</p>
                    </div>
                    <Button type="button" size="sm" variant="ghost" onClick={() => void catalogue.refetch()} disabled={catalogue.isFetching || !serviceAreaId}>
                      <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${catalogue.isFetching ? 'animate-spin' : ''}`} /> Refresh
                    </Button>
                  </div>

                  {!serviceAreaId && (
                    <div className="rounded-ds-8 border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                      <AlertTriangle className="mr-1.5 inline h-3.5 w-3.5" />
                      Open this procedure from its service to load case types.
                    </div>
                  )}

                  <div>
                    <Label className="text-xs font-semibold">Case type</Label>
                    <select
                      className="mt-1.5 h-11 w-full rounded-ds-8 border border-border bg-background px-3 text-sm"
                      value={caseTypeId}
                      disabled={!serviceAreaId || catalogue.isLoading}
                      onChange={(event) => { setCaseTypeId(event.target.value); setStatusKeys([]); }}
                    >
                      <option value="">All case types in this service</option>
                      {(catalogue.data ?? []).map((item) => (
                        <option key={item.case_type_id} value={item.case_type_id}>
                          {item.name} · v{item.version}
                        </option>
                      ))}
                    </select>
                    {serviceAreaId && !catalogue.isLoading && (catalogue.data?.length ?? 0) === 0 && (
                      <p className="mt-1.5 text-xs text-muted-foreground">No published case types yet for this service.</p>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label className="text-xs font-semibold">Period</Label>
                      <select
                        className="mt-1.5 h-11 w-full rounded-ds-8 border border-border bg-background px-3 text-sm"
                        value={sinceDays}
                        onChange={(event) => setSinceDays(event.target.value)}
                      >
                        {PERIOD_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                      </select>
                    </div>
                    {selected?.id === 'case.search' && (
                      <div>
                        <Label className="text-xs font-semibold">Maximum results</Label>
                        <Input className="mt-1.5" type="number" min={1} max={100} value={limit} onChange={(event) => setLimit(event.target.value)} />
                      </div>
                    )}
                  </div>

                  {selected?.id === 'case.search' && (
                    <>
                      <div className="flex items-center justify-between rounded-ds-8 border border-border/60 p-3">
                        <div>
                          <p className="text-xs font-semibold text-foreground">Open cases only</p>
                          <p className="text-[11px] text-muted-foreground">Exclude cases that have been closed.</p>
                        </div>
                        <Switch checked={openOnly} onCheckedChange={setOpenOnly} />
                      </div>

                      {availableStatuses.length > 0 && (
                        <div>
                          <Label className="text-xs font-semibold">Statuses</Label>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {availableStatuses.map((status) => {
                              const active = statusKeys.includes(status.key);
                              return (
                                <button
                                  key={status.key}
                                  type="button"
                                  onClick={() => toggleStatus(status.key)}
                                  className={`rounded-full border px-3 py-1 text-xs transition ${active ? 'border-mt-accent bg-mt-accent/10 text-foreground' : 'border-border/60 text-muted-foreground'}`}
                                >
                                  {status.label}
                                </button>
                              );
                            })}
                          </div>
                          <p className="mt-1.5 text-[11px] text-muted-foreground">Leave all unselected to include every status.</p>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {requiresCaseId && (
                <div className="rounded-ds-12 border border-border/60 bg-white p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <Label className="text-xs font-semibold">Case identifier *</Label>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">Usually produced by an earlier step, such as a case created in this procedure.</p>
                    </div>
                    <select
                      className="h-8 rounded-ds-8 border border-border bg-background px-2 text-xs"
                      value={caseIdMapping.mode}
                      onChange={(event) => setMappings((current) => ({
                        ...current,
                        'case.case_id': { mode: event.target.value as ConnectorValueMapping['mode'], value: '' },
                      }))}
                    >
                      <option value="variable">Earlier value</option>
                      <option value="literal">Fixed value</option>
                    </select>
                  </div>
                  {caseIdMapping.mode === 'variable' ? (
                    <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_230px]">
                      <Input
                        className="font-mono text-xs"
                        value={mappingText(caseIdMapping)}
                        placeholder="{{create_case.case_id}}"
                        onChange={(event) => setMappings((current) => ({ ...current, 'case.case_id': { mode: 'variable', value: event.target.value } }))}
                      />
                      <select
                        className="h-10 min-w-0 rounded-ds-8 border border-border bg-background px-2 text-xs"
                        value=""
                        onChange={(event) => {
                          if (event.target.value) setMappings((current) => ({ ...current, 'case.case_id': { mode: 'variable', value: event.target.value } }));
                        }}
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
                      value={mappingText(caseIdMapping)}
                      placeholder="Enter a case identifier"
                      onChange={(event) => setMappings((current) => ({ ...current, 'case.case_id': { mode: 'literal', value: event.target.value } }))}
                    />
                  )}
                </div>
              )}
            </div>
          </div>

          <NodeModalSidebar
            title="Available Data"
            groupedVars={{}}
            emptyHint="This node reads cases directly from the current service. Its outputs appear below once a capability is chosen."
            outputs={(selected?.outputs ?? []).map((output) => ({ label: output.label, token: `{{datasource.${node?.id ?? 'node'}.${output.semanticKey}}}` }))}
          />
        </div>

        <div className="flex items-center justify-between border-t border-border/50 bg-white px-6 py-4">
          <p className="text-xs text-muted-foreground">
            {caseIdMissing ? 'Map the case identifier to continue.' : 'This step is ready to save.'}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button disabled={!selected || caseIdMissing} onClick={save}>Save node</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
