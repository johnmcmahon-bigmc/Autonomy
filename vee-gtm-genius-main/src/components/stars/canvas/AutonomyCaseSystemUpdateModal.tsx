import { useEffect, useMemo, useState } from 'react';
import type { Edge, Node } from '@xyflow/react';
import madeTechMountains from '@/assets/made-tech-mountains.jpg.asset.json';
import { AlertTriangle, Database, Loader2, RefreshCw } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { X } from '@/components/icons/ds';
import { NodeModalHeader, NodeModalSidebar } from './NodeModalChrome';
import { getAvailableVariables, type CanvasVariable } from '@/lib/variableResolver';
import { getUpstreamNodeIds } from './canvasUtils';
import { usePublishedServiceCaseTypes, type PublishedServiceCaseType } from '@/hooks/useServiceCaseTypes';
import {
  prunePropertyMappings,
  requiredMappingErrors,
  type AutonomyCreateCaseConfig,
  type CaseValueMapping,
  type PublishedCaseProperty,
} from '@/lib/autonomyCaseNode';

interface Props {
  node: Node | null;
  nodes: Node[];
  edges: Edge[];
  serviceAreaId?: string;
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

type Draft = {
  label: string;
  dryRun: boolean;
  config: AutonomyCreateCaseConfig;
};

const EMPTY_MAPPING: CaseValueMapping = { mode: 'variable', value: '' };

function initialDraft(node: Node | null, serviceAreaId?: string): Draft {
  const raw = (node?.data ?? {}) as Record<string, any>;
  return {
    label: String(raw.label ?? 'Create Autonomy case'),
    dryRun: raw.dryRun !== false,
    config: {
      sourceChannel: 'procedure',
      priority: { mode: 'literal', value: 'normal' },
      propertyMappings: {},
      ...(raw.autonomyCaseConfig ?? {}),
      serviceAreaId: serviceAreaId ?? raw.autonomyCaseConfig?.serviceAreaId,
    },
  };
}

function candidateFields(node: Node): Array<{ key: string; label: string; schemaType?: CanvasVariable['schemaType'] }> {
  const data = (node.data ?? {}) as Record<string, any>;
  const values: unknown[] = [
    data.outputFields,
    data.selectedFields,
    data.availableFields,
    data.fields,
    data.queryConfig?.selectedFields,
  ];
  const outputSchema = data.outputSchema ?? data.structuredOutputSchema;
  if (outputSchema?.properties && typeof outputSchema.properties === 'object') {
    values.push(Object.entries(outputSchema.properties).map(([key, definition]: [string, any]) => ({
      key,
      label: definition?.title ?? definition?.label ?? key,
      schemaType: definition?.type === 'number' || definition?.type === 'integer'
        ? 'number'
        : definition?.type === 'array' ? 'list' : definition?.format?.includes('date') ? 'date' : 'text',
    })));
  }

  const result: Array<{ key: string; label: string; schemaType?: CanvasVariable['schemaType'] }> = [];
  for (const value of values) {
    if (!Array.isArray(value)) continue;
    for (const field of value) {
      if (typeof field === 'string') result.push({ key: field, label: field });
      else if (field && typeof field === 'object') {
        const key = String((field as any).key ?? (field as any).semanticKey ?? (field as any).id ?? (field as any).name ?? '');
        if (key) result.push({
          key,
          label: String((field as any).label ?? (field as any).title ?? key),
          schemaType: (field as any).schemaType,
        });
      }
    }
  }
  return result;
}

function variablesForAncestors(node: Node | null, nodes: Node[], edges: Edge[]): CanvasVariable[] {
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
    const fields = candidateFields(ancestor);

    // Every completed ancestor is written to runtimeContext[nodeId]. These
    // generic tokens therefore work for conversation, router and connector
    // nodes as well as the named datasource/think namespaces.
    variables.push({
      group: label,
      label: 'Complete node output',
      token: `{{${ancestor.id}}}`,
      schemaType: 'text',
      description: 'Native output object produced by this ancestor node.',
    });
    for (const field of fields) {
      variables.push({
        group: label,
        label: field.label,
        token: `{{${ancestor.id}.${field.key}}}`,
        schemaType: field.schemaType ?? 'text',
      });
    }

    const namespace = ancestor.type === 'dataSourceNode'
      ? 'datasource'
      : ancestor.type === 'thinkNode' || ancestor.type === 'intelligenceNode'
        ? 'think'
        : ancestor.type === 'assetNode'
          ? 'asset'
          : ancestor.type === 'aggregatorNode'
            ? 'aggregator'
            : null;
    if (!namespace) continue;

    const rawSuffix = namespace === 'asset' ? 'url' : 'output';
    variables.push({
      group: label,
      label: namespace === 'asset' ? 'Asset URL' : 'Raw output',
      token: `{{${namespace}.${ancestor.id}.${rawSuffix}}}`,
      schemaType: 'text',
      description: 'Full output from this ancestor node.',
    });
    for (const field of fields) {
      variables.push({
        group: label,
        label: field.label,
        token: `{{${namespace}.${ancestor.id}.${field.key}}}`,
        schemaType: field.schemaType ?? 'text',
      });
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

function mappingValue(mapping: CaseValueMapping | undefined): string {
  if (!mapping || mapping.value === null || mapping.value === undefined) return '';
  return String(mapping.value);
}

function MappingEditor({
  label,
  required,
  property,
  value,
  variables,
  onChange,
}: {
  label: string;
  required?: boolean;
  property?: PublishedCaseProperty;
  value?: CaseValueMapping;
  variables: CanvasVariable[];
  onChange: (mapping: CaseValueMapping) => void;
}) {
  const mapping = value ?? EMPTY_MAPPING;
  const groups = groupedVariables(variables);
  const allowed = property?.allowedValues ?? [];
  const booleanLiteral = property?.dataType === 'boolean';

  return (
    <div className="rounded-ds-12 border border-border/60 bg-white p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Label className="text-xs font-semibold">{label}{required ? ' *' : ''}</Label>
          {property && (
            <p className="mt-0.5 text-[10px] text-muted-foreground">
              {property.dataType}{property.classification ? ` · ${property.classification}` : ''}
              {property.sensitive ? ' · sensitive' : ''}
            </p>
          )}
        </div>
        <select
          className="h-8 rounded-ds-8 border border-border bg-background px-2 text-xs"
          value={mapping.mode}
          onChange={(event) => onChange({ mode: event.target.value as CaseValueMapping['mode'], value: '' })}
        >
          <option value="variable">Upstream value</option>
          <option value="literal">Fixed value</option>
        </select>
      </div>

      {mapping.mode === 'variable' ? (
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_220px]">
          <Input
            value={mappingValue(mapping)}
            onChange={(event) => onChange({ mode: 'variable', value: event.target.value })}
            placeholder="{{datasource.node.field}}"
            className="font-mono text-xs"
          />
          <select
            className="h-10 min-w-0 rounded-ds-8 border border-border bg-background px-2 text-xs"
            value=""
            onChange={(event) => {
              if (event.target.value) onChange({ mode: 'variable', value: event.target.value });
            }}
          >
            <option value="">Insert ancestor field…</option>
            {Object.entries(groups).map(([group, options]) => (
              <optgroup key={group} label={group}>
                {options.map((option) => <option key={option.token} value={option.token}>{option.label}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
      ) : allowed.length > 0 ? (
        <select
          className="mt-2 h-10 w-full rounded-ds-8 border border-border bg-background px-3 text-sm"
          value={mappingValue(mapping)}
          onChange={(event) => onChange({ mode: 'literal', value: event.target.value })}
        >
          <option value="">Choose a value…</option>
          {allowed.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      ) : booleanLiteral ? (
        <select
          className="mt-2 h-10 w-full rounded-ds-8 border border-border bg-background px-3 text-sm"
          value={mappingValue(mapping)}
          onChange={(event) => onChange({ mode: 'literal', value: event.target.value === 'true' })}
        >
          <option value="">Choose a value…</option>
          <option value="true">True</option>
          <option value="false">False</option>
        </select>
      ) : (
        <Input
          className="mt-2"
          value={mappingValue(mapping)}
          onChange={(event) => onChange({ mode: 'literal', value: event.target.value })}
          placeholder={property?.dataType === 'multi_select' ? 'Comma-separated values' : 'Enter a fixed value'}
        />
      )}
    </div>
  );
}

function selectCaseType(current: Draft, selected: PublishedServiceCaseType): Draft {
  const properties = selected.schema?.properties ?? [];
  return {
    ...current,
    label: current.label === 'Create Autonomy case' ? `Create ${selected.name}` : current.label,
    config: {
      ...current.config,
      caseTypeId: selected.case_type_id,
      caseTypeVersionId: selected.case_type_version_id,
      caseTypeName: selected.name,
      caseTypeVersion: selected.version,
      caseTypeSchemaHash: selected.schema_hash,
      initialStatus: selected.status_model?.initialStatus ?? selected.status_model?.statuses?.[0]?.key,
      title: current.config.title ?? { mode: 'literal', value: selected.name },
      priority: current.config.priority ?? { mode: 'literal', value: 'normal' },
      sourceChannel: current.config.sourceChannel ?? 'procedure',
      propertyMappings: prunePropertyMappings(current.config.propertyMappings, properties),
    },
  };
}

export function AutonomyCaseSystemUpdateModal({
  node,
  nodes,
  edges,
  serviceAreaId,
  open,
  onClose,
  onSave,
}: Props) {
  const [draft, setDraft] = useState<Draft>(() => initialDraft(node, serviceAreaId));
  const catalogue = usePublishedServiceCaseTypes(serviceAreaId, open);

  useEffect(() => {
    if (open) setDraft(initialDraft(node, serviceAreaId));
  }, [open, node?.id, serviceAreaId]);

  const variables = useMemo(() => variablesForAncestors(node, nodes, edges), [node, nodes, edges]);
  // The selector is version-addressed. If a new published version replaces
  // the configured version, the old value becomes invalid and the author must
  // review the new schema rather than silently inheriting changed fields.
  const selected = catalogue.data?.find((item) => item.case_type_version_id === draft.config.caseTypeVersionId) ?? null;
  const properties = selected?.schema?.properties ?? [];
  const errors = requiredMappingErrors(draft.config, properties);
  const staleSelection = Boolean(draft.config.caseTypeVersionId && catalogue.data && !selected);

  const updateCommon = (key: keyof AutonomyCreateCaseConfig, mapping: CaseValueMapping) => {
    setDraft((current) => ({ ...current, config: { ...current.config, [key]: mapping } }));
  };
  const updateProperty = (key: string, mapping: CaseValueMapping) => {
    setDraft((current) => ({
      ...current,
      config: {
        ...current.config,
        propertyMappings: { ...(current.config.propertyMappings ?? {}), [key]: mapping },
      },
    }));
  };

  const handleSave = () => {
    if (!node || errors.length > 0 || staleSelection) return;
    onSave(node.id, {
      ...(node.data as Record<string, unknown>),
      label: draft.label.trim() || `Create ${draft.config.caseTypeName ?? 'Autonomy case'}`,
      channel: 'autonomy_cases',
      connectorId: 'autonomy_cases',
      nodeSubType: 'update',
      primaryObject: 'Case',
      logicalAction: 'CreateCase',
      dryRun: draft.dryRun,
      autonomyCaseConfig: { ...draft.config, serviceAreaId },
      actionBriefSegments: [],
      actionBrief: '',
      intentContract: `Create a ${draft.config.caseTypeName ?? 'selected'} case from mapped ancestor data using case type version ${draft.config.caseTypeVersion ?? '?'}.`,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value) onClose(); }}>
      <DialogContent hideCloseButton className="flex max-h-[88vh] flex-col overflow-hidden p-0 sm:max-w-[1180px]">
        <DialogTitle className="sr-only">Configure Autonomy case creation</DialogTitle>
        <DialogDescription className="sr-only">Select a service-scoped published case type and map ancestor data into its fields.</DialogDescription>

        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_310px]">
          <div className="flex min-h-0 flex-col overflow-hidden">
            <NodeModalHeader
              logoUrl={madeTechMountains.url}
              title="Autonomy System Update"
              badge="System update"
              description="Create a typed case from data produced earlier in this procedure."
              onClose={onClose}
            />

            <main className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
              {!serviceAreaId && (
                <div className="flex gap-2 rounded-ds-12 border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  Open this Canvas from a service procedure so Autonomy can load only that service's case types.
                </div>
              )}

              <div>
                <Label>Task label</Label>
                <Input className="mt-1.5" value={draft.label} onChange={(event) => setDraft({ ...draft, label: event.target.value })} />
              </div>

              <section className="rounded-ds-16 border border-border/60 bg-muted/20 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Label>Case type</Label>
                    <p className="mt-1 text-xs text-muted-foreground">Loaded live and pre-filtered to this procedure's service area. Only enabled types with a published version are returned.</p>
                  </div>
                  <Button type="button" size="sm" variant="ghost" onClick={() => void catalogue.refetch()} disabled={catalogue.isFetching || !serviceAreaId}>
                    {catalogue.isFetching ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-1.5 h-4 w-4" />} Refresh
                  </Button>
                </div>

                {catalogue.isError ? (
                  <div className="mt-3 rounded-ds-8 border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">{catalogue.error instanceof Error ? catalogue.error.message : 'Case types could not be loaded.'}</div>
                ) : (
                  <select
                    className="mt-3 h-11 w-full rounded-ds-8 border border-border bg-background px-3 text-sm"
                    value={draft.config.caseTypeVersionId ?? ''}
                    disabled={!serviceAreaId || catalogue.isLoading}
                    onChange={(event) => {
                      const caseType = catalogue.data?.find((item) => item.case_type_version_id === event.target.value);
                      if (caseType) setDraft((current) => selectCaseType(current, caseType));
                    }}
                  >
                    <option value="">{catalogue.isLoading ? 'Loading published case types…' : 'Select a published case type…'}</option>
                    {(catalogue.data ?? []).map((caseType) => (
                      <option key={caseType.case_type_version_id} value={caseType.case_type_version_id}>{caseType.name} · v{caseType.version}</option>
                    ))}
                  </select>
                )}

                {serviceAreaId && !catalogue.isLoading && !catalogue.isError && catalogue.data?.length === 0 && (
                  <p className="mt-3 text-xs text-muted-foreground">No enabled case type with a published version exists in this service. Publish a case type in Cases → Case types, then refresh.</p>
                )}
                {staleSelection && (
                  <p className="mt-3 text-xs font-medium text-destructive">The previously selected case type or version is no longer published for this service. Select the current published version.</p>
                )}
                {selected && (
                  <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                    <span className="rounded-full border bg-white px-2 py-1">Published v{selected.version}</span>
                    <span className="rounded-full border bg-white px-2 py-1">{properties.length} properties</span>
                    <span className="rounded-full border bg-white px-2 py-1">{properties.filter((property) => property.required).length} required</span>
                  </div>
                )}
              </section>

              {selected && (
                <>
                  <section className="space-y-3">
                    <div>
                      <h3 className="text-sm font-semibold">Case record</h3>
                      <p className="mt-1 text-xs text-muted-foreground">Use an ancestor field, a fixed value, or a text template containing variables.</p>
                    </div>
                    <MappingEditor label="Title" required value={draft.config.title} variables={variables} onChange={(mapping) => updateCommon('title', mapping)} />
                    <MappingEditor label="Summary" value={draft.config.summary} variables={variables} onChange={(mapping) => updateCommon('summary', mapping)} />
                    <MappingEditor label="Priority" value={draft.config.priority} variables={variables} onChange={(mapping) => updateCommon('priority', mapping)} />
                    <div className="rounded-ds-12 border border-border/60 bg-white p-3">
                      <Label className="text-xs font-semibold">Initial status</Label>
                      <select
                        className="mt-2 h-10 w-full rounded-ds-8 border border-border bg-background px-3 text-sm"
                        value={draft.config.initialStatus ?? ''}
                        onChange={(event) => setDraft((current) => ({ ...current, config: { ...current.config, initialStatus: event.target.value } }))}
                      >
                        {(selected.status_model?.statuses ?? []).map((status) => <option key={status.key} value={status.key}>{status.label}</option>)}
                      </select>
                    </div>
                    <MappingEditor label="Primary party ID" value={draft.config.primaryPartyId} variables={variables} onChange={(mapping) => updateCommon('primaryPartyId', mapping)} />
                    <MappingEditor label="Primary location ID" value={draft.config.primaryLocationId} variables={variables} onChange={(mapping) => updateCommon('primaryLocationId', mapping)} />
                    <MappingEditor label="Reference" value={draft.config.reference} variables={variables} onChange={(mapping) => updateCommon('reference', mapping)} />
                  </section>

                  <section className="space-y-3 border-t border-border pt-6">
                    <div>
                      <h3 className="text-sm font-semibold">{selected.name} properties</h3>
                      <p className="mt-1 text-xs text-muted-foreground">These fields are generated from published case type v{selected.version}; changing the case type changes the mapping form immediately.</p>
                    </div>
                    {properties.map((property) => (
                      <MappingEditor
                        key={property.key}
                        label={property.label}
                        required={property.required}
                        property={property}
                        value={draft.config.propertyMappings?.[property.key]}
                        variables={variables}
                        onChange={(mapping) => updateProperty(property.key, mapping)}
                      />
                    ))}
                  </section>
                </>
              )}

              {errors.length > 0 && selected && (
                <div className="rounded-ds-12 border border-amber-300 bg-amber-50 p-4">
                  <p className="text-xs font-semibold text-amber-950">Complete the mapping before saving</p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-amber-900">{errors.map((error) => <li key={error}>{error}</li>)}</ul>
                </div>
              )}
            </main>

            <footer className="flex items-center justify-between gap-3 border-t border-border/60 bg-white px-6 py-4">
              <div className="flex items-center gap-2">
                <Switch checked={draft.dryRun} onCheckedChange={(checked) => setDraft({ ...draft, dryRun: checked })} />
                <div><p className="text-xs font-medium">Preview only</p><p className="text-[10px] text-muted-foreground">When enabled, execution validates and previews the payload without creating a case.</p></div>
              </div>
              <div className="flex items-center gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button onClick={handleSave} disabled={errors.length > 0 || staleSelection || !selected}>Save node</Button></div>
            </footer>
          </div>

          <NodeModalSidebar
            title="Available ancestor data"
            groupedVars={groupedVariables(variables)}
            emptyHint="Connect a Data Source, conversation or Think node upstream to expose values for mapping."
            footerHint="Case types and their field schemas are never hardcoded in Canvas. They are read from the current service's published Case Type definitions."
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
